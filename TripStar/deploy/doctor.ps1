# TripStar 必填配置体检
# 用法：doctor.ps1 [-Json]
# 说明：只提示、不阻断、不修改任何配置；缺失 .env 时从 .env.example 生成模板后继续体检。

param(
    [switch]$Json
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '_common.ps1')

$backendEnv  = Join-Path $script:BackendDir '.env'
$frontendEnv = Join-Path $script:FrontendDir '.env'

$generated = @()
if (Ensure-EnvFromExample $backendEnv)  { $generated += $backendEnv }
if (Ensure-EnvFromExample $frontendEnv) { $generated += $frontendEnv }

if (-not $Json) {
    $log = Start-DeployLog 'doctor'
    Write-DeployLog "配置体检开始（日志：$log）"
    foreach ($g in $generated) {
        Write-DeployLog "已从模板生成：$g ，请补全必填项。" 'WARN'
    }
}

$b = Read-EnvFile $backendEnv
$f = Read-EnvFile $frontendEnv

$defs = @(
    @{ Key = 'LLM_API_KEY';                 Required = $true; Scope = $backendEnv;  Hint = '后端 .env：大模型 API Key' },
    @{ Key = 'LLM_BASE_URL';                Required = $true; Scope = $backendEnv;  Hint = '后端 .env：兼容 OpenAI 格式的服务地址' },
    @{ Key = 'LLM_MODEL_ID';                Required = $true; Scope = $backendEnv;  Hint = '后端 .env：模型名称（需支持结构化输出）' },
    @{ Key = 'VITE_AMAP_WEB_KEY';           Required = $true; Scope = $backendEnv;  Hint = '后端 .env：高德 Web 服务 Key（REST）' },
    @{ Key = 'XHS_COOKIE';                  Required = $true; Scope = $backendEnv;  Hint = '后端 .env：小红书网页端登录 Cookie' },
    @{ Key = 'VITE_AMAP_WEB_JS_KEY';        Required = $true; Scope = $frontendEnv; Hint = '前端 .env：高德 Web端(JS API) Key' },
    @{ Key = 'VITE_AMAP_SECURITY_JS_CODE';  Required = $true; Scope = $frontendEnv; Hint = '前端 .env：高德 JS API 安全密钥 JSCode' },
    @{ Key = 'GOOGLE_MAPS_API_KEY';         Required = $false; Scope = $backendEnv; Hint = '可选：启用 Google 地图引擎' },
    @{ Key = 'GOOGLE_MAPS_PROXY';           Required = $false; Scope = $backendEnv; Hint = '可选：Google Maps 后端代理' }
)

$items = @()
foreach ($d in $defs) {
    $map = if ($d.Scope -eq $frontendEnv) { $f } else { $b }
    $items += [pscustomobject]@{
        Name       = $d.Key
        Required   = $d.Required
        Configured = (Test-EnvConfigured $map $d.Key)
        SourceFile = $d.Scope
        Hint       = $d.Hint
    }
}

$missingRequired = @($items | Where-Object { $_.Required -and -not $_.Configured })

if ($Json) {
    $payload = [pscustomobject]@{
        backendEnv        = $backendEnv
        frontendEnv       = $frontendEnv
        generated         = $generated
        hasMissingRequired = ($missingRequired.Count -gt 0)
        items             = $items
    }
    Write-Output ($payload | ConvertTo-Json -Depth 5)
    exit 0
}

Write-Host ''
Write-Host '必填配置体检结果：' -ForegroundColor Cyan
foreach ($it in $items) {
    $tag = if ($it.Configured) { '已配置' } else { if ($it.Required) { '未配置(必填)' } else { '未配置(可选)' } }
    $color = if ($it.Configured) { 'Green' } else { if ($it.Required) { 'Red' } else { 'DarkGray' } }
    Write-Host ("  [{0}] {1,-26} {2}" -f $tag, $it.Name, $it.Hint) -ForegroundColor $color
}
Write-Host ''

if ($missingRequired.Count -gt 0) {
    Write-Host ("存在 {0} 项必填配置缺失；服务仍可启动，但相关功能不可用。" -f $missingRequired.Count) -ForegroundColor Yellow
    Write-Host '请在下列文件中补全：' -ForegroundColor Yellow
    Write-Host ("  后端：{0}" -f $backendEnv)
    Write-Host ("  前端：{0}" -f $frontendEnv)
} else {
    Write-Host '必填配置完整。' -ForegroundColor Green
}
Write-Host ''
exit 0