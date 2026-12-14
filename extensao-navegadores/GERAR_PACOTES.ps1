param([string]$OutputDirectory = (Join-Path $PSScriptRoot 'pacotes'))
$ErrorActionPreference='Stop'
$root=$PSScriptRoot
$manifest=Get-Content -LiteralPath (Join-Path $root 'manifest.json') -Raw | ConvertFrom-Json
if($manifest.manifest_version -ne 3 -or $manifest.version -notmatch '^\d+\.\d+\.\d+$'){throw 'Manifesto invalido'}
$popup=Get-Content -LiteralPath (Join-Path $root 'popup.html') -Raw
if(-not $popup.Contains('<small>'+$manifest.version+'</small>')){throw 'Versao do rodape diverge do manifesto'}
$names=@('manifest.json','popup.html','popup.css','popup.js','docx.js','core.js','content.js','background.js','pending.js','history.html','history.css','history.js','verify.html','verify.js','instalado.html','instalado.js','converter.html','converter.js','converter.css','icone.png','icone.ico','README.md','INSTALAR_NAVEGADOR.vbs','INSTALAR_NAVEGADOR.bat','instalar_navegador.ps1','INSTALAR_CHROME.bat','INSTALAR_OPERA.bat','INSTALAR_OPERA_GX.bat','INSTALAR_FIREFOX.bat','INSTALAR_EDGE.bat','INSTALAR_BRAVE.bat','INSTALAR_VIVALDI.bat')
foreach($name in $names){if(-not(Test-Path -LiteralPath (Join-Path $root $name) -PathType Leaf)){throw "Arquivo ausente: $name"}}
[void](New-Item -ItemType Directory -Path $OutputDirectory -Force)
$out=(Resolve-Path -LiteralPath $OutputDirectory).Path
$staging=Join-Path ([IO.Path]::GetTempPath()) ('bv-package-'+[guid]::NewGuid().ToString('N'))
[void](New-Item -ItemType Directory -Path $staging)
try{
 Add-Type -AssemblyName System.IO.Compression.FileSystem
 foreach($browser in @('chrome','opera','opera-gx','firefox','edge','brave','vivaldi')){
  $stage=Join-Path $staging $browser
  [void](New-Item -ItemType Directory -Path $stage)
  foreach($name in $names){Copy-Item -LiteralPath (Join-Path $root $name) -Destination (Join-Path $stage $name)}
  $m=Get-Content -LiteralPath (Join-Path $stage 'manifest.json') -Raw|ConvertFrom-Json
  if($browser -eq 'firefox'){$m.background.PSObject.Properties.Remove('service_worker')}
  else{$m.background.PSObject.Properties.Remove('scripts');$m.PSObject.Properties.Remove('browser_specific_settings')}
  $json=$m|ConvertTo-Json -Depth 20
  [IO.File]::WriteAllText((Join-Path $stage 'manifest.json'),$json,(New-Object System.Text.UTF8Encoding($false)))
  $zip=Join-Path $out ("BAIXAR-VIDEOS-"+$manifest.version+"-"+$browser+".zip")
  $tempZip=Join-Path $staging ($browser+'.zip')
  Compress-Archive -Path (Join-Path $stage '*') -DestinationPath $tempZip
  $archive=[IO.Compression.ZipFile]::OpenRead($tempZip)
  try{
   if($archive.Entries.Count -ne $names.Count){throw 'Quantidade inesperada de arquivos no ZIP'}
   foreach($name in $names){if(-not $archive.GetEntry($name)){throw "ZIP incompleto: $name"}}
   $reader=New-Object IO.StreamReader($archive.GetEntry('manifest.json').Open())
   try{$packed=$reader.ReadToEnd()|ConvertFrom-Json}finally{$reader.Dispose()}
   if($packed.version -ne $manifest.version){throw 'Versao divergente no ZIP'}
   if($browser -eq 'firefox'){if(-not $packed.background.scripts -or $packed.background.service_worker){throw 'Manifesto Firefox incorreto'}}
   else{if(-not $packed.background.service_worker -or $packed.background.scripts -or $packed.browser_specific_settings){throw 'Manifesto Chromium incorreto'}}
  }finally{$archive.Dispose()}
  Copy-Item -LiteralPath $tempZip -Destination $zip -Force
  $hash=(Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash.ToLowerInvariant()
  [IO.File]::WriteAllText($zip+'.sha256',($hash+'  '+[IO.Path]::GetFileName($zip)+[Environment]::NewLine),[Text.Encoding]::ASCII)
  Write-Host "$browser : $zip"
 }
}finally{Remove-Item -LiteralPath $staging -Recurse -Force}
