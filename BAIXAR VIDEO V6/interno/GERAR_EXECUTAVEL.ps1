param([string]$OutputDirectory=(Split-Path -Parent $PSScriptRoot))
$ErrorActionPreference='Stop'
[void](New-Item -ItemType Directory -Path $OutputDirectory -Force)
$csc=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if(-not(Test-Path -LiteralPath $csc)){$csc=Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe'}
$exe=Join-Path $OutputDirectory 'BAIXAR_VIDEOS.exe'
$icon=Join-Path (Split-Path -Parent (Split-Path -Parent $PSScriptRoot)) 'extensao-navegadores\icone.ico'
& $csc /nologo /target:winexe /optimize+ /platform:anycpu /r:System.Windows.Forms.dll /r:System.Drawing.dll "/win32icon:$icon" "/out:$exe" (Join-Path $PSScriptRoot 'Launcher.cs')
if($LASTEXITCODE -ne 0){throw 'Compilacao Desktop falhou'}
$p=Start-Process -FilePath $exe -ArgumentList '--self-test' -PassThru -Wait
if($p.ExitCode -ne 0){throw 'Self-test Desktop falhou'}
Get-FileHash -LiteralPath $exe -Algorithm SHA256
