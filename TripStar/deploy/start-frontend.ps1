# TripStar 前端启动 / 构建
# 用法：start-frontend.ps1 [-Mode dev|build|preview]
#   dev     开发服务器（默认 5173，含 /api 代理到 8000）
#   build   构建产物到 frontend\dist
#   preview 预览 dist 产物

param(
    [string]$Mode = 'dev'
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '_common.ps1')

$validModes = @('dev', 'build', 'preview')
if ($validModes -notcontains $Mode) {
    Write-Host ("未知前端模式：{0}；可用：dev | build | preview" -f $Mode)
    exit 2
}

$log = Start-DeployLog 'frontend'
Write-DeployLog ("启动前端（模式：{0}，日志：{1}）" -f $Mode, $log)

$nm = Join-Path $script:FrontendDir 'node_modules'
if (-not (Test-Path $nm)) {
    Write-DeployLog '前端依赖未安装：未找到 frontend\node_modules。请先执行：deploy.ps1 install' 'ERROR'
    exit 1
}

$frontendEnv = Join-Path $script:FrontendDir '.env'
if (Ensure-EnvFromExample $frontendEnv) {
    Write-DeployLog "已从模板生成：$frontendEnv ，请补全 VITE_AMAP_WEB_JS_KEY 与 VITE_AMAP_SECURITY_JS_CODE。" 'WARN'
}

$npm = Get-NpmCmd

if ($Mode -eq 'build') {
    Write-DeployLog '执行构建：npm run build'
    Push-Location $script:FrontendDir
    try {
        & $npm run build
        $rc = $LASTEXITCODE
    } finally {
        Pop-Location
    }
    if ($rc -ne 0) {
        Write-DeployLog ("前端构建失败（退出码 {0}）；已保留失败前产物。" -f $rc) 'ERROR'
        exit $rc
    }
    $dist = Join-Path $script:FrontendDir 'dist'
    if (Test-Path (Join-Path $dist 'index.html')) {
        Write-DeployLog ("✅ 构建完成，产物目录：{0}" -f $dist)
        exit 0
    }
    Write-DeployLog '构建命令已结束，但未检出 dist\index.html。' 'ERROR'
    exit 1
}

# dev / preview：后台启动
if ($Mode -eq 'dev') {
    $port = 5173
    $argsList = @('run', 'dev')
} else {
    $port = 4173
    $argsList = @('run', 'preview')
}

if (Test-PortInUse $port) {
    Write-DeployLog ("端口 {0} 已被占用，请释放后重试。" -f $port) 'ERROR'
    exit 1
}

$stdout = Join-Path $script:LogsDir ("frontend-{0}-out-{1}.log" -f $Mode, (Get-Date -Format 'yyyyMMdd-HHmmss'))
$stderr = Join-Path $script:LogsDir ("frontend-{0}-err-{1}.log" -f $Mode, (Get-Date -Format 'yyyyMMdd-HHmmss'))

$proc = Start-Process -FilePath $npm `
    -ArgumentList $argsList `
    -WorkingDirectory $script:FrontendDir `
    -RedirectStandardOutput $stdout `
    -RedirectStandardError $stderr `
    -WindowStyle Hidden -PassThru

Write-PidFile 'frontend' $proc.Id | Out-Null
Write-DeployLog ("已启动进程 PID={0}，PID 文件：{1}" -f $proc.Id, (Get-PidFile 'frontend'))

$url = "http://localhost:{0}/" -f $port
$ok = Wait-Http $url 60
if ($ok) {
    Write-DeployLog ("✅ 前端已就绪：{0} （模式：{1}）" -f $url, $Mode)
    exit 0
}

Write-DeployLog '前端未在预期时间内就绪，请检查以下日志：' 'ERROR'
Write-DeployLog ("  stdout: {0}" -f $stdout)
Write-DeployLog ("  stderr: {0}" -f $stderr)
if (Test-Path $stderr) {
    $tail = (Get-Content -Path $stderr -Tail 30 -ErrorAction SilentlyContinue | Out-String)
    Write-DeployLog ("stderr 末尾：`n{0}" -f $tail.Trim()) 'ERROR'
}
exit 1