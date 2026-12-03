# TripStar 隧道发布编排（DevBridge）
# 用法：tunnel.ps1 -Action <precheck|prepare|create|host|status|verify|start|reconnect|stop> `
#                  [-TunnelName tripstar-<yyyyMMdd>] [-TunnelPort 8000] [-ExpireHours 24] `
#                  [-TunnelId <id>] [-TimeoutSec 15] [-Reason <text>] [-Json]
# 退出码：0 成功 / 1 前置失败 / 20 CLI 不可用 / 21 登录未完成 / 22 创建失败 / 23 无法取得 URL /
#         24 验证失败或受限 / 25 有效期不被接受 / 26 托管不在线 / 27 已到期 / 28 回收失败
# 凭据禁令：本脚本不定义任何凭据参数；登录由操作者本人本地交互完成。

param(
    [string]$Action,
    [string]$TunnelName,
    [int]$TunnelPort = 8000,
    [int]$ExpireHours = 24,
    [string]$TunnelId,
    [int]$TimeoutSec = 15,
    [string]$Reason,
    [switch]$Json
)

$ErrorActionPreference = 'Continue'
. (Join-Path $PSScriptRoot '_common.ps1')

if ([string]::IsNullOrWhiteSpace($TunnelName)) {
    $TunnelName = 'tripstar-' + (Get-Date -Format 'yyyyMMdd')
}

$script:Actions = @('precheck', 'prepare', 'create', 'host', 'status', 'verify', 'start', 'reconnect', 'stop')
$script:TunnelLog = Start-DeployLog 'tunnel'

function Exit-Code([int]$Code) {
    $hits = Test-LogForSecrets $script:TunnelLog
    if ($hits -gt 0) {
        Write-DeployLog ("日志疑似含敏感信息（{0} 处）：{1}" -f $hits, $script:TunnelLog) 'WARN'
    }
    exit $Code
}

function Get-TunnelCliVersion {
    $cli = Get-DevBridgeCmd
    if (-not $cli) { return $null }
    foreach ($flag in @('--version', '-v')) {
        $r = Invoke-DevBridgeCli -Command $flag -TimeoutSec 8
        if ($r.ExitCode -eq 0 -and $r.StdOut) {
            return ((($r.StdOut -split "`r?`n") | Where-Object { $_.Trim() -ne '' } | Select-Object -First 1).Trim())
        }
    }
    return $null
}

function Test-DevBridgeLogin {
    # 只读探测：以 "命令 + 无报错 + 有身份/状态证据" 为判定，仅"无报错"不算
    $cli = Get-DevBridgeCmd
    if (-not $cli) { return [pscustomobject]@{ LoggedIn = $false; Evidence = 'CLI 不可用' } }
    $help = Invoke-DevBridgeCli -Command '--help' -TimeoutSec 10
    if ($help.TimedOut) { return [pscustomobject]@{ LoggedIn = $false; Evidence = 'CLI 无响应' } }
    $helpText = ($help.StdOut + "`n" + $help.StdErr)
    $candidates = @()
    foreach ($cand in @('whoami', 'me', 'status', 'account', 'auth status')) {
        if ($helpText -match ('(?i)\b' + ($cand -replace ' ', '\s+') + '\b')) {
            $candidates += $cand
        }
    }
    foreach ($cand in $candidates) {
        $parts = $cand -split ' '
        $r = Invoke-DevBridgeCli -Command $parts[0] -Arguments (@($parts[1..($parts.Count - 1)] | Where-Object { $_ })) -TimeoutSec 10
        $combined = ($r.StdOut + "`n" + $r.StdErr)
        if ($r.ExitCode -eq 0 -and $combined -match '(?i)(account|user|email|name|logged|已登录|当前)') {
            return [pscustomobject]@{ LoggedIn = $true; Evidence = ("$cand 返回身份信息") }
        }
    }
    return [pscustomobject]@{ LoggedIn = $false; Evidence = '无法取得登录证据（未登录或只读鉴权命令不可判定）' }
}

