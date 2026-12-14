param([ValidateSet('Chrome','Opera','Opera GX','Firefox','Edge','Brave','Vivaldi')][string]$Browser)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()
$root = $PSScriptRoot
$form = New-Object System.Windows.Forms.Form
$form.Text = 'BAIXAR VIDEOS | Instalador 0.3.3'
$form.Size = New-Object System.Drawing.Size(660,710)
$form.StartPosition = 'CenterScreen'
$form.BackColor = [System.Drawing.ColorTranslator]::FromHtml('#101827')
$form.ForeColor = [System.Drawing.ColorTranslator]::FromHtml('#E7FAFF')
$form.Font = New-Object System.Drawing.Font('Segoe UI',10)
$form.FormBorderStyle = 'FixedDialog'
$form.MaximizeBox = $false
$title = New-Object System.Windows.Forms.Label
$title.Location = New-Object System.Drawing.Point(20,15)
$title.Size = New-Object System.Drawing.Size(565,42)
$title.Font = New-Object System.Drawing.Font('Segoe UI',18,[System.Drawing.FontStyle]::Bold)
$title.ForeColor = [System.Drawing.ColorTranslator]::FromHtml('#42EAD3')
$form.Controls.Add($title)
$desc = New-Object System.Windows.Forms.Label
$desc.Location = New-Object System.Drawing.Point(20,65)
$desc.Size = New-Object System.Drawing.Size(565,100)
$form.Controls.Add($desc)
$progress = New-Object System.Windows.Forms.ProgressBar
$progress.Location = New-Object System.Drawing.Point(20,490)
$progress.Size = New-Object System.Drawing.Size(565,25)
$form.Controls.Add($progress)
$status = New-Object System.Windows.Forms.Label
$status.Location = New-Object System.Drawing.Point(20,525)
$status.Size = New-Object System.Drawing.Size(565,65)
$form.Controls.Add($status)
$go = New-Object System.Windows.Forms.Button
$go.Location = New-Object System.Drawing.Point(20,600)
$go.Size = New-Object System.Drawing.Size(235,36)
$go.BackColor = [System.Drawing.ColorTranslator]::FromHtml('#15555C')
$form.Controls.Add($go)
$quit = New-Object System.Windows.Forms.Button
$quit.Text = 'Fechar'
$quit.Location = New-Object System.Drawing.Point(475,600)
$quit.Size = New-Object System.Drawing.Size(130,36)
$quit.BackColor = [System.Drawing.ColorTranslator]::FromHtml('#26384A')
$quit.Add_Click({$form.Close()})
$form.Controls.Add($quit)
$script:busy = $false
$script:result = 0
$form.Add_FormClosing({param($sender,$e) if($script:busy){$e.Cancel=$true}})
function Step([int]$pct,[string]$message) {
  $progress.Style='Continuous'; $progress.Value=$pct
  $status.Text="$pct% - $message"
  [System.Windows.Forms.Application]::DoEvents()
}
function Fail([string]$message) {
  $script:result=1; $progress.Style='Continuous'; $status.Text=$message
  [void][System.Windows.Forms.MessageBox]::Show($form,$message,'Falha na instalacao','OK','Error')
}

$title.Text='Instalar extensao | Navegador'
$desc.Text='1. Preparar arquivos. 2. Abrir gerenciador de extensoes. 3. Carregar manualmente. O proprio BAIXAR VIDEOS mostrara uma pagina de confirmacao quando o navegador o carregar.'
$go.Text='Preparar e abrir extensoes'
$box=New-Object System.Windows.Forms.ComboBox
$box.Location=New-Object System.Drawing.Point(20,172);$box.Size=New-Object System.Drawing.Size(350,32)
$box.DropDownStyle='DropDownList';[void]$box.Items.AddRange(@('Chrome','Opera','Opera GX','Firefox','Edge','Brave','Vivaldi'));$box.SelectedIndex=-1;$form.Controls.Add($box)
$hint=New-Object System.Windows.Forms.Label
$hint.Location=New-Object System.Drawing.Point(20,211);$hint.Size=New-Object System.Drawing.Size(565,55)
$hint.Text='Escolha o navegador. O assistente procura os processos abertos e mostra o executavel. A confirmacao final ocorre no navegador.'
$form.Controls.Add($hint)
$log=Join-Path $env:LOCALAPPDATA 'BAIXAR-VIDEOS-navegador.log'
$ico=Join-Path $root 'icone.ico'
if(Test-Path $ico){$form.Icon=New-Object System.Drawing.Icon($ico)}
$script:manualPath=$null
$script:preparedPath=$null

