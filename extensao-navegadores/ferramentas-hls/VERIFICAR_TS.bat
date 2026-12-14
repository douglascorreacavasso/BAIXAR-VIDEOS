@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -File "%~dp0VERIFICAR_TS.ps1"
set "RESULT=%ERRORLEVEL%"
echo Codigo de saida: %RESULT%
pause
exit /b %RESULT%