function Test-LocalTarget {
    # 本地服务三项校验：/health 200 + 根路径页面特征 + dist 存在 + 端口可连
    $port = $TargetPort
    $items = [ordered]@{}
    $ok = $true

    if (-not (Test-LoopbackTcp $port)) {
        $items['端口'] = ("127.0.0.1:{0} 未监听" -f $port); $ok = $false
    } else {
        $items['端口'] = ("127.0.0.1:{0} 已监听" -f $port)
    }

    $healthUrl = "http://localhost:{0}/health" -f $port
    try {
        $r = Invoke-WebRequest -Uri $healthUrl -UseBasicParsing -TimeoutSec 10
        if ($r.StatusCode -eq 200 -and $r.Content -match 'status') {
            $items['健康检查'] = "/health 200"
        } else {
            $items['健康检查'] = ("/health 状态码 {0}" -f $r.StatusCode); $ok = $false
        }
    } catch {
        $items['健康检查'] = "/health 不可达"; $ok = $false
    }

    $distIndex = Join-Path $script:FrontendDir 'dist\index.html'
    if (Test-Path $distIndex) {
        $items['构建产物'] = 'frontend\dist\index.html 存在'
    } else {
        $items['构建产物'] = 'frontend\dist 缺失（需 deploy.ps1 start -Mode build）'; $ok = $false
    }

    try {
        $r = Invoke-WebRequest -Uri ("http://localhost:{0}/" -f $port) -UseBasicParsing -TimeoutSec 10
        $page = Test-TripStarPage -StatusCode $r.StatusCode -Html $r.Content
        $items['页面特征'] = ("{0}（{1}）" -f $page.Conclusion, $(if ($page.FailClass) { $page.FailClass } else { '三项匹配' }))
        if ($page.Conclusion -ne '通过') { $ok = $false }
    } catch {
        $items['页面特征'] = '根路径不可达'; $ok = $false
    }

    return [pscustomobject]@{ Ok = $ok; Items = $items }
}

function Invoke-Precheck([switch]$EmitUrl) {
    Write-DeployLog "[precheck] 隧道前置校验开始（端口 $TunnelPort）"

    $cli = Get-DevBridgeCmd
    if (-not $cli) {
        Write-DeployLog 'CLI 不可用：本机未探测到 devbridge 命令。' 'ERROR'
        Write-DevBridgeSourceRequirement
        Exit-Code 20
    }
    $ver = Get-TunnelCliVersion
    Write-DeployLog ("CLI 就绪：{0}（版本：{1}）" -f $cli, $(if ($ver) { $ver } else { '未知' }))

    $login = Test-DevBridgeLogin
    if (-not $login.LoggedIn) {
        Write-DeployLog ("登录态未完成：{0}" -f $login.Evidence) 'ERROR'
        Write-DeployLog '请本人执行 DevBridge 登录后重跑（禁止在对话/命令中传入凭据）。' 'WARN'
        Exit-Code 21
    }
    Write-DeployLog ("登录态：已登录（{0}）" -f $login.Evidence)

    $local = Test-LocalTarget
    foreach ($k in $local.Items.Keys) {
        $level = 'INFO'
        Write-DeployLog ("  本地校验 {0}：{1}" -f $k, $local.Items[$k]) $level
    }
    if (-not $local.Ok) {
        Write-DeployLog '本地服务未就绪，无法创建隧道。修复建议：deploy.ps1 start -Mode build' 'ERROR'
        Exit-Code 1
    }

    Write-DeployLog '[precheck] 三项前置校验全部通过。'
    return $true
}

function Get-AssertPort {
    if ($TunnelPort -lt 1 -or $TunnelPort -gt 65535) {
        Write-DeployLog ("-TunnelPort 非法：{0}" -f $TunnelPort) 'ERROR'
        Exit-Code 1
    }
    if ($TunnelPort -ne 5173) { return 8000 }

    # 5173 备选路径：页面 + API 双验证，否则回退 8000
    Write-DeployLog '检测到 -TunnelPort 5173，执行页面 + 接口转发双验证...'
    $pageOk = $false
    $apiOk = $false
    try {
        $r = Invoke-WebRequest -Uri 'http://localhost:5173/' -UseBasicParsing -TimeoutSec 10
        $page = Test-TripStarPage -StatusCode $r.StatusCode -Html $r.Content
        $pageOk = ($page.Conclusion -eq '通过')
    } catch { }
    try {
        $r = Invoke-WebRequest -Uri 'http://localhost:5173/api/health' -UseBasicParsing -TimeoutSec 10
        $apiOk = ($r.StatusCode -eq 200)
    } catch { }
    if ($pageOk -and $apiOk) { return 5173 }
    Write-DeployLog '5173 页面/接口转发未通过，已回退 8000（原因：页面或接口转发未通过）。' 'WARN'
    return 8000
}