function PrepareBrowserFolder([string]$name) {
 $engine=if($name -eq 'Firefox'){'firefox'}else{'chromium'}
 $names=@('popup.html','popup.css','popup.js','core.js','content.js','background.js','pending.js','history.html','history.css','history.js','verify.html','verify.js','instalado.html','instalado.js','converter.html','converter.js','converter.css','icone.png','icone.ico')
 $m=Get-Content -LiteralPath (Join-Path $root 'manifest.json') -Raw | ConvertFrom-Json
 if($m.manifest_version -ne 3 -or $m.version -notmatch '^\d+\.\d+\.\d+$'){throw 'Manifesto invalido.'}
 if($engine -eq 'firefox'){
  if(-not $m.background.scripts){throw 'Use o pacote Firefox ou a pasta original.'}
  $m.background.PSObject.Properties.Remove('service_worker')
 }else{
  if(-not $m.background.service_worker){throw 'Use o pacote Chromium ou a pasta original.'}
  $m.background.PSObject.Properties.Remove('scripts')
  $m.PSObject.Properties.Remove('browser_specific_settings')
 }
 $parent=Join-Path $env:LOCALAPPDATA ('BAIXAR-VIDEOS\extensoes\'+$engine)
 [void](New-Item -ItemType Directory -Path $parent -Force)
 $dest=Join-Path $parent $m.version
 $tmp=Join-Path $parent ('.preparando-'+[guid]::NewGuid().ToString('N'))
 [void](New-Item -ItemType Directory -Path $tmp)
 try{
  foreach($n in $names){
   $src=Join-Path $root $n
   if(-not(Test-Path -LiteralPath $src -PathType Leaf)){throw "Arquivo ausente: $n"}
   Copy-Item -LiteralPath $src -Destination (Join-Path $tmp $n)
  }
  [IO.File]::WriteAllText((Join-Path $tmp 'manifest.json'),($m|ConvertTo-Json -Depth 20),(New-Object System.Text.UTF8Encoding($false)))
  if(Test-Path -LiteralPath $dest){
   $same=$true
   foreach($n in ($names+@('manifest.json'))){
    $old=Join-Path $dest $n;$new=Join-Path $tmp $n
    if(-not(Test-Path -LiteralPath $old -PathType Leaf)){$same=$false;break}
    if((Get-FileHash -LiteralPath $old).Hash -ne (Get-FileHash -LiteralPath $new).Hash){$same=$false;break}
   }
   if($same){return $dest}
   $dest=Join-Path $parent ($m.version+'-'+[guid]::NewGuid().ToString('N').Substring(0,8))
  }
  Move-Item -LiteralPath $tmp -Destination $dest -ErrorAction Stop
  return $dest
 }finally{if(Test-Path -LiteralPath $tmp){Remove-Item -LiteralPath $tmp -Recurse -Force}}
}
function SelectedExtensionTarget {
 if(-not $script:preparedPath){throw 'Prepare a extensao primeiro.'}
 if($box.SelectedItem -eq 'Firefox'){return (Join-Path $script:preparedPath 'manifest.json')}
 return $script:preparedPath
}

$pathLabel=New-Object System.Windows.Forms.TextBox
$pathLabel.Location=New-Object System.Drawing.Point(20,270)
$pathLabel.Size=New-Object System.Drawing.Size(600,48)
$pathLabel.Multiline=$true;$pathLabel.ReadOnly=$true
$form.Controls.Add($pathLabel)
$detect=New-Object System.Windows.Forms.Button
$detect.Text='Detectar novamente'
$detect.Location=New-Object System.Drawing.Point(20,325)
$detect.Size=New-Object System.Drawing.Size(175,34)
$form.Controls.Add($detect)
$browse=New-Object System.Windows.Forms.Button
$browse.Text='Localizar .exe'
$browse.Location=New-Object System.Drawing.Point(205,325)
$browse.Size=New-Object System.Drawing.Size(145,34)
$form.Controls.Add($browse)
$folderButton=New-Object System.Windows.Forms.Button
$folderButton.Text='Abrir pasta da extensao'
$folderButton.Location=New-Object System.Drawing.Point(360,325)
$folderButton.Size=New-Object System.Drawing.Size(245,34)
$folderButton.Add_Click({$folder=if($script:preparedPath){$script:preparedPath}else{$root};Start-Process explorer.exe -ArgumentList ('"'+$folder+'"')})
$form.Controls.Add($folderButton)
$copyButton=New-Object System.Windows.Forms.Button
$copyButton.Text='Copiar caminho da extensao'
$copyButton.Location=New-Object System.Drawing.Point(20,368)
$copyButton.Size=New-Object System.Drawing.Size(235,34)
$urlButton=New-Object System.Windows.Forms.Button
$urlButton.Text='Copiar endereco do gerenciador'
$urlButton.Location=New-Object System.Drawing.Point(265,368)
$urlButton.Size=New-Object System.Drawing.Size(340,34)
$urlButton.Add_Click({try{if($box.SelectedItem){[System.Windows.Forms.Clipboard]::SetText((BrowserPage ([string]$box.SelectedItem)));$status.Text='Endereco copiado. Cole na barra do navegador. Depois copie o caminho da extensao.'}}catch{Fail $_.Exception.Message}})
$form.Controls.Add($urlButton)
$copyButton.Add_Click({try{$target=SelectedExtensionTarget;[System.Windows.Forms.Clipboard]::SetText($target);$status.Text='Caminho copiado. Cole no seletor do navegador.'}catch{Fail $_.Exception.Message}})
$form.Controls.Add($copyButton)
$preparedLabel=New-Object System.Windows.Forms.TextBox
$preparedLabel.Location=New-Object System.Drawing.Point(20,415)
$preparedLabel.Size=New-Object System.Drawing.Size(600,65)
$preparedLabel.Multiline=$true;$preparedLabel.ReadOnly=$true
$preparedLabel.Text='Pasta preparada: aguardando.'
$form.Controls.Add($preparedLabel)
foreach($button in @($detect,$browse,$folderButton,$copyButton,$urlButton)){$button.BackColor=[System.Drawing.ColorTranslator]::FromHtml('#26384A')}
function Log([string]$line){try{Add-Content -LiteralPath $log -Value ("$(Get-Date -Format o) "+$line) -ErrorAction Stop}catch{}}
function BrowserPage([string]$name){
 return @{'Chrome'='chrome://extensions/';'Opera'='opera:extensions';'Opera GX'='opera:extensions';'Firefox'='about:debugging#/runtime/this-firefox';'Edge'='edge://extensions/';'Brave'='brave://extensions/';'Vivaldi'='vivaldi://extensions/'}[$name]
}
function BrowserFromPath([string]$path){
 if(-not $path){return $null}
 $leaf=[IO.Path]::GetFileName($path)
 if($leaf -ieq 'chrome.exe'){return 'Chrome'}
 if($leaf -ieq 'firefox.exe'){return 'Firefox'}
 if($leaf -ieq 'msedge.exe'){return 'Edge'}
 if($leaf -ieq 'brave.exe'){return 'Brave'}
 if($leaf -ieq 'vivaldi.exe'){return 'Vivaldi'}
 if($leaf -iin @('opera.exe','launcher.exe')){
  if($path -match '(?i)opera[ _-]*gx'){return 'Opera GX'}
  if($leaf -ieq 'opera.exe' -or $path -match '(?i)opera'){return 'Opera'}
 }
 return $null
}
function PreferLauncher([string]$path){
 if([IO.Path]::GetFileName($path) -ieq 'opera.exe'){
  $parent=Split-Path -Parent $path
  $dirs=if((Split-Path -Leaf $parent) -match '^\d+(\.\d+)+$'){@((Split-Path -Parent $parent),$parent)}else{@($parent)}
  foreach($dir in $dirs){
   if($dir){foreach($file in @('launcher.exe','opera.exe')){$candidate=Join-Path $dir $file;if((BrowserFromPath $candidate) -eq (BrowserFromPath $path) -and (Test-Path -LiteralPath $candidate -PathType Leaf)){return $candidate}}}
  }
 }
 return $path
}
function RunningBrowsers {
 $found=@()
 foreach($proc in @(Get-Process -Name chrome,opera,firefox,msedge,brave,vivaldi -ErrorAction SilentlyContinue)){
  try{$p=$proc.Path}catch{$p=$null}
  if(-not $p){continue}
  $name=BrowserFromPath $p
  if($name -and (Test-Path -LiteralPath $p -PathType Leaf)){$found += [pscustomobject]@{Name=$name;Path=(PreferLauncher $p)}}
 }
 try{
 foreach($proc in @(Get-CimInstance Win32_Process -Filter "Name='chrome.exe' OR Name='opera.exe' OR Name='firefox.exe' OR Name='msedge.exe' OR Name='brave.exe' OR Name='vivaldi.exe'" -ErrorAction SilentlyContinue)){
  $p=$proc.ExecutablePath;$name=BrowserFromPath $p
  if($name -and $p -and (Test-Path -LiteralPath $p -PathType Leaf)){$found += [pscustomobject]@{Name=$name;Path=(PreferLauncher $p)}}
 }
 }catch{Log 'CIM indisponivel; usando outras formas de deteccao.'}
 return @($found | Sort-Object Name,Path -Unique)
}
function FindBrowser([string]$name){
 if($script:manualPath -and (Test-Path -LiteralPath $script:manualPath -PathType Leaf)){return $script:manualPath}
 $running=@(RunningBrowsers | Where-Object {$_.Name -eq $name})
 if($running.Count){Log "Processo aberto: $name $($running[0].Path)";return $running[0].Path}
 $exe=@{'Chrome'='chrome.exe';'Opera'='opera.exe';'Opera GX'='opera.exe';'Firefox'='firefox.exe';'Edge'='msedge.exe';'Brave'='brave.exe';'Vivaldi'='vivaldi.exe'}[$name]
 $cmd=Get-Command $exe -ErrorAction SilentlyContinue
 if($cmd -and (BrowserFromPath $cmd.Source) -eq $name){return (PreferLauncher $cmd.Source)}
 $keys=@($exe)
 if($name -like 'Opera*'){$keys+= 'launcher.exe'}
 foreach($key in $keys){
  foreach($reg in @("HKCU:\Software\Microsoft\Windows\CurrentVersion\App Paths\$key","HKLM:\Software\Microsoft\Windows\CurrentVersion\App Paths\$key","HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\App Paths\$key")){
   if(Test-Path $reg){$v=(Get-Item $reg).GetValue('');if($v){$v=$v.Trim('"');if((BrowserFromPath $v) -eq $name -and (Test-Path -LiteralPath $v -PathType Leaf)){return (PreferLauncher $v)}}}
  }
 }
 $roots=@($env:ProgramFiles,[Environment]::GetEnvironmentVariable('ProgramFiles(x86)'),$env:LOCALAPPDATA)
 $rel=@{'Chrome'=@('Google\Chrome\Application\chrome.exe');'Opera'=@('Programs\Opera\launcher.exe','Opera\launcher.exe','Programs\Opera\opera.exe','Opera\opera.exe');'Opera GX'=@('Programs\Opera GX\launcher.exe','Opera GX\launcher.exe','Programs\Opera GX\opera.exe','Opera GX\opera.exe');'Firefox'=@('Mozilla Firefox\firefox.exe');'Edge'=@('Microsoft\Edge\Application\msedge.exe');'Brave'=@('BraveSoftware\Brave-Browser\Application\brave.exe');'Vivaldi'=@('Vivaldi\Application\vivaldi.exe')}[$name]
 foreach($p in $roots){if(-not $p){continue};foreach($r in $rel){$v=Join-Path $p $r;if(Test-Path -LiteralPath $v -PathType Leaf){return $v}}}
 return $null
}
function ShowDetection {
 $name=[string]$box.SelectedItem
 if(-not $name){$pathLabel.Text='Escolha um navegador.';$go.Enabled=$false;return}
 $exe=FindBrowser $name
 if($exe){$pathLabel.Text=$exe;$go.Enabled=$true;Log "Executavel selecionado: $name $exe"}
 else{$pathLabel.Text='Nao localizado. Use Localizar .exe ou abra a pagina de extensoes manualmente.';$go.Enabled=$true;Log "Nao localizado: $name"}
}
$box.Add_SelectedIndexChanged({$script:manualPath=$null;$script:preparedPath=$null;$preparedLabel.Text='Pasta preparada: aguardando.';$progress.Value=0;ShowDetection})
$detect.Add_Click({$script:manualPath=$null;ShowDetection})
$browse.Add_Click({
 if(-not $box.SelectedItem){return}
 $dialog=New-Object System.Windows.Forms.OpenFileDialog
 $dialog.Filter='Executaveis (*.exe)|*.exe'
 $dialog.Title='Selecione o executavel do navegador escolhido'
 $dialog.CheckFileExists=$true
 try{if($dialog.ShowDialog($form) -eq 'OK'){
  $leaf=[IO.Path]::GetFileName($dialog.FileName)
  $allowed=@{'Chrome'=@('chrome.exe');'Opera'=@('opera.exe','launcher.exe');'Opera GX'=@('opera.exe','launcher.exe');'Firefox'=@('firefox.exe');'Edge'=@('msedge.exe');'Brave'=@('brave.exe');'Vivaldi'=@('vivaldi.exe')}[[string]$box.SelectedItem]
  if($allowed -inotcontains $leaf){[void][System.Windows.Forms.MessageBox]::Show($form,'Nome de executavel incompativel.','BAIXAR VIDEOS');return}
  $script:manualPath=$dialog.FileName;ShowDetection
 }}finally{$dialog.Dispose()}
})
$form.Add_Shown({
 if($Browser){$box.SelectedItem=$Browser;return}
 $open=@(RunningBrowsers | Select-Object -ExpandProperty Name -Unique)
 if($open.Count -eq 1){$box.SelectedItem=$open[0];$status.Text='Navegador aberto detectado automaticamente.'}
 elseif($open.Count -gt 1){$status.Text='Navegadores abertos: '+($open -join ', ')+'. Escolha o desejado.';$go.Enabled=$false}
 else{$status.Text='Escolha o navegador instalado.';$go.Enabled=$false}
})
$go.Add_Click({
  $script:busy=$true;$script:result=0;$go.Enabled=$false;$quit.Enabled=$false;$box.Enabled=$false;$detect.Enabled=$false;$browse.Enabled=$false;$copyButton.Enabled=$false;$folderButton.Enabled=$false;$urlButton.Enabled=$false
  try{
    Step 15 'Verificando o pacote local'
    $manifest=Get-Content -LiteralPath (Join-Path $root 'manifest.json') -Raw|ConvertFrom-Json
    foreach($f in @('manifest.json','popup.html','popup.css','popup.js','core.js','content.js','background.js','pending.js','history.html','history.css','history.js','verify.html','verify.js','icone.png')){if(-not(Test-Path -LiteralPath (Join-Path $root $f))){throw "Arquivo ausente: $f"}}
    Step 45 ('Pacote '+$manifest.version+' conferido')
    $name=[string]$box.SelectedItem
    if($name -eq 'Firefox' -and -not $manifest.background.scripts){throw 'Este pacote foi preparado para Chrome/Opera. Use a pasta original ou o pacote Firefox.'}
    if($name -ne 'Firefox' -and -not $manifest.background.service_worker){throw 'Este pacote foi preparado para Firefox. Use a pasta original ou o pacote Chrome/Opera.'}
    $exe=FindBrowser $name
    $url=BrowserPage $name
    Step 60 'Preparando pasta local compativel'
    $script:preparedPath=PrepareBrowserFolder $name
    $target=SelectedExtensionTarget
    $preparedLabel.Text=('Gerenciador: '+$url+[Environment]::NewLine+'Carregar: '+$target)
    [System.Windows.Forms.Clipboard]::SetText($target)
    Log "Pasta preparada: $script:preparedPath"
    Step 75 'Caminho local copiado para a area de transferencia'
    if($exe){
      try{Log "Abrindo $name pelo executavel: $exe";Start-Process -FilePath $exe -ArgumentList $url -ErrorAction Stop}catch{Log ('Abertura falhou: '+$_.Exception.Message)}
    }else{Log 'Navegador nao localizado; pasta preparada para carregamento manual.'}
    $steps=if($name -eq 'Firefox'){"Clique em Carregar extensao temporaria e cole o caminho do manifest.json. O Firefox remove esta instalacao ao reiniciar."}else{"Ative Modo desenvolvedor, clique em Carregar sem compactacao e cole o caminho da pasta. Confirme as permissoes no navegador."}
    $hint.Text=$steps
    $fallback=if($name -like 'Opera*'){'No Opera, pressione Ctrl+Shift+E se abrir Discagem Rapida.'}else{"Se abrir a pagina inicial, digite $url na barra de enderecos."}
    Step 90 $fallback
    $status.Text=$fallback+' Depois de carregar, procure a pagina de confirmacao BAIXAR VIDEOS. Preparacao feita; instalacao pendente.'
    Log "$name $($manifest.version) preparacao concluida; instalacao manual pendente"
  }catch{try{Add-Content -LiteralPath $log -Value $_.Exception.Message}catch{};Fail $_.Exception.Message}
  finally{$script:busy=$false;$go.Enabled=$true;$quit.Enabled=$true;$box.Enabled=$true;$detect.Enabled=$true;$browse.Enabled=$true;$copyButton.Enabled=$true;$folderButton.Enabled=$true;$urlButton.Enabled=$true}
})
[void]$form.ShowDialog()
exit $script:result
