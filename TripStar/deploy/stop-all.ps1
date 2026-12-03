# TripStar 停止本项目进程
# 用法：stop-all.ps1 [-Force]
# 说明：先停隧道托管，再停 frontend/backend；优先依据 PID 文件终止（含进程树）；不误杀非本项目进程。

param(
    [switch]$Force
)

$ErrorActionPreference = 'Continue'
. (Join-Path $PSScriptRoot '_common.ps1')

$log = Start-DeployLog 'stop-all'
Write-DeployLog "停止本项目进程（日志：$log）"

$stopped = @()

function Stop-Tree([int]$ProcessId) {
    try {
        $p = Get-Process -Id $ProcessId -ErrorAction Stop
        & taskkill /PID $ProcessId /T /F *> $null
        return $true
    } catch {
        return $false
    }
}

# ---------- 隧道优先段 ----------
$tunnelPid = Read-PidValue 'tunnel'
if ($tunnelPid) {
    $exists = $false
    try { $null = Get-Process -Id $tunnelPid -ErrorAction Stop; $exists = $true } catch { $exists = $false }
    if ($exists) {
        if (Stop-Tree $tunnelPid) {
            Write-DeployLog ("已停止隧道托管进程树（PID={0}）。" -f $tunnelPid)
            $stopped += 'tunnel'
        } else {
            Write-DeployLog ("停止隧道托管失败（PID={0}）；请手工执行：deploy.ps1 tunnel -TunnelAction stop" -f $tunnelPid) 'WARN'
        }
    } else {
        Write-DeployLog ("隧道 PID 文件已陈旧（PID={0} 不存在），清理 PID 文件。" -f $tunnelPid) 'WARN'
    }
    Remove-PidFile 'tunnel'
} else {
    Write-DeployLog '未找到隧道托管 PID（可能未启动隧道）。'
}

# ---------- 前端 / 后端 ----------
foreach ($name in @('frontend', 'backend')) {
    $pidValue = Read-PidValue $name
    if ($pidValue) {
        $exists = $false
        try { $null = Get-Process -Id $pidValue -ErrorAction Stop; $exists = $true } catch { $exists = $false }
        if ($exists) {
            if (Stop-Tree $pidValue) {
                Write-DeployLog ("已停止 {0} 进程树（PID={1}）。" -f $name, $pidValue)
                $stopped += $name
            } else {
                Write-DeployLog ("停止 {0} 进程失败（PID={1}）。" -f $name, $pidValue) 'WARN'
            }
        } else {
            Write-DeployLog ("{0} 的 PID 文件已陈旧（PID={1} 不存在），清理 PID 文件。" -f $name, $pidValue) 'WARN'
        }
        Remove-PidFile $name
    } else {
        Write-DeployLog ("未找到 {0} 的 PID 文件。" -f $name) 'WARN'
    }
}

# 端口兜底探测（对可能残留的本项目进程；默认仅提示，-Force 才终止）
foreach ($port in @(8000, 5173, 4173)) {
    try {
        $conns = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
        foreach ($c in $conns) {
            $proc = Get-Process -Id $c.OwningProcess -ErrorAction SilentlyContinue
            if ($proc -and ($proc.ProcessName -match 'python|node')) {
                Write-DeployLog ("端口 {0} 的监听进程 {1}(PID={2}) 疑似本项目进程，按 -Force 决定是否终止。" -f $port, $proc.ProcessName, $proc.Id) 'WARN'
                if ($Force) {
                    Stop-Tree $proc.Id | Out-Null
                    Write-DeployLog ("已终止 PID={0}" -f $proc.Id)
                }
            } else {
                Write-DeployLog ("端口 {0} 被 {1} 占用，判定为非本项目进程，未终止。" -f $port, ($(if ($proc) { $proc.ProcessName } else { 'unknown' }))) 'WARN'
            }
        }
    } catch { }
}

Write-DeployLog ("停止完成；已停止服务：{0}" -f ($(if ($stopped.Count -gt 0) { $stopped -join ', ' } else { '无（未发现本项目运行中进程）' })))
exit 0