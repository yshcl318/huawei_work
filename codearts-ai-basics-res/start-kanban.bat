@echo off
chcp 65001 >nul
title 任务看板 - 本地服务器
cd /d "%~dp0web"

echo ==========================================
echo   任务管理看板 - 本地服务器运行中...
echo   访问地址: http://localhost:8085
echo   关闭此窗口即停止服务器
echo ==========================================
echo.

start "" http://localhost:8085
python -m http.server 8085

echo.
echo 服务器已停止。若端口 8085 被占用，请改用 9999：
echo   python -m http.server 9999
pause