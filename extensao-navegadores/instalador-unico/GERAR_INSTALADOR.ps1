param([string]$OutputDirectory=(Join-Path $PSScriptRoot 'saida'),[string]$VisualDirectory)
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$names=@('manifest.json','popup.html','popup.css','popup.js','docx.js','core.js','content.js','background.js','pending.js','history.html','history.css','history.js','verify.html','verify.js','instalado.html','instalado.js','converter.html','converter.js','converter.css','icone.png','icone.ico')
$manifest=Get-Content -LiteralPath (Join-Path $root 'manifest.json') -Raw|ConvertFrom-Json
$stage=Join-Path ([IO.Path]::GetTempPath()) ('bv-one-'+[guid]::NewGuid().ToString('N'))
[void](New-Item -ItemType Directory -Path $stage)
[void](New-Item -ItemType Directory -Path $OutputDirectory -Force)
try {
 $payload=Join-Path $stage 'payload.zip'
 Compress-Archive -LiteralPath @($names|ForEach-Object {Join-Path $root $_}) -DestinationPath $payload
 $csc=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
 if(-not(Test-Path -LiteralPath $csc)){$csc=Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe'}
 if(-not(Test-Path -LiteralPath $csc)){throw 'Compilador .NET Framework nao localizado'}
 $exe=Join-Path $stage 'INSTALAR_BAIXAR_VIDEOS.exe'
 $source=Join-Path $PSScriptRoot 'Instalador.cs'
 $icon=Join-Path $root 'icone.ico'
 & $csc /nologo /target:winexe /optimize+ /platform:anycpu /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll /r:System.Web.Extensions.dll "/resource:$payload,BAIXAR_PAYLOAD" "/win32icon:$icon" "/out:$exe" $source
 if($LASTEXITCODE -ne 0){throw 'Compilacao do instalador falhou'}
 $report=Join-Path $stage 'self-test.json'
 $p=Start-Process -FilePath $exe -ArgumentList ('--self-test "'+$report+'"') -PassThru -Wait
 if($p.ExitCode -ne 0){throw (Get-Content -LiteralPath $report -Raw)}
 $r=Get-Content -LiteralPath $report -Raw|ConvertFrom-Json
 if($r.status -ne 'passed' -or $r.browsers -ne 7 -or $r.assertions -lt 73){throw 'Self-test invalido'}
 Write-Host (Get-Content -LiteralPath $report -Raw)
 if($VisualDirectory){
  [void](New-Item -ItemType Directory -Path $VisualDirectory -Force)
  $visual=(Resolve-Path -LiteralPath $VisualDirectory).Path
  $p=Start-Process -FilePath $exe -ArgumentList ('--ui-test "'+$visual+'"') -PassThru -Wait
  if($p.ExitCode -ne 0){throw ('Visual test failed: '+(Get-Content -LiteralPath (Join-Path $visual 'error.txt') -Raw -ErrorAction SilentlyContinue))}
  if(-not(Test-Path -LiteralPath (Join-Path $visual 'installer-ready.png'))){throw 'Visual evidence missing'}
 }
 $dest=Join-Path $OutputDirectory 'INSTALAR_BAIXAR_VIDEOS.exe'
 Copy-Item -LiteralPath $exe -Destination $dest -Force
 $hash=(Get-FileHash -LiteralPath $dest -Algorithm SHA256).Hash.ToLowerInvariant()
 Write-Host "Versao $($manifest.version) SHA256 $hash"
}finally{Remove-Item -LiteralPath $stage -Recurse -Force}
