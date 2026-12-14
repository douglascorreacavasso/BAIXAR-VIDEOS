@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -File "%~dp0CONVERTER_MP4.ps1"
set "RESULT=%ERRORLEVEL%"
echo Codigo de saida: %RESULT%
pause
exit /b %RESULT%
