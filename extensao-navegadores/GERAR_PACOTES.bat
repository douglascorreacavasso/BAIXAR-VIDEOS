@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0GERAR_PACOTES.ps1"
if errorlevel 1 echo Falha ao gerar pacotes.
pause
