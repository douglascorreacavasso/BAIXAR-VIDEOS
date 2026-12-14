@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -STA -File "%~dp0CENTRAL_VISUAL.ps1"
if errorlevel 1 pause
