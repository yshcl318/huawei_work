@echo off
chcp 65001 >nul
title 任务看板 - Vite 服务器
cd /d "%~dp0"

set "PATH=%~dp0.tools\nodejs;%PATH%"

if not exist "node_modules" (
  echo 正在安装依赖，首次可能需要 1-2 分钟...
  call npm install --no-audit --no-fund
)

echo ==========================================
echo   任务管理看板 - Vite 开发服务器运行中...
echo   访问地址: http://localhost:8085
echo   关闭此窗口即停止服务器
echo ==========================================
echo.

start "" http://localhost:8085
npx vite --host 0.0.0.0 --port 8085
pause