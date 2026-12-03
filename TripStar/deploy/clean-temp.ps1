# TripStar 临时中间产物清理
# 用法：clean-temp.ps1 [-WhatIf]
# 说明：白名单 ∩ 非保护项 双重校验 + 父目录断言；仅删除工作目录根部的一次性文件。
#       隧道产物（tunnel-state.json / tunnel.pid / logs）永不进入待删清单；只删文件，不递归删目录。

param(
    [switch]$WhatIf
)

$ErrorActionPreference = 'Continue'
. (Join-Path $PSScriptRoot '_common.ps1')

$log = Start-DeployLog 'clean-temp'
Write-DeployLog ("清理工作目录根部临时产物（工作根：{0}，日志：{1}）" -f $script:WorkRoot, $log)

# 白名单：仅这些一次性文件允许被删除
$whitelist = @(
    'TripStar-main.zip',
    'files.json',
    'fetch_src.js',
    'fetch_missing.js',
    'probe.py',
    'tree.json'
)

# 二级保护（deny-list）：工作区根受保护条目 + 隧道运行产物名
$denyNames = @($script:ProtectedRootEntries) + @('tunnel-state.json', 'tunnel.pid', 'logs', 'codearts-ai-basics-res')

function Test-Denied([string]$FileName) {
    foreach ($d in $denyNames) {
        if ($FileName -eq $d) { return $true }
    }
    return $false
}

$targets = @()
$excluded = @()
$skippedByParent = @()

foreach ($n in $whitelist) {
    $full = Join-Path $script:WorkRoot $n

    if (Test-Denied $n -or (Test-ProtectedRootEntry $n)) {
        $excluded += $n
        continue
    }

    # 父目录断言：目标绝对路径的父目录必须严格等于工作根
    $parent = Split-Path -Parent $full
    if ($parent -ne $script:WorkRoot) {
        $skippedByParent += $n
        continue
    }

    if (Test-Path $full) {
        $targets += [pscustomobject]@{ Name = $n; Full = $full }
    }
}

if ($excluded.Count -gt 0) {
    Write-DeployLog ("已排除受保护条目：{0}" -f ($excluded -join ', ')) 'WARN'
}
if ($skippedByParent.Count -gt 0) {
    Write-DeployLog ("父目录断言拦截（非工作根直属，已跳过）：{0}" -f ($skippedByParent -join ', ')) 'WARN'
}

if ($targets.Count -eq 0) {
    Write-DeployLog '未发现待清理的临时产物（白名单文件均不存在或已清理）。'
    exit 0
}

Write-Host ''
Write-Host '待清理清单：' -ForegroundColor Cyan
foreach ($t in $targets) {
    try { $size = (Get-Item -Path $t.Full).Length } catch { $size = 0 }
    Write-Host ("  - {0}  ({1} 字节)" -f $t.Name, $size)
}
Write-Host ''

if ($WhatIf) {
    Write-DeployLog ("-WhatIf 预览：共 {0} 个文件将被删除（未实际执行）。" -f $targets.Count) 'WARN'
    exit 0
}

$deleted = @()
$skipped = @()
foreach ($t in $targets) {
    try {
        Remove-Item -Path $t.Full -Force -ErrorAction Stop
        $deleted += $t.Name
    } catch {
        $skipped += ("{0}（{1}）" -f $t.Name, $_.Exception.Message)
    }
}

Write-DeployLog ("删除结果：成功 {0} 个" -f $deleted.Count)
if ($deleted.Count -gt 0) { Write-DeployLog ("  已删除：{0}" -f ($deleted -join ', ')) }
if ($skipped.Count -gt 0) {
    Write-DeployLog ("  跳过（可能被占用）：{0}" -f ($skipped -join '; ')) 'WARN'
}

Write-DeployLog '保留项（永不进入待删清单）：TripStar\ 源码与部署产物（.venv / node_modules / dist）、各 .env、tunnel-state.json、tunnel.pid、logs\、.codeartsdoer\、.merkle-snapshot.json、codearts-ai-basics-res\。'
exit 0