function Invoke-Prepare {
    Write-DeployLog '[prepare] CLI 复用判定与来源索取（不安装）'
    $cli = Get-DevBridgeCmd
    if (-not $cli) {
        Write-DeployLog '未探测到 devbridge CLI。' 'ERROR'
        Write-DevBridgeSourceRequirement
        Exit-Code 20
    }
    $ver = Get-TunnelCliVersion
    Write-DeployLog ("复用现有安装：{0}；版本：{1}" -f $cli, $(if ($ver) { $ver } else { '未能取得版本（请人工确认）' }))
    $state = Read-TunnelState
    $state.cliVersion = $ver
    Write-TunnelState $state | Out-Null
    Exit-Code 0
}

function Invoke-Create {
    Invoke-Precheck | Out-Null
    $port = Get-AssertPort

    $state = Read-TunnelState
    if ($state.status -in @('online', 'hosting', 'created')) {
        Write-DeployLog ("已存在活动隧道（status={0}, id={1}），遵循单隧道原则：请先复用或执行 stop 回收。" -f $state.status, $state.tunnelId) 'ERROR'
        Exit-Code 22
    }

    $help = Invoke-DevBridgeCli -Command '--help' -TimeoutSec 10
    $helpText = $help.StdOut + "`n" + $help.StdErr
    if ($helpText -notmatch '(?i)create') {
        Write-DeployLog '无法确证 create 参数形状（--help 不可读），不拼凑参数。' 'ERROR'
        Write-DevBridgeSourceRequirement
        Exit-Code 22
    }
    $supportsExpire = ($helpText -match '(?i)(\s-e\b|--expire|--ttl|-e\s)')
    if (-not $supportsExpire) {
        Write-DeployLog '未能确认 -e 有效期参数，不臆测命令行形状。' 'ERROR'
        Exit-Code 22
    }

    $args = @($TunnelName, '-e', [string]$ExpireHours)
    if ($port -ne 8000 -or $helpText -match '(?i)(--port|-p\b)') {
        if ($helpText -match '(?i)(--port|-p\b)') { $args += @('--port', [string]$port) }
    }

    Write-DeployLog ("执行创建：create {0}（目标端口 {1}）" -f $TunnelName, $port)
    $r = Invoke-DevBridgeCli -Command 'create' -Arguments $args -TimeoutSec 60
    if ($r.TimedOut) {
        Write-DeployLog '创建超时。' 'ERROR'
        Exit-Code 22
    }
    if ($r.ExitCode -ne 0) {
        Write-DeployLog ("创建失败（退出码 {0}）：{1}" -f $r.ExitCode, (Mask-Url (Mask-SecretText $r.StdErr))) 'ERROR'
        Exit-Code 22
    }

    $parsed = ConvertFrom-TunnelOutput -Text ($r.StdOut + "`n" + $r.StdErr) -Kind 'create'
    if (-not $parsed.TunnelId) {
        Write-DeployLog '未从 CLI 输出中取得隧道 ID，判定创建失败。' 'ERROR'
        Exit-Code 22
    }

    if (-not $parsed.PublicUrl) {
        Start-Sleep -Seconds 2
        $sr = Invoke-DevBridgeCli -Command 'status' -Arguments @($parsed.TunnelId) -TimeoutSec 20
        $parsed2 = ConvertFrom-TunnelOutput -Text ($sr.StdOut + "`n" + $sr.StdErr) -Kind 'status'
        $parsed.PublicUrl = $parsed2.PublicUrl
    }
    if (-not $parsed.PublicUrl) {
        Write-DeployLog '未能从 CLI 输出中取得公网 URL（不推测、不拼接）。' 'ERROR'
        Exit-Code 23
    }

    $created = Get-Date
    $effectiveHours = $ExpireHours
    if ($parsed.ExpireHint) {
        $m = [regex]::Match($parsed.ExpireHint, '([0-9]+)')
        if ($m.Success) { $effectiveHours = [int]$m.Groups[1].Value }
    }
    if ($effectiveHours -ne $ExpireHours) {
        Write-DeployLog ("实际有效期 {0} 小时，与请求的 {1} 小时不同，按实际值计到期时间。" -f $effectiveHours, $ExpireHours) 'WARN'
    }
    if ($effectiveHours -le 0 -or $effectiveHours -gt 168) {
        Write-DeployLog ("无法接受的有效期：{0} 小时。" -f $effectiveHours) 'ERROR'
        Exit-Code 25
    }

    $state = Read-TunnelState
    $state.name = $TunnelName
    $state.tunnelId = $parsed.TunnelId
    $state.targetPort = $port
    $state.createdAt = $created.ToString('s')
    $state.expireAt = $created.AddHours($effectiveHours).ToString('s')
    $state.publicUrl = $parsed.PublicUrl
    $state.status = 'created'
    $state.cliVersion = Get-TunnelCliVersion
    Write-TunnelState $state | Out-Null

    Write-DeployLog ("隧道已创建：ID={0}，到期时间 {1}" -f $state.tunnelId, $state.expireAt)
    Exit-Code 0
}

