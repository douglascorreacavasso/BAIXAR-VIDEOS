$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()
$root = $PSScriptRoot
$form = New-Object System.Windows.Forms.Form
$form.Text = 'BAIXAR VIDEOS | Instalador'
$form.Size = New-Object System.Drawing.Size(620,480)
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
$progress.Location = New-Object System.Drawing.Point(20,275)
$progress.Size = New-Object System.Drawing.Size(565,25)
$form.Controls.Add($progress)
$status = New-Object System.Windows.Forms.Label
$status.Location = New-Object System.Drawing.Point(20,310)
$status.Size = New-Object System.Drawing.Size(565,65)
$form.Controls.Add($status)
$go = New-Object System.Windows.Forms.Button
$go.Location = New-Object System.Drawing.Point(20,385)
$go.Size = New-Object System.Drawing.Size(235,36)
$go.BackColor = [System.Drawing.ColorTranslator]::FromHtml('#15555C')
$form.Controls.Add($go)
$quit = New-Object System.Windows.Forms.Button
$quit.Text = 'Fechar'
$quit.Location = New-Object System.Drawing.Point(455,385)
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
$desc.Text="Prepare a extensao local no Chrome, Opera ou Firefox. O navegador exige confirmacao manual para extensoes nao publicadas. Nenhuma configuracao de seguranca sera desativada."
$go.Text='Aceitar e preparar'
$box=New-Object System.Windows.Forms.ComboBox
$box.Location=New-Object System.Drawing.Point(20,172);$box.Size=New-Object System.Drawing.Size(350,32)
$box.DropDownStyle='DropDownList';[void]$box.Items.AddRange(@('Chrome','Opera','Firefox'));$box.SelectedIndex=0;$form.Controls.Add($box)
$hint=New-Object System.Windows.Forms.Label
$hint.Location=New-Object System.Drawing.Point(20,211);$hint.Size=New-Object System.Drawing.Size(565,55)
$hint.Text='Chrome/Opera: modo desenvolvedor, carregar sem compactacao. Firefox: carregar temporariamente o manifest.json.'
$form.Controls.Add($hint)
$log=Join-Path $env:LOCALAPPDATA 'BAIXAR-VIDEOS-navegador.log'
$ico=Join-Path $root 'icone.ico'
if(Test-Path $ico){$form.Icon=New-Object System.Drawing.Icon($ico)}
function FindBrowser([string]$name){
  $exe=@{'Chrome'='chrome.exe';'Opera'='opera.exe';'Firefox'='firefox.exe'}[$name]
  $cmd=Get-Command $exe -ErrorAction SilentlyContinue
  if($cmd){return $cmd.Source}
  foreach($reg in @("HKCU:\Software\Microsoft\Windows\CurrentVersion\App Paths\$exe","HKLM:\Software\Microsoft\Windows\CurrentVersion\App Paths\$exe","HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\App Paths\$exe")){
    if(Test-Path $reg){$v=(Get-Item $reg).GetValue('');if($v -and (Test-Path -LiteralPath $v)){return $v}}
  }
  foreach($p in @($env:ProgramFiles,${env:ProgramFiles(x86)},$env:LOCALAPPDATA)){
    if(-not $p){continue}
    $rel=@{'Chrome'=@('Google\Chrome\Application\chrome.exe');'Opera'=@('Programs\Opera\launcher.exe','Programs\Opera GX\launcher.exe','Opera\launcher.exe');'Firefox'=@('Mozilla Firefox\firefox.exe')}[$name]
    foreach($r in $rel){$v=Join-Path $p $r;if(Test-Path -LiteralPath $v){return $v}}
  }
  return $null
}
$go.Add_Click({
  $script:busy=$true;$script:result=0;$go.Enabled=$false;$quit.Enabled=$false
  try{
    Step 15 'Verificando o pacote local'
    $manifest=Get-Content -LiteralPath (Join-Path $root 'manifest.json') -Raw|ConvertFrom-Json
    foreach($f in @('manifest.json','popup.html','popup.css','popup.js','core.js','content.js','background.js','pending.js','history.html','history.css','history.js','verify.html','verify.js','icone.png')){if(-not(Test-Path -LiteralPath (Join-Path $root $f))){throw "Arquivo ausente: $f"}}
    Step 45 ('Pacote '+$manifest.version+' conferido')
    $name=[string]$box.SelectedItem
    if($name -eq 'Firefox' -and -not $manifest.background.scripts){throw 'Este pacote foi preparado para Chrome/Opera. Use a pasta original ou o pacote Firefox.'}
    if($name -ne 'Firefox' -and -not $manifest.background.service_worker){throw 'Este pacote foi preparado para Firefox. Use a pasta original ou o pacote Chrome/Opera.'}
    $exe=FindBrowser $name
    $url=@{'Chrome'='chrome://extensions/';'Opera'='opera://extensions/';'Firefox'='about:debugging#/runtime/this-firefox'}[$name]
    $target=if($name -eq 'Firefox'){Join-Path $root 'manifest.json'}else{$root}
    [System.Windows.Forms.Clipboard]::SetText($target)
    Step 75 'Caminho local copiado para a area de transferencia'
    if($exe){Start-Process -FilePath $exe -ArgumentList $url}else{[void][System.Windows.Forms.MessageBox]::Show($form,"Navegador nao localizado. Abra-o e digite: $url",'Abrir manualmente')}
    $steps=if($name -eq 'Firefox'){"Clique em Carregar extensao temporaria e cole o caminho do manifest.json. O Firefox remove esta instalacao ao reiniciar."}else{"Ative Modo desenvolvedor, clique em Carregar sem compactacao e cole o caminho da pasta. Confirme as permissoes no navegador."}
    [void][System.Windows.Forms.MessageBox]::Show($form,"$steps`n`n$target",'Confirmacao no navegador')
    Step 100 'Assistente concluido. Instalacao no navegador ainda nao confirmada.'
    Add-Content -LiteralPath $log -Value ("$(Get-Date -Format o) $name $($manifest.version) assistente concluido; instalacao manual pendente")
  }catch{try{Add-Content -LiteralPath $log -Value $_.Exception.Message}catch{};Fail $_.Exception.Message}
  finally{$script:busy=$false;$go.Enabled=$true;$quit.Enabled=$true}
})
[void]$form.ShowDialog()
exit $script:result
