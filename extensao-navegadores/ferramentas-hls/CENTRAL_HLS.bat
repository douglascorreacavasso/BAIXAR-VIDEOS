@echo off
setlocal
cd /d "%~dp0"
:MENU
cls
echo ========================================
echo        BAIXAR-VIDEOS - CENTRAL LOCAL
echo ========================================
echo.
echo 1. Processar playlist HLS autorizada
echo 2. Verificar arquivo TS local
echo 3. Converter arquivo TS local para MP4
echo 4. Verificar dependencias
echo 5. Abrir documentacao
echo 6. Fila de arquivos locais
echo 0. Sair
echo.
choice /C 1234560 /N /M "Escolha uma opcao: "
if errorlevel 7 exit /b 0
if errorlevel 6 goto QUEUE
if errorlevel 5 goto DOC
if errorlevel 4 goto CHECK
if errorlevel 3 goto CONVERT
if errorlevel 2 goto VERIFY
if errorlevel 1 goto HLS
goto MENU
:HLS
call "%~dp0ABRIR_HLS.bat"
goto MENU
:VERIFY
call "%~dp0VERIFICAR_TS.bat"
goto MENU
:CONVERT
call "%~dp0CONVERTER_MP4.bat"
goto MENU
:CHECK
powershell.exe -NoProfile -File "%~dp0VERIFICAR_AMBIENTE.ps1"
pause
goto MENU
:DOC
notepad.exe "%~dp0README.md"
goto MENU
:QUEUE
call "%~dp0FILA_LOCAL.bat"
goto MENU