function Invoke-Host {
    $state = Read-TunnelState
    $id = if ($TunnelId) { $TunnelId } else { $state.tunnelId }
    if (-not $id) {
        Write-DeployLog '缺少隧道 ID，无法托管（请先 create 或用 -TunnelId 指定）。' 'ERROR'
        Exit-Code 26
    }

    $stdout = Join-Path $script:LogsDir ("tunnel-host-out-{0}.log" -f (Get-Date -Format 'yyyyMMdd-HHmmss'))
    $stderr = Join-Path $script:LogsDir ("tunnel-host-err-{0}.log" -f (Get-Date -Format 'yyyyMMdd-HHmmss'))
    $exe = Get-DevBridgeCmd
    if (-not $exe) {
        Write-DeployLog 'CLI 不可用，无法托管。' 'ERROR'
        Write-DevBridgeSourceRequirement
        Exit-Code 20
    }

    $p = Start-Process -FilePath $exe -ArgumentList @('host', $id) -WorkingDirectory $script:DeployDir `
        -WindowStyle Hidden -RedirectStandardOutput $stdout -RedirectStandardError $stderr -PassThru
    Write-PidFile 'tunnel' $p.Id | Out-Null
    Write-DeployLog ("已启动托管进程 PID={0}（日志：{1}）" -f $p.Id, $stdout)

    $online = $false
    $deadline = (Get-Date).AddSeconds(45)
    while ((Get-Date) -lt $deadline) {
        Start-Sleep -Seconds 3
        $alive = $false
        try { $null = Get-Process -Id $p.Id -ErrorAction Stop; $alive = $true } catch { $alive = $false }
        $sr = Invoke-DevBridgeCli -Command 'status' -Arguments @($id) -TimeoutSec 15
        $stext = ($sr.StdOut + "`n" + $sr.StdErr)
        if ($alive -and $sr.ExitCode -eq 0 -and $stext -match '(?i)(online|running|active|已连接|在线)') {
            $online = $true
            break
        }
    }

    $state = Read-TunnelState
    $state.hostPid = $p.Id
    if (-not $online) {
        $state.status = 'offline'
        Write-TunnelState $state | Out-Null
        Write-DeployLog '托管未在线（平台状态 + 进程存活双证据未成立）。' 'ERROR'
        if (Test-Path $stderr) {
            $tail = (Get-Content -Path $stderr -Tail 20 -ErrorAction SilentlyContinue | Out-String)
            Write-DeployLog ("托管 stderr 末尾：{0}" -f (Mask-Url (Mask-SecretText $tail.Trim()))) 'ERROR'
        }
        Exit-Code 26
    }

    $state.status = 'online'
    Write-TunnelState $state | Out-Null
    Write-DeployLog "托管在线（PID=$($p.Id)）。"
    Exit-Code 0
}

