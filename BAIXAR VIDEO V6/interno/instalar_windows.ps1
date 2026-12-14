param([switch]$ManagedLauncher)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()
$root = Split-Path -Parent $PSScriptRoot
$form = New-Object System.Windows.Forms.Form
$form.Text = 'BAIXAR VIDEOS | Instalador'
$form.ClientSize = New-Object System.Drawing.Size(620,460)
$form.AutoScaleMode = 'Dpi'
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
$go.Size = New-Object System.Drawing.Size(400,44)
$go.FlatStyle='Flat';$go.UseVisualStyleBackColor=$false
$go.BackColor = [System.Drawing.ColorTranslator]::FromHtml('#42EAD3')
$go.ForeColor = [System.Drawing.ColorTranslator]::FromHtml('#06262A')
$go.FlatAppearance.BorderColor=$go.BackColor
$go.FlatAppearance.MouseOverBackColor=[System.Drawing.ColorTranslator]::FromHtml('#71F6E0')
$go.FlatAppearance.MouseDownBackColor=[System.Drawing.ColorTranslator]::FromHtml('#25C1B3')
$form.Controls.Add($go)
$quit = New-Object System.Windows.Forms.Button
$quit.Text = 'Fechar'
$quit.Location = New-Object System.Drawing.Point(455,385)
$quit.Size = New-Object System.Drawing.Size(130,44)
$quit.FlatStyle='Flat';$quit.UseVisualStyleBackColor=$false
$quit.BackColor = [System.Drawing.ColorTranslator]::FromHtml('#182535')
$quit.ForeColor = [System.Drawing.ColorTranslator]::FromHtml('#ECF5FC')
$quit.FlatAppearance.BorderColor=[System.Drawing.ColorTranslator]::FromHtml('#648199')
$quit.FlatAppearance.MouseOverBackColor=[System.Drawing.ColorTranslator]::FromHtml('#2C4156')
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

