# TripStar 部署编排 —— 共享能力（路径 / 日志 / 版本 / 端口 / PID / 配置解析 / 隧道支撑）
# 由其余脚本 dot-source 使用；不承载业务逻辑。

$script:DeployDir    = $PSScriptRoot
$script:TripStarRoot = Split-Path -Parent $script:DeployDir
$script:WorkRoot     = Split-Path -Parent $script:TripStarRoot
$script:BackendDir   = Join-Path $script:TripStarRoot 'backend'
$script:FrontendDir  = Join-Path $script:TripStarRoot 'frontend'
$script:LogsDir      = Join-Path $script:DeployDir 'logs'
$script:CurrentLog   = $null
$script:NpmFallback  = 'D:\huawei\codearts-ai-basics-res\.tools\nodejs\npm.cmd'
$script:NodeFallback = 'D:\huawei\codearts-ai-basics-res\.tools\nodejs\node.exe'
$script:TunnelStateFile = Join-Path $script:DeployDir 'tunnel-state.json'

# 工作区根部受保护条目：禁止删除 / 移动（清理脚本底层双重校验）
$script:ProtectedRootEntries = @('.codeartsdoer', '.merkle-snapshot.json', 'codearts-ai-basics-res')

if (-not (Test-Path $script:LogsDir)) {
    New-Item -ItemType Directory -Path $script:LogsDir -Force | Out-Null
}

function Get-NpmCmd {
    $c = Get-Command npm.cmd -ErrorAction SilentlyContinue
    if ($c) { return $c.Source }
    if (Test-Path $script:NpmFallback) { return $script:NpmFallback }
    throw 'npm 不可用：PATH 中未找到 npm.cmd，且内置 Node.js 路径不存在。'
}

function Get-NodeExe {
    $c = Get-Command node.exe -ErrorAction SilentlyContinue
    if ($c) { return $c.Source }
    if (Test-Path $script:NodeFallback) { return $script:NodeFallback }
    return $null
}

# ---------- 脱敏 ----------

function Mask-SecretText([string]$Text) {
    if ([string]::IsNullOrEmpty($Text)) { return '' }
    $t = $Text
    $t = [regex]::Replace($t, 'sk-[A-Za-z0-9_\-]{6,}', 'sk-***')
    $t = [regex]::Replace($t, '(?i)((api[_-]?key|token|cookie|password|secret|session)\s*[=:]\s*)\S+', '$1***')
    return $t
}

function Mask-Url([string]$Text) {
    if ([string]::IsNullOrEmpty($Text)) { return '' }
    $result = $Text
    $found = [regex]::Matches($Text, '(https?)://([A-Za-z0-9._:-]+)[^\s"''<>]*')
    foreach ($m in $found) {
        $scheme   = $m.Groups[1].Value
        $hostName = $m.Groups[2].Value
        if ($hostName -match '^(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$') { continue }
        $plainHost = $hostName -replace ':\d+$', ''
        $labels = $plainHost.Split('.')
        if ($labels.Count -ge 3) {
            $root = $labels[($labels.Count - 2)] + '.' + $labels[($labels.Count - 1)]
        } else {
            $root = $plainHost
        }
        $masked = "{0}://***.{1}" -f $scheme, $root
        $result = $result.Replace($m.Value, $masked)
    }
    return $result
}

# ---------- 日志 ----------

function Start-DeployLog([string]$Name) {
    $ts = Get-Date -Format 'yyyyMMdd-HHmmss'
    $script:CurrentLog = Join-Path $script:LogsDir ("{0}-{1}-{2}.log" -f $Name, $ts, $PID)
    $enc = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($script:CurrentLog, "# TripStar deploy log $ts - $Name" + [Environment]::NewLine, $enc)
    return $script:CurrentLog
}

function Write-DeployLog([string]$Message, [string]$Level = 'INFO') {
    $masked = Mask-Url (Mask-SecretText $Message)
    $line = "[{0}] [{1}] {2}" -f (Get-Date -Format 'HH:mm:ss'), $Level, $masked
    switch ($Level) {
        'ERROR' { Write-Host $line -ForegroundColor Red }
        'WARN'  { Write-Host $line -ForegroundColor Yellow }
        default { Write-Host $line }
    }
    if ($script:CurrentLog) {
        $enc = New-Object System.Text.UTF8Encoding($false)
        [System.IO.File]::AppendAllText($script:CurrentLog, $line + [Environment]::NewLine, $enc)
    }
}