function Invoke-Status {
    $state = Read-TunnelState
    if (-not $state.tunnelId) {
        Write-DeployLog '状态未知：未找到隧道记录。' 'WARN'
        Exit-Code 27
    }
    $sr = Invoke-DevBridgeCli -Command 'status' -Arguments @($state.tunnelId) -TimeoutSec 15
    $remote = ($sr.StdOut + "`n" + $sr.StdErr)

    $now = Get-Date
    $expireAt = $null
    if ($state.expireAt) { try { $expireAt = [datetime]::Parse($state.expireAt) } catch { } }

    $status = $state.status
    if ($remote -match '(?i)(expired|已过期|已到期)') { $status = 'expired' }
    elseif ($remote -match '(?i)(online|running|active|在线)') { $status = 'online' }
    elseif ($remote -match '(?i)(offline|stopped|离线)') { $status = 'offline' }
    elseif ($sr.ExitCode -ne 0) { $status = 'unknown' }

    Write-Host ''
    Write-Host '隧道状态：' -ForegroundColor Cyan
    Write-Host ("  名称：{0}" -f $state.name)
    Write-Host ("  ID：{0}" -f $state.tunnelId)
    Write-Host ("  目标端口：{0}" -f $state.targetPort)
    Write-Host ("  状态：{0}" -f $status)
    Write-Host ("  创建时间：{0}" -f $state.createdAt)
    Write-Host ("  到期时间：{0}" -f $state.expireAt)

    if ($expireAt) {
        $delta = $expireAt - $now
        if ($delta.TotalSeconds -le 0) {
            Write-Host ("  剩余：已到期（{0}）" -f $expireAt) -ForegroundColor Red
            $state.status = 'expired'
            Write-TunnelState $state | Out-Null
            $tp = Read-PidValue 'tunnel'
            if ($tp) { try { & taskkill /PID $tp /T /F *> $null } catch { }; Remove-PidFile 'tunnel' }
            Write-DeployLog '隧道已到期，需重新创建（tunnel -Action create）。' 'ERROR'
            Exit-Code 27
        } else {
            $hours = [int]$delta.TotalHours
            $mins = [int]($delta.TotalMinutes - $hours * 60)
            Write-Host ("  剩余：{0} 小时 {1} 分钟" -f $hours, $mins)
            if ($delta.TotalMinutes -lt 60) {
                Write-Host ("  提醒：剩余 {0} 分钟，即将失效。" -f [int]$delta.TotalMinutes) -ForegroundColor Yellow
            }
        }
    } else {
        Write-Host '  剩余：未知'
    }
    Write-Host ''
    Exit-Code 0
}

