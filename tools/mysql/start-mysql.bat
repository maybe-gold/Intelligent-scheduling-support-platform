@echo off
rem 启动演示环境 MySQL（本机 3306，仅监听 127.0.0.1）
cd /d %~dp0
set MYSQLD=%~dp0mysql-8.0.28-winx64\bin\mysqld.exe

if not exist data\mysql (
  echo [init] 首次运行，正在初始化数据目录...
  "%MYSQLD%" --defaults-file=my.ini --initialize-insecure --console
)

echo [run] 启动 mysqld（关闭本窗口即停止 MySQL）...
"%MYSQLD%" --defaults-file=my.ini --console
