$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()
$form = New-Object Windows.Forms.Form
$form.Text = 'BAIXAR-VIDEOS | Central local'
$form.ClientSize = New-Object Drawing.Size(720,420)
$form.MinimumSize = New-Object Drawing.Size(736,459)
$form.StartPosition = 'CenterScreen'
$form.BackColor = [Drawing.Color]::FromArgb(20,28,40)
$form.ForeColor = [Drawing.Color]::White
$form.Font = New-Object Drawing.Font('Segoe UI',10)
function Add-Control($type,$text,$x,$y,$w,$h) {
 $c = New-Object ("System.Windows.Forms." + $type)
 $c.Text = $text
 $c.Location = New-Object Drawing.Point($x,$y)
 $c.Size = New-Object Drawing.Size($w,$h)
 if ($type -eq 'Button') { $c.ForeColor = [Drawing.Color]::White; $c.BackColor = [Drawing.ColorTranslator]::FromHtml('#24384B'); $c.FlatStyle='Flat'; $c.UseVisualStyleBackColor=$false }
 $form.Controls.Add($c)
 return $c
}
$title = Add-Control Label 'CENTRAL DE PROCESSAMENTO LOCAL' 20 16 670 28
$title.Font = New-Object Drawing.Font('Segoe UI',14,[Drawing.FontStyle]::Bold)
$null = Add-Control Label 'Pasta de arquivos TS (somente arquivos locais)' 20 60 670 24
$folder = Add-Control TextBox '' 20 88 545 30
$browse = Add-Control Button 'Selecionar...' 575 86 125 30
$mode = Add-Control ComboBox '' 20 135 340 30
$mode.DropDownStyle = 'DropDownList'
[void]$mode.Items.Add('Verificar integridade TS')
[void]$mode.Items.Add('Converter TS para MP4')
$mode.SelectedIndex = 0
$start = Add-Control Button 'Iniciar fila' 375 132 150 34
$cancel = Add-Control Button 'Cancelar' 540 132 160 34
$cancel.Enabled = $false
$bar = Add-Control ProgressBar '' 20 190 680 24
$state = Add-Control Label 'Pronto. Selecione uma pasta.' 20 226 680 45
$reportButton = Add-Control Button 'Abrir pasta do relatorio' 20 290 260 36
$reportButton.Enabled = $false
$terminal = Add-Control Button 'Importar HLS / MP4' 295 290 245 36
$null = Add-Control Label 'Ate 100 arquivos TS; processamento sequencial. Originais preservados.' 20 350 680 45
$script:process = $null
$script:reportDir = $null
$timer = New-Object Windows.Forms.Timer
$timer.Interval = 300
function Set-Busy([bool]$busy) {
 $start.Enabled = -not $busy
 $browse.Enabled = -not $busy
 $folder.Enabled = -not $busy
 $mode.Enabled = -not $busy
 $cancel.Enabled = $busy
 $terminal.Enabled = -not $busy
}
$browse.Add_Click({
 $dialog = New-Object Windows.Forms.FolderBrowserDialog
 try { if ($dialog.ShowDialog() -eq 'OK') { $folder.Text = $dialog.SelectedPath } } finally { $dialog.Dispose() }
})
$start.Add_Click({
 try {
  $node = Get-Command node.exe -ErrorAction Stop
  $major = & $node.Source -p "process.versions.node.split('.')[0]"
  if ($LASTEXITCODE -ne 0 -or [int]$major -lt 22) { throw 'Node.js 22+ necessario.' }
  if (-not (Test-Path -LiteralPath $folder.Text -PathType Container)) { throw 'Selecione uma pasta valida.' }
  $chosen = (Resolve-Path -LiteralPath $folder.Text).Path
  $operation = 'verify'
  if ($mode.SelectedIndex -eq 1) { $operation = 'convert'; $null = Get-Command ffmpeg.exe -ErrorAction Stop }
  $script:reportDir = Join-Path (Join-Path $env:LOCALAPPDATA 'BAIXAR-VIDEOS\relatorios') ([guid]::NewGuid().ToString('N'))
  [void](New-Item -ItemType Directory -Path $script:reportDir -Force)
  $info = New-Object Diagnostics.ProcessStartInfo
  $info.FileName = $node.Source
  $info.Arguments = '"' + (Join-Path $PSScriptRoot 'fila-gui.cjs') + '"'
  $info.UseShellExecute = $false
  $info.CreateNoWindow = $true
  $info.EnvironmentVariables['BV_GUI_FOLDER'] = $chosen
  $info.EnvironmentVariables['BV_GUI_MODE'] = $operation
  $info.EnvironmentVariables['BV_GUI_REPORT'] = $script:reportDir
  $script:process = [Diagnostics.Process]::Start($info)
  if (-not $script:process) { throw 'Falha ao iniciar processo.' }
  $bar.Value = 0
  $state.Text = 'Processando fila...'
  $reportButton.Enabled = $true
  Set-Busy $true
  $timer.Start()
 } catch { $state.Text = 'Falha ao iniciar. Confira Node.js, FFmpeg e a pasta.'; Set-Busy $false }
})
function Request-Cancel {
 if ($script:process -and -not $script:process.HasExited) {
  [IO.File]::WriteAllText((Join-Path $script:reportDir 'cancel.request'),'cancel')
  $cancel.Enabled = $false
  $state.Text = 'Cancelamento solicitado. Aguardando o trabalho atual.'
 }
}
$cancel.Add_Click({ try { Request-Cancel } catch { $state.Text = 'Nao foi possivel solicitar cancelamento.' } })
$timer.Add_Tick({
 try {
  if (-not $script:process) { $timer.Stop(); return }
  $progress = Join-Path $script:reportDir 'progress.jsonl'
  if ((Test-Path -LiteralPath $progress) -and $cancel.Enabled) {
   try {
    $p = Get-Content -LiteralPath $progress -Tail 1 | ConvertFrom-Json
    if ($p.total -gt 0) { $bar.Value = [Math]::Min(100,[int](100 * $p.index / $p.total)) }
    $state.Text = "Arquivo $($p.index) de $($p.total) | $($p.status)"
   } catch {}
  }
  if ($script:process.HasExited) {
   $timer.Stop()
   $result = Join-Path $script:reportDir 'resultado.json'
   if (Test-Path -LiteralPath $result) {
    $r = Get-Content -LiteralPath $result -Raw | ConvertFrom-Json
    $state.Text = "Estado: $($r.status) | Processados: $($r.processed) / $($r.total)"
    if ($r.total -gt 0) { $bar.Value = [Math]::Min(100,[int](100 * $r.processed / $r.total)) }
   } else { $state.Text = "Processo terminou sem relatorio (codigo $($script:process.ExitCode))." }
   $script:process.Dispose(); $script:process = $null
   Set-Busy $false
  }
 } catch { $state.Text = 'Falha ao ler progresso. Confira a pasta do relatorio.' }
})
$reportButton.Add_Click({ if ($script:reportDir) { Start-Process explorer.exe -ArgumentList ('"' + $script:reportDir + '"') } })
$terminal.Add_Click({ & (Join-Path $PSScriptRoot 'HLS_VISUAL.ps1') })
$form.Add_FormClosing({
 param($sender,$eventArgs)
 if ($script:process -and -not $script:process.HasExited) {
  $eventArgs.Cancel = $true
  try { Request-Cancel } catch { $state.Text = 'Aguarde o trabalho atual terminar.' }
 }
})
[void]$form.ShowDialog()
$timer.Dispose()
$form.Dispose()