$title.Text='Instalar Desktop V6'
$desc.ForeColor=[System.Drawing.ColorTranslator]::FromHtml('#B3C7DA')
$desc.Text="Instalacao local nesta pasta. Prepara Python 3.12, ambiente virtual, bibliotecas, FFmpeg e atalho. Pode usar internet e solicitar permissao do Windows. Seus dados, videos e versoes anteriores nao serao removidos."
$go.Text='Aceitar e instalar'
$log = Join-Path $root 'dados\instalacao.log'
$icon = Join-Path $root 'dados\icone.ico'
if(Test-Path $icon){$form.Icon=New-Object System.Drawing.Icon($icon)}
function RefreshPath {
  $env:Path=[Environment]::GetEnvironmentVariable('Path','Machine')+';'+[Environment]::GetEnvironmentVariable('Path','User')+';'+$env:Path
}
function Run([string]$exe,[string]$arguments) {
  Add-Content -LiteralPath $log -Value ("START " + $exe + " " + $arguments)
  $out = [IO.Path]::GetTempFileName(); $err = [IO.Path]::GetTempFileName()
  try {
    $p=Start-Process -FilePath $exe -ArgumentList $arguments -WorkingDirectory $root -RedirectStandardOutput $out -RedirectStandardError $err -WindowStyle Hidden -PassThru
    $progress.Style='Marquee'
    while(-not $p.HasExited){[System.Windows.Forms.Application]::DoEvents();Start-Sleep -Milliseconds 150}
    $p.WaitForExit()
    Get-Content -LiteralPath $out,$err -ErrorAction SilentlyContinue | Add-Content -LiteralPath $log
    Add-Content -LiteralPath $log -Value ("EXIT " + $p.ExitCode)
    if($p.ExitCode -ne 0){throw "Comando falhou: $exe ($($p.ExitCode)). Consulte dados\instalacao.log."}
  } finally {Remove-Item -LiteralPath $out,$err -Force -ErrorAction SilentlyContinue;$progress.Style='Continuous'}
}
function Retry([string]$exe,[string]$arguments){
  for($i=1;$i -le 2;$i++){try{Run $exe $arguments;return}catch{if($i -eq 2){throw};Start-Sleep -Seconds 2}}
}
function FindPython {
  $candidates=@()
  $launcher=Get-Command py.exe -ErrorAction SilentlyContinue
  if($launcher){$p=& $launcher.Source -3.12 -c 'import sys;print(sys.executable)' 2>$null;if($LASTEXITCODE -eq 0){$candidates+=@($p)}}
  $candidates+=@((Join-Path $env:LOCALAPPDATA 'Programs\Python\Python312\python.exe'),(Join-Path $env:ProgramFiles 'Python312\python.exe'))
  foreach($c in $candidates){if($c -and (Test-Path -LiteralPath $c)){return $c}}
  return $null
}
$go.Add_Click({
  $script:busy=$true;$script:result=0;$go.Enabled=$false;$quit.Enabled=$false
  try {
    Step 5 'Verificando os arquivos locais'
    foreach($f in @('baixar.py','requirements.txt','baixador\app.py','interno\ABRIR_BAIXAR_VIDEOS.vbs')){if(-not(Test-Path -LiteralPath (Join-Path $root $f))){throw "Arquivo ausente: $f"}}
    [void](New-Item -ItemType Directory -Force -Path (Join-Path $root 'dados'))
    Add-Content -LiteralPath $log -Value ("=== "+(Get-Date -Format o)+" ===")
    RefreshPath
    $venv=Join-Path $root '.venv\Scripts\python.exe'
    $venvOk=$false
    if(Test-Path -LiteralPath $venv){try{& $venv -c 'import sys; print(sys.version)' 2>$null | Out-Null;$venvOk=($LASTEXITCODE -eq 0)}catch{}}
    if(-not $venvOk){
      $old=Join-Path $root '.venv'
      if(Test-Path -LiteralPath $old){
        $backup=Join-Path $root ('.venv-invalida-'+[guid]::NewGuid().ToString('N').Substring(0,8))
        Move-Item -LiteralPath $old -Destination $backup
      }
      Step 15 'Verificando Python 3.12'
      $py=FindPython
      if(-not $py){
        $wg=Get-Command winget.exe -ErrorAction SilentlyContinue
        if(-not $wg){throw 'Python 3.12 e winget indisponiveis. Consulte o log; nenhum dado foi removido.'}
        Retry $wg.Source 'install --id Python.Python.3.12 --exact --source winget --accept-source-agreements --accept-package-agreements --disable-interactivity'
        RefreshPath;$py=FindPython
        if(-not $py){throw 'Python instalado, mas executavel nao localizado. Reinicie o instalador.'}
      }
      Step 30 'Criando ambiente virtual'
      Run $py '-m venv .venv'
    }
    Step 45 'Instalando bibliotecas (ate duas tentativas)'
    Retry $venv '-m pip install -r requirements.txt'
    Step 65 'Verificando FFmpeg'
    RefreshPath
    if(-not(Get-Command ffmpeg.exe -ErrorAction SilentlyContinue)){
      $wg=Get-Command winget.exe -ErrorAction SilentlyContinue
      if(-not $wg){throw 'FFmpeg ausente e winget indisponivel.'}
      Retry $wg.Source 'install --id Gyan.FFmpeg --exact --source winget --accept-source-agreements --accept-package-agreements --disable-interactivity'
      RefreshPath
    }
    $ff=Get-Command ffmpeg.exe -ErrorAction SilentlyContinue
    if(-not $ff){throw 'FFmpeg nao localizado no PATH. Reinicie o instalador.'}
    Run $ff.Source '-version'
    Step 82 'Verificando dependencias e icone'
    Run $venv '-m pip check'
    Run $venv '-c "import tkinter; import baixador.app; from baixador.tema import garantir_icone; garantir_icone()"'
    if(-not(Test-Path -LiteralPath $icon)){throw 'Icone original indisponivel.'}
    Step 94 'Criando atalho no Menu Iniciar e na Area de Trabalho'
    $wsh=New-Object -ComObject WScript.Shell
    foreach($dest in @([Environment]::GetFolderPath('Desktop'),[Environment]::GetFolderPath('Programs'))){
      if($dest){$lnk=$wsh.CreateShortcut((Join-Path $dest 'BAIXAR VIDEOS V6.lnk'));$lnk.TargetPath=(Join-Path $root 'BAIXAR_VIDEOS.exe');$lnk.Arguments='';$lnk.WorkingDirectory=$root;$lnk.IconLocation=$icon+',0';$lnk.Save()}
    }
    Step 100 'Preparacao concluida. A abertura real precisa ser conferida.'
    if(-not $ManagedLauncher){Start-Process -FilePath (Join-Path $root 'BAIXAR_VIDEOS.exe')}
    $script:busy=$false;$form.Close()
  } catch {try{Add-Content -LiteralPath $log -Value ("ERROR "+$_.Exception.Message)}catch{};Fail $_.Exception.Message}
  finally {$script:busy=$false;$go.Enabled=$true;$quit.Enabled=$true}
})
[void]$form.ShowDialog()
exit $script:result
