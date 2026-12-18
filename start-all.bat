@echo off
rem 一键启动演示环境：MySQL（未运行时）+ 后端 API + 前端开发服务器
chcp 65001 >nul
cd /d %~dp0

rem ---------- 1. MySQL ----------
netstat -ano | findstr ":3306" | findstr "LISTENING" >nul 2>&1
if errorlevel 1 (
  echo [mysql] 启动 MySQL（tools\mysql，仅监听本机）...
  start "smart-port-mysql" cmd /c "tools\mysql\start-mysql.bat"
  timeout /t 5 /nobreak >nul
) else (
  echo [mysql] 3306 已在运行，跳过
)

rem ---------- 2. 后端 ----------
if not exist "backend\node_modules" (
  echo [backend] 缺少依赖，请先在 backend 目录执行 npm install
  pause
  exit /b 1
)
rem 8788 被旧进程占用时先结束它（否则新实例绑定失败一闪而过，表现成"重启没反应"）
netstat -ano | findstr ":8788" | findstr "LISTENING" >nul 2>&1
if not errorlevel 1 (
  echo [backend] 8788 被旧进程占用，结束旧进程...
  for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":8788" ^| findstr "LISTENING"') do taskkill /PID %%p /F >nul 2>&1
  timeout /t 2 /nobreak >nul
)
start "smart-port-backend" cmd /c "cd /d %~dp0backend && node src\server.js"

rem ---------- 3. 前端 ----------
if not exist "frontend\node_modules" (
  echo [frontend] 缺少依赖，请先在 frontend 目录执行 pnpm install
  pause
  exit /b 1
)
start "smart-port-frontend" cmd /c "cd /d %~dp0frontend && npm run dev"

echo.
echo ============================================
echo   MySQL    : 127.0.0.1:3306（已有实例则跳过）
echo   后端 API : http://localhost:8788
echo   前端页面 : http://localhost:3008
echo   关闭对应窗口即停止对应服务
echo ============================================
echo 两个服务窗口已弹出，浏览器打开 http://localhost:3008 即可演示。
pause
