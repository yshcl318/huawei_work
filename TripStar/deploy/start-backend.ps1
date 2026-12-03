# TripStar 后端启动
# 用法：start-backend.ps1 [-Port 8000] [-BindHost 0.0.0.0]
# 说明：启动前体检（不阻断）→ 以 backend 为工作目录启动 uvicorn → 日志与 PID 落盘。

param(
    [int]$Port = 8000,
    [string]$BindHost = '0.0.0.0'
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '_common.ps1')

$log = Start-DeployLog 'backend'
Write-DeployLog "启动后端（日志：$log）"

# 1. 依赖就绪校验
$venvPy = Join-Path $script:BackendDir '.venv\Scripts\python.exe'
if (-not (Test-Path $venvPy)) {
    Write-DeployLog '后端依赖未安装：未找到 backend\.venv。请先执行：deploy.ps1 install' 'ERROR'
    exit 1
}

# 2. 配置落地 + 体检（非阻断）
$backendEnv = Join-Path $script:BackendDir '.env'
if (Ensure-EnvFromExample $backendEnv) {
    Write-DeployLog "已从模板生成：$backendEnv ，请补全必填项。" 'WARN'
}
Write-DeployLog '执行必填配置体检（只提示不阻断）...'
& (Join-Path $PSScriptRoot 'doctor.ps1') | Out-Null

$redisPid = $null

# 3. 端口占用检测
if (Test-PortInUse $Port) {
    Write-DeployLog ("端口 {0} 已被占用，请释放端口或使用 -Port 指定其它端口。" -f $Port) 'ERROR'
    exit 1
}

# 4. 启动 uvicorn
$stdout = Join-Path $script:LogsDir ("backend-stdout-{0}.log" -f (Get-Date -Format 'yyyyMMdd-HHmmss'))
$stderr = Join-Path $script:LogsDir ("backend-stderr-{0}.log" -f (Get-Date -Format 'yyyyMMdd-HHmmss'))
Write-DeployLog ("工作目录：{0}" -f $script:BackendDir)
Write-DeployLog ("命令：python -m uvicorn app.api.main:app --host {0} --port {1}" -f $BindHost, $Port)

$proc = Start-Process -FilePath $venvPy `
    -ArgumentList @('-m', 'uvicorn', 'app.api.main:app', '--host', $BindHost, '--port', "$Port") `
    -WorkingDirectory $script:BackendDir `
    -RedirectStandardOutput $stdout `
    -RedirectStandardError $stderr `
    -WindowStyle Hidden -PassThru

Write-PidFile 'backend' $proc.Id | Out-Null
Write-DeployLog ("已启动进程 PID={0}，PID 文件：{1}" -f $proc.Id, (Get-PidFile 'backend'))

# 5. 确认成功标志（监听地址/端口）
$ok = Wait-Http ("http://localhost:{0}/health" -f $Port) 45
if ($ok) {
    Write-DeployLog ("✅ 后端已就绪：Uvicorn running on http://{0}:{1}" -f $BindHost, $Port)
    Write-DeployLog ("接口文档：http://localhost:{0}/docs" -f $Port)
    exit 0
}

# 失败：输出日志尾部辅助定位
Write-DeployLog '后端未在预期时间内就绪，请检查以下日志：' 'ERROR'
Write-DeployLog ("  stdout: {0}" -f $stdout)
Write-DeployLog ("  stderr: {0}" -f $stderr)
if (Test-Path $stderr) {
    $tail = (Get-Content -Path $stderr -Tail 30 -ErrorAction SilentlyContinue | Out-String)
    Write-DeployLog ("stderr 末尾：`n{0}" -f $tail.Trim()) 'ERROR'
}
exit 1