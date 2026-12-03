# TripStar 部署统一入口
# 用法：deploy.ps1 -Command <install|start|stop|doctor|verify|clean|tunnel> [-Mode dev|build|preview] [-Port 8000] `
#                  [-WhatIf] [-Json] [-IncludeTunnel] `
#                  [-TunnelAction <precheck|prepare|create|host|status|verify|start|reconnect|stop>] `
#                  [-TunnelName <name>] [-TunnelPort 8000] [-ExpireHours 24] [-TunnelId <id>]

param(
    [string]$Command,
    [string]$Mode = 'dev',
    [int]$Port = 8000,
    [switch]$WhatIf,
    [switch]$Json,
    [switch]$IncludeTunnel,
    [string]$TunnelAction,
    [string]$TunnelName,
    [int]$TunnelPort = 8000,
    [int]$ExpireHours = 24,
    [string]$TunnelId
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '_common.ps1')

$valid = @('install', 'start', 'stop', 'doctor', 'verify', 'clean', 'tunnel')

if ([string]::IsNullOrWhiteSpace($Command) -or ($valid -notcontains $Command)) {
    Write-Host ''
    Write-Host 'TripStar 部署入口 —— 可用子命令：' -ForegroundColor Cyan
    Write-Host '  install   安装后端（Python + Node 签名引擎）与前端依赖（幂等）'
    Write-Host '  start     启动后端与前端（-Mode dev|build|preview，默认 dev）'
    Write-Host '  stop      先回收隧道，再停止本项目后端 / 前端进程'
    Write-Host '  doctor    必填配置体检（-Json 输出结构化结果）'
    Write-Host '  verify    运行验证（-IncludeTunnel 时附带公网隧道验证）'
    Write-Host '  clean     清理工作目录根部的临时中间产物（-WhatIf 仅预览）'
    Write-Host '  tunnel    隧道发布（precheck/prepare/create/host/status/verify/start/reconnect/stop）'
    Write-Host ''
    Write-Host '示例：deploy.ps1 install'
    Write-Host '      deploy.ps1 start -Mode dev -Port 8000'
    Write-Host '      deploy.ps1 tunnel -TunnelAction start -TunnelName tripstar -ExpireHours 24'
    Write-Host '      deploy.ps1 verify -IncludeTunnel'
    Write-Host '      deploy.ps1 clean -WhatIf'
    Write-Host ''
    exit 2
}

Write-Host ("TripStar 工作根：{0}" -f $script:TripStarRoot) -ForegroundColor Cyan

switch ($Command) {
    'install' {
        & (Join-Path $PSScriptRoot 'install-backend.ps1')
        $rc1 = $LASTEXITCODE
        if ($rc1 -and $rc1 -ne 0) { exit $rc1 }
        & (Join-Path $PSScriptRoot 'install-frontend.ps1')
        $rc2 = $LASTEXITCODE
        if ($rc2 -and $rc2 -ne 0) { exit $rc2 }
    }
    'start' {
        & (Join-Path $PSScriptRoot 'start-backend.ps1') -Port $Port
        $rcb = $LASTEXITCODE
        if ($rcb -and $rcb -ne 0) { exit $rcb }
        & (Join-Path $PSScriptRoot 'start-frontend.ps1') -Mode $Mode
    }
    'stop' {
        # 先回收隧道，后停服务，避免公网入口指向已停服务
        & (Join-Path $PSScriptRoot 'tunnel.ps1') -Action 'stop'
        $rcTunnel = $LASTEXITCODE
        & (Join-Path $PSScriptRoot 'stop-all.ps1')
        $rcServer = $LASTEXITCODE
        if ($rcTunnel -and $rcTunnel -ne 0) { exit $rcTunnel }
        if ($rcServer -and $rcServer -ne 0) { exit $rcServer }
    }
    'doctor' {
        & (Join-Path $PSScriptRoot 'doctor.ps1') -Json:$Json
    }
    'verify' {
        & (Join-Path $PSScriptRoot 'verify.ps1') -BackendPort $Port -IncludeTunnel:$IncludeTunnel
    }
    'clean' {
        & (Join-Path $PSScriptRoot 'clean-temp.ps1') -WhatIf:$WhatIf
    }
    'tunnel' {
        $tunnelScript = Join-Path $PSScriptRoot 'tunnel.ps1'
        if ([string]::IsNullOrWhiteSpace($TunnelAction)) {
            & $tunnelScript
            exit $LASTEXITCODE
        }
        $targs = @{ Action = $TunnelAction; TunnelPort = $TunnelPort; ExpireHours = $ExpireHours }
        if ($TunnelName) { $targs.TunnelName = $TunnelName }
        if ($TunnelId)   { $targs.TunnelId = $TunnelId }
        & $tunnelScript @targs
        exit $LASTEXITCODE
    }
}

exit 0