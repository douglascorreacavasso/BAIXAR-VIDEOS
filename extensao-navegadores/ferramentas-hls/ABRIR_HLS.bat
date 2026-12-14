@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -File "%~dp0ABRIR_HLS.ps1"
set "RESULT=%ERRORLEVEL%"
echo.
echo Codigo de saida: %RESULT%
pause
exit /b %RESULT%
