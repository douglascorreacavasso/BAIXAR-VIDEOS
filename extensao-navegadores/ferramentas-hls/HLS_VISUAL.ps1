$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[Windows.Forms.Application]::EnableVisualStyles()
$form=New-Object Windows.Forms.Form
$form.Text='BAIXAR VIDEOS | Mesa HLS - MP4'
$form.ClientSize=New-Object Drawing.Size(800,540)
$form.MinimumSize=New-Object Drawing.Size(816,579)
$form.StartPosition='CenterScreen'
$form.BackColor=[Drawing.ColorTranslator]::FromHtml('#0D1420')
$form.ForeColor=[Drawing.Color]::White
$form.Font=New-Object Drawing.Font('Segoe UI',10)
function Control($type,$text,$x,$y,$w,$h){
 $c=New-Object ("Windows.Forms."+$type);$c.Text=$text
 $c.Location=New-Object Drawing.Point($x,$y);$c.Size=New-Object Drawing.Size($w,$h)
 if($type -in @('TextBox','ComboBox','Button')){
  $c.BackColor=[Drawing.ColorTranslator]::FromHtml('#24384B');$c.ForeColor=[Drawing.Color]::White
 }
 if($type -eq 'Button'){$c.FlatStyle='Flat';$c.UseVisualStyleBackColor=$false;$c.FlatAppearance.BorderColor=[Drawing.ColorTranslator]::FromHtml('#648199')}
 $form.Controls.Add($c);return $c
}
$title=Control Label 'MESA DE VIDEO | HLS PARA MP4' 24 20 752 36
$title.Font=New-Object Drawing.Font('Segoe UI',18,[Drawing.FontStyle]::Bold)
$null=Control Label '1. Importe uma tarefa JSON preparada na extensao.' 24 72 752 25
$input=Control TextBox '' 24 102 582 32;$input.ReadOnly=$true
$browse=Control Button 'Importar JSON' 620 98 156 40
$consent=Control CheckBox 'Tenho autorizacao para baixar este conteudo.' 24 145 752 28
$inspect=Control Button 'Consultar qualidades' 24 185 752 42
$null=Control Label '2. Escolha a resolucao declarada na playlist.' 24 245 752 25
$quality=Control ComboBox '' 24 278 752 32;$quality.DropDownStyle='DropDownList'
$start=Control Button 'Salvar MP4...' 24 330 582 44
$start.BackColor=[Drawing.ColorTranslator]::FromHtml('#006865')
$cancel=Control Button 'Cancelar' 620 330 156 44
$bar=Control ProgressBar '' 24 395 752 18
$state=Control Label 'Selecione uma tarefa autorizada.' 24 429 752 64
$close=Control Button 'Fechar' 620 495 156 36
$script:proc=$null;$script:report=$null;$script:snapshot=$null;$script:catalogDir=$null;$script:phase='';$script:choices=@();$script:cancelled=$false
$timer=New-Object Windows.Forms.Timer;$timer.Interval=300
function Sync-Controls{
 $busy=$null -ne $script:proc
 $browse.Enabled=-not $busy;$consent.Enabled=-not $busy
 $inspect.Enabled=(-not $busy) -and $consent.Checked -and [bool]$input.Text
 $quality.Enabled=(-not $busy) -and [bool]$script:snapshot
 $start.Enabled=$quality.Enabled -and $consent.Checked -and ($quality.SelectedIndex -ge 0)
 $cancel.Enabled=$busy -and (-not $script:cancelled)
}
function Reset-Catalog{
 if($script:catalogDir -and (Test-Path -LiteralPath (Join-Path $script:catalogDir 'task.json'))){Remove-Item -LiteralPath (Join-Path $script:catalogDir 'task.json') -Force -ErrorAction SilentlyContinue}
 $script:snapshot=$null;$script:catalogDir=$null;$script:choices=@();$quality.Items.Clear();Sync-Controls
}
function Start-Worker([string]$mode,[string]$source,[string]$output,[string]$height){
 $node=Get-Command node.exe -ErrorAction Stop
 $major=& $node.Source -p "process.versions.node.split('.')[0]"
 if($LASTEXITCODE -ne 0 -or [int]$major -lt 22){throw 'Node.js 22+ necessario.'}
 if($mode -eq 'download'){$null=Get-Command ffmpeg.exe -ErrorAction Stop}
 $script:report=Join-Path (Join-Path $env:LOCALAPPDATA 'BAIXAR-VIDEOS\relatorios') ([guid]::NewGuid().ToString('N'))
 [void](New-Item -ItemType Directory -Path $script:report -Force)
 $pi=New-Object Diagnostics.ProcessStartInfo
 $pi.FileName=$node.Source;$pi.Arguments='"'+(Join-Path $PSScriptRoot 'hls-gui-worker.cjs')+'"';$pi.UseShellExecute=$false;$pi.CreateNoWindow=$true
 $pi.EnvironmentVariables['BV_HLS_MODE']=$mode;$pi.EnvironmentVariables['BV_HLS_INPUT']=$source
 $pi.EnvironmentVariables['BV_HLS_REPORT']=$script:report;$pi.EnvironmentVariables['BV_HLS_OUTPUT']=$output
 $pi.EnvironmentVariables['BV_HLS_QUALITY']=$height;$pi.EnvironmentVariables['BV_HLS_CONSENT']='yes'
 $script:phase=$mode;$script:cancelled=$false
 $script:proc=[Diagnostics.Process]::Start($pi)
 if(-not $script:proc){throw 'Falha ao iniciar.'}
 $bar.Value=0;$state.Text=if($mode -eq 'catalog'){'Consultando playlist...'}else{'Processando MP4...'}
 Sync-Controls;$timer.Start()
}
$browse.Add_Click({
 $d=New-Object Windows.Forms.OpenFileDialog
 try{$d.Filter='Tarefa HLS JSON (*.json)|*.json';$d.CheckFileExists=$true
 if($d.ShowDialog() -eq 'OK'){Reset-Catalog;$input.Text=$d.FileName;$state.Text='Confirme a autorizacao e consulte as qualidades.';Sync-Controls}}
 finally{$d.Dispose()}
})
$consent.Add_CheckedChanged({if(-not $consent.Checked){Reset-Catalog};Sync-Controls})
$quality.Add_SelectedIndexChanged({Sync-Controls})
$inspect.Add_Click({try{Reset-Catalog;Start-Worker 'catalog' $input.Text '' ''}catch{$state.Text=$_.Exception.Message;Sync-Controls}})
$start.Add_Click({
 $d=New-Object Windows.Forms.SaveFileDialog
 try{$d.Filter='Video MP4 (*.mp4)|*.mp4';$d.DefaultExt='mp4';$d.AddExtension=$true;$d.FileName='video.mp4';$d.OverwritePrompt=$true
 if($d.ShowDialog() -eq 'OK'){
  if(Test-Path -LiteralPath $d.FileName){throw 'Escolha um destino que ainda nao existe.'}
  Start-Worker 'download' $script:snapshot $d.FileName $script:choices[$quality.SelectedIndex]
 }}catch{$state.Text=$_.Exception.Message;Sync-Controls}finally{$d.Dispose()}
})
function Cancel-Worker{
 if($script:proc -and -not $script:proc.HasExited){[IO.File]::WriteAllText((Join-Path $script:report 'cancel.request'),'cancel');$script:cancelled=$true;$state.Text='Cancelamento solicitado.';Sync-Controls}
}
$cancel.Add_Click({try{Cancel-Worker}catch{$state.Text='Falha ao solicitar cancelamento.'}})
$timer.Add_Tick({
 if(-not $script:proc){$timer.Stop();return}
 try{
  $progress=Join-Path $script:report 'progress.jsonl'
  if((Test-Path -LiteralPath $progress) -and -not $script:cancelled){
   try{$p=Get-Content -LiteralPath $progress -Tail 1 | ConvertFrom-Json
    if($p.phase -eq 'convert'){$state.Text='Convertendo para MP4...';$bar.Value=95}
    elseif($p.total -gt 0){$bar.Value=[Math]::Min(94,[int](94*$p.current/$p.total));$state.Text="Segmentos: $($p.current) / $($p.total) | $([Math]::Round($p.bytes/1MB,1)) MiB"}
   }catch{}
  }
  if(-not $script:proc.HasExited){return}
  $timer.Stop();$code=$script:proc.ExitCode;$script:proc.Dispose();$script:proc=$null
  $reportFile=Join-Path $script:report 'resultado.json'
  if(-not(Test-Path -LiteralPath $reportFile)){throw "Processo terminou sem relatorio (codigo $code)."}
  $r=Get-Content -LiteralPath $reportFile -Raw | ConvertFrom-Json
  if($code -eq 0 -and $r.status -eq 'complete'){
   if($script:phase -eq 'catalog'){
    $script:catalogDir=$script:report;$script:snapshot=Join-Path $script:report 'task.json'
    $script:choices=@('best');[void]$quality.Items.Add('Melhor qualidade disponivel')
    foreach($q in $r.qualities){if([string]$q.height -notin $script:choices){$script:choices+=([string]$q.height);[void]$quality.Items.Add("$($q.height)p ($($q.width)x$($q.height))")}}
    $quality.SelectedIndex=0;$state.Text='Catalogo pronto. Escolha uma qualidade e salve.'
   }else{$bar.Value=100;$state.Text='MP4 concluido. Arquivo salvo no destino escolhido.'}
  }else{$state.Text="Estado: $($r.status). Confira o destino e as dependencias."}
 }catch{$state.Text=$_.Exception.Message}finally{Sync-Controls}
})
$close.Add_Click({$form.Close()})
$form.Add_FormClosing({param($sender,$e) if($script:proc -and -not $script:proc.HasExited){$e.Cancel=$true;try{Cancel-Worker}catch{}}})
Sync-Controls
[void]$form.ShowDialog()
Reset-Catalog;$timer.Dispose();$form.Dispose()