function Test-LogForSecrets([string]$Path) {
    if (-not (Test-Path $Path)) { return 0 }
    $text = [System.IO.File]::ReadAllText($Path, [System.Text.Encoding]::UTF8)
    $hits = 0
    if ($text -match 'sk-[A-Za-z0-9_\-]{6,}') { $hits++ }
    if ($text -match '(?i)(password|token|cookie|secret)\s*[=:]\s*\S') { $hits++ }
    if ($text -match 'https://(?!\*\*\*)[A-Za-z0-9-]+\.(devbridge|ngrok|trycloudflare|localtunnel)[A-Za-z0-9.-]*') { $hits++ }
    return $hits
}

# ---------- 版本 ----------

function Get-PythonVersion([string]$Exe) {
    try {
        $out = & $Exe --version 2>&1
        $s = ($out | Out-String)
        if ($s -match '(\d+)\.(\d+)\.(\d+)') {
            return [version]("{0}.{1}.{2}" -f $Matches[1], $Matches[2], $Matches[3])
        }
    } catch { }
    return $null
}

function Get-NodeVersion([string]$Exe) {
    if (-not $Exe) { return $null }
    try {
        $out = & $Exe --version 2>&1
        $s = ($out | Out-String)
        if ($s -match 'v(\d+)\.(\d+)\.(\d+)') {
            return [version]("{0}.{1}.{2}" -f $Matches[1], $Matches[2], $Matches[3])
        }
    } catch { }
    return $null
}

# ---------- 端口 / 连通 ----------

function Test-PortInUse([int]$Port) {
    try {
        $conns = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
        if ($conns) { return $true }
    } catch { }
    try {
        $l = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $Port)
        $l.Start(); $l.Stop()
        return $false
    } catch {
        return $true
    }
}

function Test-LoopbackTcp([int]$Port) {
    try {
        $client = New-Object System.Net.Sockets.TcpClient
        $iar = $client.BeginConnect('127.0.0.1', $Port, $null, $null)
        $ok = $iar.AsyncWaitHandle.WaitOne(2000, $false)
        if ($ok) { $client.EndConnect($iar) }
        $client.Close()
        return $ok
    } catch {
        return $false
    }
}

# ---------- 工作区根保护 ----------

function Test-ProtectedRootEntry([string]$Name) {
    foreach ($e in $script:ProtectedRootEntries) {
        if ($Name -eq $e) { return $true }
    }
    return $false
}

# ---------- 配置 ----------

function Read-EnvFile([string]$Path) {
    $map = @{}
    if (Test-Path $Path) {
        foreach ($line in (Get-Content -Path $Path -Encoding UTF8)) {
            $s = $line.Trim()
            if ($s -eq '' -or $s.StartsWith('#')) { continue }
            $i = $s.IndexOf('=')
            if ($i -lt 1) { continue }
            $k = $s.Substring(0, $i).Trim()
            $v = $s.Substring($i + 1).Trim().Trim('"')
            $map[$k] = $v
        }
    }
    return $map
}

function Test-EnvConfigured($Map, [string]$Key) {
    if (-not $Map.ContainsKey($Key)) { return $false }
    $v = [string]$Map[$Key]
    if ([string]::IsNullOrWhiteSpace($v)) { return $false }
    $lv = $v.ToLower()
    if ($lv.StartsWith('your') -or $lv.Contains('your_') -or $lv.Contains('here') -or $lv.Contains('xxx')) { return $false }
    if ($v.Contains('这里填写')) { return $false }
    return $true
}

function Ensure-EnvFromExample([string]$Target) {
    if (Test-Path $Target) { return $false }
    $example = "$Target.example"
    if (Test-Path $example) {
        Copy-Item -Path $example -Destination $Target -Force
        return $true
    }
    return $false
}

# ---------- PID ----------

function Write-PidFile([string]$Name, [int]$PidValue) {
    $f = Join-Path $script:DeployDir ("{0}.pid" -f $Name)
    $enc = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($f, [string]$PidValue, $enc)
    return $f
}

function Get-PidFile([string]$Name) {
    return (Join-Path $script:DeployDir ("{0}.pid" -f $Name))
}

