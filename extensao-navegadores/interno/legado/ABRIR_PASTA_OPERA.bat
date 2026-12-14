@echo off
setlocal
set "BV_DIR=%~dp0..\..\OPERA_CARREGAR_0.2.8"
if not exist "%BV_DIR%\manifest.json" (
  echo Pasta incompleta. Atualize o repositorio.
  pause
  exit /b 1
)
powershell.exe -NoProfile -Command "Set-Clipboard -Value $env:BV_DIR" 
if errorlevel 1 echo Copie o caminho pela barra do Explorador.
start "" explorer.exe "%BV_DIR%"
echo No Opera, Ctrl+Shift+E, Modo desenvolvedor, Carregar extensao descompactada.
echo Nao use Empacotar extensao.
echo Selecione esta pasta inteira:
echo "%BV_DIR%"
pause
