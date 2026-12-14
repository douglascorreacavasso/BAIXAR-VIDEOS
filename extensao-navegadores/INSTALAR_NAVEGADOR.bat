@echo off
cd /d "%~dp0"
if not exist "%~dp0INSTALAR_NAVEGADOR.vbs" (
  echo Arquivo de instalacao ausente.
  pause
  exit /b 1
)
wscript.exe "%~dp0INSTALAR_NAVEGADOR.vbs"