function Invoke-Verify {
    $state = Read-TunnelState
    $url = $state.publicUrl
    if ($url -and $url -notmatch '^https?://[A-Za-z0-9.-]+\.[A-Za-z]{2,}') { $url = $null }
    if (-not $url) {
        Write-DeployLog '未取得公网 URL（或格式不合法），无法验证。' 'ERROR'
        Exit-Code 23
    }

    $attempts = 0
    $lastCode = 0
    $lastBody = ''
    $failClass = ''
    $conclusion = '失败'
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $deadline = (Get-Date).AddSeconds(30)
    while ((Get-Date) -lt $deadline -and $attempts -lt 3) {
        $attempts++
        $tmp = [System.IO.Path]::GetTempFileName()
        try {
            $code = (& curl.exe -sS -m 15 -o $tmp -w "%{http_code}" $url 2>$null)
            $lastCode = [int]$code
            $lastBody = [System.IO.File]::ReadAllText($tmp)
        } catch {
            $lastCode = 0
        } finally {
            Remove-Item $tmp -Force -ErrorAction SilentlyContinue
        }
        if ($lastCode -eq 200) {
            $page = Test-TripStarPage -StatusCode $lastCode -Html $lastBody
            if ($page.Conclusion -eq '通过') { $conclusion = '通过'; break }
            $failClass = $page.FailClass
        } elseif ($lastCode -eq 0) {
            $failClass = '连接'
        } else {
            $failClass = '非200'
        }
        Start-Sleep -Seconds 2
    }
    $sw.Stop()

    $state.lastVerification = [pscustomobject]@{
        verifiedAt  = (Get-Date).ToString('s')
        urlMasked   = (Mask-Url $url)
        statusCode  = $lastCode
        attempts    = $attempts
        elapsedMs   = [int]$sw.ElapsedMilliseconds
        pageMatched = ($conclusion -eq '通过')
        conclusion  = $conclusion
        failClass   = $failClass
        websocket   = '未验证'
    }
    Write-TunnelState $state | Out-Null

    if ($conclusion -eq '通过') {
        # 辅助项：静态资源
        try {
            $r = Invoke-WebRequest -Uri ("{0}/assets/" -f $url.TrimEnd('/')) -UseBasicParsing -TimeoutSec 10
        } catch { }
        Write-DeployLog ("公网验证通过：{0}（尝试 {1} 次，耗时 {2} ms）" -f (Mask-Url $url), $attempts, $sw.ElapsedMilliseconds)
        Exit-Code 0
    }

    Write-DeployLog ("公网验证失败：分类={0}，状态码={1}，尝试 {2} 次" -f $failClass, $lastCode, $attempts) 'ERROR'
    if ($failClass -eq '连接' -or $failClass -eq 'DNS') {
        Write-DeployLog '疑似环境受限，标注“受限未验证”。可在外部网络复现：' 'WARN'
        Write-Host ("  curl -sS -m 15 -o body.html -w `"%{{http_code}}`" {0}" -f (Mask-Url $url))
    }
    Write-DeployLog '未通过页面特征判定，不得表述为“已验证通过”。' 'ERROR'
    Exit-Code 24
}

function Invoke-Start {
    Invoke-Precheck | Out-Null
    Invoke-Create | Out-Null
    Invoke-Host | Out-Null
    Invoke-Verify | Out-Null

    $state = Read-TunnelState
    if ($state.status -ne 'online' -or $state.lastVerification.conclusion -ne '通过') {
        Write-DeployLog '未满足交付条件（需 online 且验证通过），不交付 URL。' 'ERROR'
        Exit-Code 24
    }

    $v = $state.lastVerification
    Write-Host ''
    Write-Host '========== TripStar 隧道交付信息 ==========' -ForegroundColor Green
    Write-Host ("  隧道名：{0}" -f $state.name)
    Write-Host ("  隧道 ID：{0}" -f $state.tunnelId)
    Write-Host ("  目标端口：{0}" -f $state.targetPort)
    Write-Host ("  创建时间：{0}" -f $state.createdAt)
    Write-Host ("  到期时间：{0}" -f $state.expireAt)
    Write-Host ("  公网 URL：{0}" -f $state.publicUrl) -ForegroundColor Yellow
    Write-Host '  （该 URL 视同敏感信息，仅告知具体使用者）'
    Write-Host ("  托管状态：{0}" -f $state.status)
    Write-Host ("  验证证据：{0} 状态码 {1}，尝试 {2} 次，耗时 {3} ms，页面特征匹配 {4}" -f $v.verifiedAt, $v.statusCode, $v.attempts, $v.elapsedMs, $v.pageMatched)
    Write-Host ("  WebSocket：{0}" -f $v.websocket)
    Write-Host '  暴露范围：平台随机子域 + 平台既有策略（额外访问控制待确认）'
    Write-Host '  回收命令：deploy.ps1 tunnel -TunnelAction stop'
    Write-Host '===========================================' -ForegroundColor Green
    Write-Host ''
    Exit-Code 0
}

function Invoke-Reconnect {
    $state = Read-TunnelState
    if (-not $state.tunnelId) {
        Write-DeployLog '缺少隧道 ID，请重新 create。' 'ERROR'
        Exit-Code 26
    }
    if ($state.expireAt) {
        try {
            if ([datetime]::Parse($state.expireAt) -le (Get-Date)) {
                Write-DeployLog '隧道已过期，请重新 create。' 'ERROR'
                Exit-Code 26
            }
        } catch { }
    }
    Invoke-Host | Out-Null
    $sr = Invoke-DevBridgeCli -Command 'status' -Arguments @($state.tunnelId) -TimeoutSec 20
    $parsed = ConvertFrom-TunnelOutput -Text ($sr.StdOut + "`n" + $sr.StdErr) -Kind 'status'
    if ($parsed.PublicUrl) {
        if ($parsed.PublicUrl -eq $state.publicUrl) {
            Write-DeployLog '重连成功，公网地址不变。'
        } else {
            $old = $state.publicUrl
            Write-DeployLog ("地址已变更：新 {0}；旧 {1} 已失效。" -f (Mask-Url $parsed.PublicUrl), (Mask-Url $old)) 'WARN'
            $state.publicUrl = $parsed.PublicUrl
            Write-TunnelState $state | Out-Null
            Invoke-Verify | Out-Null
        }
    } else {
        Write-DeployLog '重连后未能取得地址，请人工核对。' 'WARN'
    }
    Exit-Code 0
}

function Invoke-Stop {
    $state = Read-TunnelState
    if ($Reason -and $Reason -match '(?i)security') {
        Write-Host '已紧急停止公网访问（原因：安全风险）。' -ForegroundColor Red
    }

    if ($state.status -eq 'released') {
        Write-DeployLog '隧道已回收，无需重复操作。'
        Exit-Code 0
    }

    $tp = Read-PidValue 'tunnel'
    $killOk = $true
    if ($tp) {
        try { & taskkill /PID $tp /T /F *> $null } catch { $killOk = $false }
        Remove-PidFile 'tunnel'
    }

    $releaseOk = $true
    if ($state.tunnelId) {
        $help = Invoke-DevBridgeCli -Command '--help' -TimeoutSec 10
        $helpText = $help.StdOut + "`n" + $help.StdErr
        $releaseCmd = $null
        foreach ($cand in @('release', 'delete', 'remove', 'stop')) {
            if ($helpText -match ('(?i)\b' + $cand + '\b')) { $releaseCmd = $cand; break }
        }
        if ($releaseCmd) {
            $r = Invoke-DevBridgeCli -Command $releaseCmd -Arguments @($state.tunnelId) -TimeoutSec 25
            if ($r.ExitCode -ne 0) { $releaseOk = $false }
        } else {
            Write-DeployLog '未能确认平台释放命令（--help 不可读），请人工在原平台释放隧道。' 'WARN'
            $releaseOk = $false
        }
    }

    if (-not $killOk -or -not $releaseOk) {
        $state.status = 'failed'
        Write-TunnelState $state | Out-Null
        Write-DeployLog ('回收未完全成功：{0}。手工步骤：taskkill /PID <pid> /T /F；并在平台释放隧道。' -f $(if (-not $killOk) { '托管进程无法终止' } else { '平台拒绝释放' })) 'ERROR'
        Exit-Code 28
    }

    $state.status = 'released'
    $state.publicUrl = $null
    Write-TunnelState $state | Out-Null
    Write-DeployLog '已回收隧道，原公网 URL 失效。'
    Exit-Code 0
}

# ---------- 动作分发 ----------

$act = $Action
if ([string]::IsNullOrWhiteSpace($act) -or ($script:Actions -notcontains $act)) {
    Write-Host ''
    Write-Host 'TripStar 隧道入口 —— 可用动作：' -ForegroundColor Cyan
    Write-Host '  prepare    探测 CLI 与来源索取（不安装）'
    Write-Host '  precheck   三项前置校验（CLI / 登录态 / 本地服务）'
    Write-Host '  create     创建隧道（默认端口 8000，有效期 24h）'
    Write-Host '  host       后台托管隧道'
    Write-Host '  status     查询状态与剩余时长'
    Write-Host '  verify     公网 URL 页面特征验证'
    Write-Host '  start      一条龙：precheck → create → host → verify → 交付'
    Write-Host '  reconnect  重连与地址变更核对'
    Write-Host '  stop       回收隧道（-Reason SecurityRisk 为紧急停止）'
    Write-Host ''
    exit 1
}

switch ($act) {
    'prepare'   { Invoke-Prepare }
    'precheck'  { Invoke-Precheck | Out-Null; Exit-Code 0 }
    'create'    { Invoke-Create }
    'host'      { Invoke-Host }
    'status'    { Invoke-Status }
    'verify'    { Invoke-Verify }
    'start'     { Invoke-Start }
    'reconnect' { Invoke-Reconnect }
    'stop'      { Invoke-Stop }
}
Exit-Code 0