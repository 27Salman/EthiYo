@echo off
setlocal
cd /d "%~dp0"
set "runner=python"
py -3.13 --version >nul 2>&1
if not errorlevel 1 set "runner=py -3.13"
py -3.12 --version >nul 2>&1
if not errorlevel 1 set "runner=py -3.12"
%runner% mobile\dev.py %*
if errorlevel 1 (
  echo Check the setup instructions in mobile\README.md.
  pause
  exit /b 1
)
