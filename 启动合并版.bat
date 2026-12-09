@echo off
setlocal
cd /d "%~dp0desktop"
if not exist ".venv\Scripts\python.exe" (
  echo Please run desktop\setup-desktop.bat first.
  pause
  exit /b 1
)
if not exist "web\index.html" (
  ".venv\Scripts\python.exe" prepare_web.py
  if errorlevel 1 goto failed
)
".venv\Scripts\python.exe" main.py
if errorlevel 1 goto failed
exit /b 0
:failed
echo Startup failed. See desktop\data\desktop.log for details.
pause
exit /b 1
