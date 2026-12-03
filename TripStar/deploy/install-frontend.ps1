# TripStar 前端依赖安装
# 用法：install-frontend.ps1

param()

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '_common.ps1')

$log = Start-DeployLog 'install-frontend'
Write-DeployLog "开始安装前端依赖（日志：$log）"

# 1. 校验 Node.js 版本
$nodeExe = Get-NodeExe
$nodeVer = Get-NodeVersion $nodeExe
if (-not $nodeVer) {
    Write-DeployLog '未找到可用的 Node.js，请安装 Node.js 18+ 并确保 PATH 可用。' 'ERROR'
    exit 1
}
if ($nodeVer -lt [version]'18.0.0') {
    Write-DeployLog ("Node.js 版本不满足：当前 {0}，所需 >= 18.0.0" -f $nodeVer) 'ERROR'
    exit 1
}
Write-DeployLog "使用 Node.js：$nodeExe (v$nodeVer)"

$pkg = Join-Path $script:FrontendDir 'package.json'
if (-not (Test-Path $pkg)) {
    Write-DeployLog "未找到前端工程：$pkg" 'ERROR'
    exit 1
}

# 2. 安装依赖（幂等）
$npm = Get-NpmCmd
$nm = Join-Path $script:FrontendDir 'node_modules'
if (Test-Path $nm) {
    Write-DeployLog '检测到已存在的 node_modules，执行增量安装（复用）。'
} else {
    Write-DeployLog '安装前端依赖（首次可能较慢）...'
}

Push-Location $script:FrontendDir
try {
    $npmRegistry = 'https://registry.npmmirror.com'
    Write-DeployLog ("npm 镜像源：{0}" -f $npmRegistry)
    & $npm install --no-audit --no-fund --registry $npmRegistry
    if ($LASTEXITCODE -ne 0) {
        Write-DeployLog ("前端依赖安装失败（退出码 {0}）。请检查网络或更换镜像源后重试；已下载部分保留。" -f $LASTEXITCODE) 'ERROR'
        exit $LASTEXITCODE
    }
} finally {
    Pop-Location
}

if (Test-Path (Join-Path $nm 'vite')) {
    Write-DeployLog '前端依赖就绪（vite 可用）。'
} else {
    Write-DeployLog '未检测到 vite，请检查上方 npm 输出。' 'WARN'
}

Write-DeployLog '前端依赖安装完成。'
exit 0