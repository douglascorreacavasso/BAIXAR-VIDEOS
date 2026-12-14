$ErrorActionPreference = 'Stop'
try {
 $node = Get-Command node.exe -ErrorAction Stop
 $major = & $node.Source -p "process.versions.node.split('.')[0]"
 if ($LASTEXITCODE -ne 0 -or [int]$major -lt 22) { throw 'Node.js 22 ou superior necessario.' }
 Write-Host 'BAIXAR VIDEOS - HLS autorizado'
 Write-Host 'Somente playlists VOD publicamente fornecidas pelo titular, MPEG-TS sem chaves.'
 $confirm = Read-Host 'Possui autorizacao para baixar esta midia? Digite SIM'
 if ($confirm -cne 'SIM') { Write-Host 'Cancelado.'; exit 2 }
 $inputSource = (Read-Host 'URL explicita M3U8 ou caminho da tarefa JSON exportada').Trim().Trim('"')
 $job = $null
 if($inputSource -match '^https?://'){$url = $inputSource}
 elseif(Test-Path -LiteralPath $inputSource -PathType Leaf){
  $job = (Resolve-Path -LiteralPath $inputSource).Path
  $url = $null
 }else{throw 'Informe URL M3U8 ou arquivo JSON existente.'}
 $jobEngine = Join-Path $PSScriptRoot 'hls-job.cjs'
 $format = (Read-Host 'Formato final: Enter = MP4 (padrao); TS = arquivo original').Trim().ToUpperInvariant()
 if ($format -ne '' -and $format -ne 'MP4' -and $format -ne 'TS') { throw 'Formato invalido' }
 $quality = 'best'
 if ($format -ne 'TS') {
  $null = Get-Command ffmpeg.exe -ErrorAction Stop
  if($job){$catalogJson = & $node.Source $jobEngine '--inspect' '--autorizado' $job}
  else{$catalogJson = & $node.Source $jobEngine '--inspect-url' '--autorizado' $url}
  if($LASTEXITCODE -ne 0){throw 'Playlist nao suportada ou indisponivel.'}
  $catalog = $catalogJson | ConvertFrom-Json
  if($catalog.type -eq 'master'){
   Write-Host 'Qualidades declaradas na playlist:'
   foreach($q in $catalog.qualities){Write-Host ("  {0}p ({1}x{0}) - {2} kbps" -f $q.height,$q.width,[Math]::Round($q.bandwidth/1000))}
  }else{Write-Host 'Playlist direta; sem lista de variantes.'}
  $choice = (Read-Host 'Qualidade declarada: Enter = melhor; ou altura (ex. 720)').Trim()
  if($choice -and $choice -notmatch '^\d{1,5}$'){throw 'Qualidade invalida'}
  if($choice -and ($catalog.type -ne 'master' -or [int]$choice -notin @($catalog.qualities | ForEach-Object {$_.height}))){throw 'Qualidade nao declarada na playlist.'}
  if ($choice) { if ($choice -notmatch '^\d{1,5}$') { throw 'Qualidade invalida' }; $quality = $choice }
 }
 if($job -and $format -eq 'TS'){throw 'Tarefa exportada e de MP4. Escolha MP4.'}
 $downloads = Join-Path $HOME 'Downloads'
 try {
  $folders = Get-ItemProperty -LiteralPath 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders' -ErrorAction Stop
  $custom = $folders.'{374DE290-123F-4565-9164-39C4925E467B}'
  if ($custom) { $downloads = [Environment]::ExpandEnvironmentVariables($custom) }
 } catch {}
 $dest = Join-Path $downloads ('BAIXAR-VIDEOS-HLS-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff') + '-' + [guid]::NewGuid().ToString('N').Substring(0,8))
 [void](New-Item -ItemType Directory -Path $dest)
 $output = Join-Path $dest 'video.mp4'
 $engine = 'baixar-mp4.cjs'
 if ($format -eq 'TS') { $output = Join-Path $dest 'video.ts'; $engine = 'hls-vod.cjs' }
 $log = Join-Path $dest 'execucao.log'
 Write-Host "Destino: $dest"
 Write-Host 'Ctrl+C cancela a operacao. Nao feche a janela durante o processamento.'
 $arguments = @((Join-Path $PSScriptRoot $engine), '--autorizado', $url, $output)
 if ($format -ne 'TS') { $arguments += $quality }
 if($job){$arguments = @($jobEngine,'--download','--autorizado',$job,$output,$quality)}
 & $node.Source @arguments 2>&1 | ForEach-Object {
  $line = [string]$_
  Write-Host $line
  Add-Content -LiteralPath $log -Value $line -Encoding UTF8
 }
 $code = $LASTEXITCODE
 Write-Host "Relatorio: $log"
 exit $code
} catch {
 Write-Host 'Nao foi possivel executar. Verifique Node.js 22+, permissoes de pasta e politica de scripts do Windows.'
 exit 1
}