function Read-PidValue([string]$Name) {
    $f = Get-PidFile $Name
    if (-not (Test-Path $f)) { return $null }
    $raw = (Get-Content -Path $f -Encoding UTF8 | Out-String).Trim()
    $n = 0
    if ([int]::TryParse($raw, [ref]$n)) { return $n }
    return $null
}

function Remove-PidFile([string]$Name) {
    $f = Get-PidFile $Name
    if (Test-Path $f) { Remove-Item -Path $f -Force }
}

function Wait-Http([string]$Url, [int]$TimeoutSec = 30) {
    $deadline = (Get-Date).AddSeconds($TimeoutSec)
    while ((Get-Date) -lt $deadline) {
        try {
            $r = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 5
            if ($r.StatusCode -ge 200 -and $r.StatusCode -lt 400) { return $true }
        } catch { }
        Start-Sleep -Milliseconds 800
    }
    return $false
}

# ========== 隧道共享能力（任务 11） ==========

function Get-DevBridgeCmd {
    # 只探测、不安装：命中返回完整路径，未命中返回 $null
    $c = Get-Command devbridge -ErrorAction SilentlyContinue
    if ($c) { return $c.Source }
    $candidates = @()
    if ($env:LOCALAPPDATA) {
        $candidates += (Join-Path $env:LOCALAPPDATA 'Programs\devbridge\devbridge.exe')
        $candidates += (Join-Path $env:LOCALAPPDATA 'Programs\devbridge\devbridge.cmd')
    }
    if ($env:USERPROFILE) {
        $candidates += (Join-Path $env:USERPROFILE '.devbridge\bin\devbridge.exe')
        $candidates += (Join-Path $env:USERPROFILE '.devbridge\bin\devbridge.cmd')
    }
    if ($env:APPDATA) {
        $candidates += (Join-Path $env:APPDATA 'npm\devbridge.cmd')
        $candidates += (Join-Path $env:APPDATA 'npm\devbridge')
    }
    foreach ($p in $candidates) {
        if ($p -and (Test-Path $p)) { return $p }
    }
    return $null
}

function Write-DevBridgeSourceRequirement {
    Write-DeployLog '未取得可信来源前不执行安装。请提供以下三项信息：' 'WARN'
    Write-Host '  1) 包名或官方下载地址（npm 包名 / 下载 URL / 内部仓库地址）'
    Write-Host '  2) 期望版本'
    Write-Host '  3) 支持的平台（Windows?）'
    Write-Host '  安装完成后自检命令：devbridge --version'
}

function Invoke-DevBridgeCli {
    param(
        [Parameter(Mandatory = $true)][string]$Command,
        [string[]]$Arguments = @(),
        [int]$TimeoutSec = 15
    )
    $exe = Get-DevBridgeCmd
    if (-not $exe) {
        # 不抛异常：交由调用方按退出码处理（避免 status/stop 等本地动作被中断）
        return [pscustomobject]@{ ExitCode = 1; StdOut = ''; StdErr = 'devbridge CLI 不可用（未探测到命令）。'; TimedOut = $false }
    }
    # 凭据禁令：不接受以参数形式传入口令/令牌
    foreach ($a in $Arguments) {
        if ($a -match '(?i)^(--?(password|passwd|token|secret|cookie|apikey|api-key))=?') {
            return [pscustomobject]@{ ExitCode = 21; StdOut = ''; StdErr = '凭据参数被拒绝（凭据零留存）。'; TimedOut = $false }
        }
    }
    $outFile = [System.IO.Path]::GetTempFileName()
    $errFile = [System.IO.Path]::GetTempFileName()
    $exit = 1
    $timedOut = $false
    $stdout = ''
    $stderr = ''
    try {
        $p = Start-Process -FilePath $exe -ArgumentList (@($Command) + $Arguments) -NoNewWindow -RedirectStandardOutput $outFile -RedirectStandardError $errFile -PassThru
        if (-not $p.WaitForExit($TimeoutSec * 1000)) {
            $timedOut = $true
            try { & taskkill /PID $p.Id /T /F *> $null } catch { }
        }
        try { $exit = $p.ExitCode } catch { $exit = 1 }
        if ($timedOut) { $exit = 124 }
        try { $stdout = [System.IO.File]::ReadAllText($outFile) } catch { }
        try { $stderr = [System.IO.File]::ReadAllText($errFile) } catch { }
    } catch {
        $stderr = $_.Exception.Message
        $exit = 1
    } finally {
        Remove-Item $outFile, $errFile -Force -ErrorAction SilentlyContinue
    }
    # 日志只写动作名 + 退出码 + 脱敏首行摘要
    $firstLine = ''
    if ($stdout) { $firstLine = (($stdout -split "`r?`n") | Where-Object { $_.Trim() -ne '' } | Select-Object -First 1) }
    Write-DeployLog ("CLI 调用：{0} -> 退出码 {1}{2}" -f $Command, $exit, $(if ($firstLine) { "（摘要：" + $firstLine + "）" } else { '' }))
    return [pscustomobject]@{ ExitCode = $exit; StdOut = $stdout; StdErr = $stderr; TimedOut = $timedOut }
}

