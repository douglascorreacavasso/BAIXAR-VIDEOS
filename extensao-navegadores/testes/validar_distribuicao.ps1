param([string]$PackageDirectory)
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$repo=Split-Path -Parent $root
$files=@((Join-Path $root 'interno\legado\instalar_navegador.ps1'),(Join-Path $root 'interno\GERAR_PACOTES.ps1'),(Join-Path $repo 'BAIXAR VIDEO V6\interno\instalar_windows.ps1'))
foreach($file in $files){
 $tokens=$null;$errors=$null
 [void][System.Management.Automation.Language.Parser]::ParseFile($file,[ref]$tokens,[ref]$errors)
 if($errors.Count){throw ("Erro PowerShell em "+$file+": "+(($errors|ForEach-Object {$_.Message}) -join '; '))}
 Write-Host "Sintaxe PowerShell OK: $file"
}
if(@(Get-ChildItem -LiteralPath $root -File | Where-Object {$_.Extension -in @('.bat','.vbs','.ps1')}).Count){throw 'Script solto na raiz da extensao'}
if(@(Get-ChildItem -LiteralPath (Join-Path $repo 'BAIXAR VIDEO V6') -File | Where-Object {$_.Extension -in @('.bat','.vbs','.ps1')}).Count){throw 'Script solto na raiz Desktop'}
if(-not $PackageDirectory){exit 0}
$manifest=Get-Content -LiteralPath (Join-Path $root 'manifest.json') -Raw|ConvertFrom-Json
Add-Type -AssemblyName System.IO.Compression.FileSystem
foreach($browser in @('chrome','opera','opera-gx','firefox','edge','brave','vivaldi')){
 $zip=Join-Path $PackageDirectory ("BAIXAR-VIDEOS-"+$manifest.version+"-"+$browser+".zip")
 $expected=((Get-Content -LiteralPath ($zip+'.sha256') -Raw).Trim() -split '\s+')[0]
 if((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ine $expected){throw "Hash incorreto: $zip"}
 $a=[IO.Compression.ZipFile]::OpenRead($zip)
 try{
  foreach($name in @('manifest.json','popup.html','docx.js','background.js','instalado.html','instalado.js','converter.html','converter.js','converter.css','icone.png','icone.ico')){if(-not $a.GetEntry($name)){throw "Ausente: $name em $browser"}}
  $r=New-Object IO.StreamReader($a.GetEntry('manifest.json').Open())
  try{$m=$r.ReadToEnd()|ConvertFrom-Json}finally{$r.Dispose()}
  if($m.version -ne $manifest.version){throw 'Versao incorreta'}
  if($browser -eq 'firefox'){if(-not $m.background.scripts -or $m.background.service_worker){throw 'Background incorreto no Firefox'}}
  else{if(-not $m.background.service_worker -or $m.background.scripts -or $m.browser_specific_settings){throw "Background incorreto: $browser"}}
  Write-Host "ZIP e SHA256 OK: $browser"
 }finally{$a.Dispose()}
}
