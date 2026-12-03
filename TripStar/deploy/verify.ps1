# TripStar 运行验证
# 用法：verify.ps1 [-BackendPort 8000] [-FrontendUrl http://localhost:5173] [-IncludeTunnel]
# 内容：后端 /health 探活、/docs 可达性、前端页面三项特征判定（复用 Test-TripStarPage）；
#       -IncludeTunnel 时附带公网隧道验证（未交付则标注“未验证”，不宣称通过）。

param(
    [int]$BackendPort = 8000,
    [string]$FrontendUrl = 'http://localhost:5173',
    [switch]$IncludeTunnel
)

$ErrorActionPreference = 'Continue'
. (Join-Path $PSScriptRoot '_common.ps1')

$log = Start-DeployLog 'verify'
Write-DeployLog "运行验证开始（日志：$log）"

$failures = 0

# 1. 后端 /health
$healthUrl = "http://localhost:{0}/health" -f $BackendPort
Write-DeployLog "[阶段 1/4] 后端健康探测：$healthUrl"
try {
    $r = Invoke-WebRequest -Uri $healthUrl -UseBasicParsing -TimeoutSec 10
    if ($r.StatusCode -eq 200 -and $r.Content -match 'status') {
        Write-DeployLog ("[OK] /health 通过：{0}" -f $r.Content.Trim())
    } else {
        Write-DeployLog ("[FAIL] /health 返回状态码 {0}" -f $r.StatusCode) 'ERROR'
        $failures++
    }
} catch {
    Write-DeployLog ("[FAIL] /health 不可达：{0}（请检查后端是否启动及监听地址）" -f $_.Exception.Message) 'ERROR'
    $failures++
}

# 2. 后端 /docs
$docsUrl = "http://localhost:{0}/docs" -f $BackendPort
Write-DeployLog "[阶段 2/4] 接口文档探测：$docsUrl"
try {
    $r = Invoke-WebRequest -Uri $docsUrl -UseBasicParsing -TimeoutSec 10
    if ($r.StatusCode -eq 200) {
        Write-DeployLog '[OK] /docs 可达（HTTP 200）'
    } else {
        Write-DeployLog ("[FAIL] /docs 返回状态码 {0}" -f $r.StatusCode) 'ERROR'
        $failures++
    }
} catch {
    Write-DeployLog ("[FAIL] /docs 不可达：{0}" -f $_.Exception.Message) 'ERROR'
    $failures++
}

# 3. 前端页面（三项特征判定，与公网验证同一函数）
Write-DeployLog "[阶段 3/4] 前端页面三项特征判定：$FrontendUrl"
$frontOk = $false
foreach ($u in @($FrontendUrl, 'http://localhost:4173/', ("http://localhost:{0}/" -f $BackendPort))) {
    try {
        $r = Invoke-WebRequest -Uri $u -UseBasicParsing -TimeoutSec 10
        $page = Test-TripStarPage -StatusCode $r.StatusCode -Html $r.Content
        if ($page.Conclusion -eq '通过') {
            Write-DeployLog ("[OK] 页面特征通过：{0}（HTTP {1}，匹配 {2}）" -f $u, $r.StatusCode, ($page.Matched -join '+'))
            $frontOk = $true
            break
        } else {
            Write-DeployLog ("[WARN] {0} 判定失败：{1}（HTTP {2}）" -f $u, $page.FailClass, $r.StatusCode) 'WARN'
        }
    } catch { }
}
if (-not $frontOk) {
    Write-DeployLog ("[FAIL] 前端页面未通过三项特征判定（已尝试 {0}、4173、后端同源）。" -f $FrontendUrl) 'ERROR'
    $failures++
}

# 4. 公网隧道（可选）
if ($IncludeTunnel) {
    Write-DeployLog '[阶段 4/4] 公网隧道验证'
    $state = Read-TunnelState
    if (-not $state.tunnelId -or $state.status -ne 'online') {
        Write-DeployLog '隧道未启动：请先执行 deploy.ps1 tunnel -TunnelAction start' 'WARN'
        Write-DeployLog '公网项标记为“未验证”（不得宣称通过）。' 'WARN'
        $failures++
    } else {
        & (Join-Path $PSScriptRoot 'tunnel.ps1') -Action 'verify'
        if ($LASTEXITCODE -ne 0) {
            Write-DeployLog ("隧道验证失败（退出码 {0}）。" -f $LASTEXITCODE) 'ERROR'
            $failures++
        }
    }
} else {
    Write-DeployLog '[阶段 4/4] 未启用公网隧道验证（使用 -IncludeTunnel 开启）。'
}

Write-Host ''
if ($failures -eq 0) {
    Write-DeployLog '运行验证全部通过。'
    exit 0
}
Write-DeployLog ("运行验证存在 {0} 项失败，请按上方阶段提示处置。" -f $failures) 'ERROR'
exit 1