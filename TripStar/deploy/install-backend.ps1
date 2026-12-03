# TripStar 后端依赖安装
# 用法：install-backend.ps1 [-PythonExe <path>] [-UseUv]
# 内容：Python 版本校验 → 创建/复用 .venv → 安装 requirements.txt → 安装 backend 签名引擎 Node 依赖

param(
    [string]$PythonExe,
    [switch]$UseUv
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '_common.ps1')

$log = Start-DeployLog 'install-backend'
Write-DeployLog "开始安装后端依赖（日志：$log）"

# 1. 解析 / 校验 Python（需 >=3.10 且自身支持 venv 模块）
function Test-PythonUsable([string]$Exe) {
    if (-not $Exe -or -not (Test-Path $Exe)) { return $false }
    $v = Get-PythonVersion $Exe
    if (-not $v -or $v -lt [version]'3.10.0') { return $false }
    $prev = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    & $Exe -c "import venv" *> $null
    $ok = ($LASTEXITCODE -eq 0)
    $ErrorActionPreference = $prev
    return $ok
}

if ($PythonExe) {
    if (-not (Test-PythonUsable $PythonExe)) {
        $v = Get-PythonVersion $PythonExe
        Write-DeployLog ("指定的 Python 不可用：{0}（版本 {1}）；需 Python >= 3.10 且包含 venv 模块。" -f $PythonExe, $v) 'ERROR'
        exit 1
    }
} else {
    $candidates = @('D:\IDA_Pro_8.3\python311\python.exe')
    $c = Get-Command python.exe -ErrorAction SilentlyContinue
    if ($c) { $candidates += $c.Source }
    $candidates += (Join-Path $env:USERPROFILE 'AppData\Local\Programs\Python\Python314\python.exe')
    $candidates += (Join-Path $env:USERPROFILE 'AppData\Local\Programs\Python\Python313\python.exe')
    $candidates += (Join-Path $env:USERPROFILE 'AppData\Local\Programs\Python\Python312\python.exe')

    foreach ($cand in $candidates) {
        if (Test-PythonUsable $cand) { $PythonExe = $cand; break }
        if (Test-Path $cand) {
            $v = Get-PythonVersion $cand
            Write-DeployLog ("候选 Python 不可用（跳过）：{0} 版本 {1}" -f $cand, $v) 'WARN'
        }
    }
}
if (-not $PythonExe) {
    Write-DeployLog '未找到可用的 Python 解释器（需 >= 3.10 且包含 venv）。请安装完整版 Python 后重试，或用 -PythonExe 指定路径。' 'ERROR'
    exit 1
}
$pyVer = Get-PythonVersion $PythonExe
Write-DeployLog "使用 Python：$PythonExe ($pyVer)"

# 2. 创建 / 复用虚拟环境
$venv   = Join-Path $script:BackendDir '.venv'
$venvPy = Join-Path $venv 'Scripts\python.exe'
if ((Test-Path $venv) -and -not (Test-Path $venvPy)) {
    Write-DeployLog "检测到不完整的虚拟环境目录，清理后重建：$venv" 'WARN'
    Remove-Item -Path $venv -Recurse -Force -ErrorAction SilentlyContinue
}
if (Test-Path $venvPy) {
    Write-DeployLog "检测到已存在的虚拟环境，直接复用：$venv"
} else {
    Write-DeployLog "创建虚拟环境：$venv"
    & $PythonExe -m venv $venv
    if (-not (Test-Path $venvPy)) {
        Write-DeployLog '虚拟环境创建失败，请检查 Python 安装与磁盘权限。' 'ERROR'
        exit 1
    }
}

# 3. 安装 Python 依赖
$req = Join-Path $script:BackendDir 'requirements.txt'
if (-not (Test-Path $req)) {
    Write-DeployLog "未找到依赖清单：$req" 'ERROR'
    exit 1
}
$uv = Get-Command uv -ErrorAction SilentlyContinue
if ($UseUv -and -not $uv) {
    Write-DeployLog '未检测到 uv，回退使用 pip 安装（如需 uv，请先安装后再用 -UseUv）。' 'WARN'
}
if ($uv -and $UseUv) {
    Write-DeployLog '使用 uv 安装 Python 依赖...'
    & $uv.Source pip install -r $req --python $venvPy
} else {
    $pipIndex = 'https://pypi.tuna.tsinghua.edu.cn/simple'
    Write-DeployLog ("使用 pip 安装 Python 依赖（镜像源：{0}，首次可能较慢）..." -f $pipIndex)
    & $venvPy -m pip install --upgrade pip --quiet -i $pipIndex --timeout 120 --retries 5
    & $venvPy -m pip install -r $req -i $pipIndex --timeout 120 --retries 5
}
if ($LASTEXITCODE -ne 0) {
    Write-DeployLog ("Python 依赖安装失败（退出码 {0}）。请检查网络或更换镜像源后重试；已下载部分保留。" -f $LASTEXITCODE) 'ERROR'
    exit $LASTEXITCODE
}

Write-DeployLog '校验关键依赖导入...'
& $venvPy -c "import fastapi, uvicorn"
if ($LASTEXITCODE -ne 0) {
    Write-DeployLog '关键依赖（fastapi / uvicorn）导入校验失败。' 'ERROR'
    exit 1
}
Write-DeployLog 'Python 依赖安装完成。'

# 4. 安装后端签名引擎 Node 依赖
$npm = Get-NpmCmd
$nodeExe = Get-NodeExe
$nodeVer = Get-NodeVersion $nodeExe
if ($nodeVer -and $nodeVer -lt [version]'18.0.0') {
    Write-DeployLog ("Node.js 版本不满足：当前 {0}，所需 >= 18.0.0" -f $nodeVer) 'ERROR'
    exit 1
}
Write-DeployLog ("使用 npm：{0}" -f $npm)
Push-Location $script:BackendDir
try {
    Write-DeployLog '安装后端 Node 依赖（小红书签名引擎：crypto-js / jsdom）...'
    & $npm install --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) {
        Write-DeployLog ("后端 Node 依赖安装失败（退出码 {0}）。" -f $LASTEXITCODE) 'ERROR'
        exit $LASTEXITCODE
    }
} finally {
    Pop-Location
}

$nm = Join-Path $script:BackendDir 'node_modules'
if ((Test-Path (Join-Path $nm 'crypto-js')) -and (Test-Path (Join-Path $nm 'jsdom'))) {
    Write-DeployLog '后端 Node 依赖就绪（crypto-js / jsdom）。'
} else {
    Write-DeployLog '未完整检测到 crypto-js / jsdom，请检查上方 npm 输出。' 'WARN'
}

Write-DeployLog '后端依赖安装全部完成。'
exit 0