function ConvertFrom-TunnelOutput {
    param(
        [string]$Text,
        [string]$Kind = 'create'
    )
    $result = [pscustomobject]@{ TunnelId = $null; PublicUrl = $null; ExpireHint = $null }
    if ([string]::IsNullOrEmpty($Text)) { return $result }

    foreach ($line in ($Text -split "`r?`n")) {
        if ($line -match '(?i)(tunnel[\s_-]?id|\bid\b|隧道\s*id)\s*[:=]\s*([A-Za-z0-9_-]{4,})') {
            $result.TunnelId = $Matches[2]
            break
        }
    }

    $m = [regex]::Match($Text, 'https?://[^\s"''<>]+')
    if ($m.Success) {
        $u = $m.Value.TrimEnd('.', ',', ')', ';')
        if ($u -match '^https?://[A-Za-z0-9.-]+\.[A-Za-z]{2,}' -and $u -notmatch 'localhost|127\.0\.0\.1') {
            $result.PublicUrl = $u
        }
    }

    if ($Text -match '(?i)expir\w*\s*(?:in|at|时间|于)?\s*[:=]?\s*([0-9]+)\s*(hour|h|小时)') {
        $result.ExpireHint = ($Matches[1] + ' hour')
    }

    return $result
}

function Test-TripStarPage {
    param(
        [int]$StatusCode,
        [string]$Html
    )
    $result = [pscustomobject]@{ Conclusion = '失败'; FailClass = ''; Matched = @() }
    if ($StatusCode -ne 200) {
        $result.FailClass = '非200'
        return $result
    }
    if ([string]::IsNullOrEmpty($Html)) {
        $result.FailClass = '内容不匹配'
        return $result
    }
    $hasTitle = ($Html -match '<title>\s*TripStar\s*</title>')
    $hasApp   = ($Html -match '<div\s+id=[''"]app[''"]') -or ($Html -match '/assets/')
    if ($hasTitle -and $hasApp) {
        $result.Conclusion = '通过'
        $result.Matched = @('title', 'app')
        return $result
    }
    if ($Html -match '(?i)(devbridge|tunnel|access denied|unauthorized|sign in|not found|502 bad gateway|error 1[0-9]{2})') {
        $result.FailClass = '平台错误页'
    } else {
        $result.FailClass = '内容不匹配'
    }
    return $result
}

function New-TunnelState {
    return [pscustomobject]@{
        name             = $null
        tunnelId         = $null
        targetPort       = 8000
        createdAt        = $null
        expireAt         = $null
        publicUrl        = $null
        status           = 'unknown'
        hostPid          = $null
        cliVersion       = $null
        lastVerification = $null
    }
}

function Read-TunnelState {
    if (-not (Test-Path $script:TunnelStateFile)) { return (New-TunnelState) }
    try {
        $raw = [System.IO.File]::ReadAllText($script:TunnelStateFile, [System.Text.Encoding]::UTF8)
        $obj = $raw | ConvertFrom-Json
        if (-not $obj) { return (New-TunnelState) }
        $state = New-TunnelState
        foreach ($p in @($state.PSObject.Properties.Name)) {
            if (@($obj.PSObject.Properties.Name) -contains $p) { $state.$p = $obj.$p }
        }
        return $state
    } catch {
        Write-DeployLog '隧道状态文件损坏，按“状态未知”处理（不推断为可用）。' 'WARN'
        return (New-TunnelState)
    }
}

function Write-TunnelState($State) {
    $json = $State | ConvertTo-Json -Depth 8
    $enc = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($script:TunnelStateFile, $json, $enc)
    return $script:TunnelStateFile
}