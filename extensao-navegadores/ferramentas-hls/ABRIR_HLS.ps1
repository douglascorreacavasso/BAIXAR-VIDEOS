$ErrorActionPreference = 'Stop'
try {
 $node = Get-Command node.exe -ErrorAction Stop
 $major = & $node.Source -p "process.versions.node.split('.')[0]"
 if ($LASTEXITCODE -ne 0 -or [int]$major -lt 22) { throw 'Node.js 22 ou superior necessario.' }
 Write-Host 'BAIXAR VIDEOS - HLS autorizado'
 Write-Host 'Somente playlists VOD publicamente fornecidas pelo titular, MPEG-TS sem chaves.'
 $confirm = Read-Host 'Possui autorizacao para baixar esta midia? Digite SIM'
 if ($confirm -cne 'SIM') { Write-Host 'Cancelado.'; exit 2 }
 $url = Read-Host 'URL explicita da playlist .m3u8'
 $downloads = Join-Path $HOME 'Downloads'
 try {
  $folders = Get-ItemProperty -LiteralPath 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders' -ErrorAction Stop
  $custom = $folders.'{374DE290-123F-4565-9164-39C4925E467B}'
  if ($custom) { $downloads = [Environment]::ExpandEnvironmentVariables($custom) }
 } catch {}
 $dest = Join-Path $downloads ('BAIXAR-VIDEOS-HLS-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff') + '-' + [guid]::NewGuid().ToString('N').Substring(0,8))
 [void](New-Item -ItemType Directory -Path $dest)
 $output = Join-Path $dest 'video.ts'
 $log = Join-Path $dest 'execucao.log'
 Write-Host "Destino: $dest"
 Write-Host 'Ctrl+C cancela a operacao. Nao feche a janela durante o processamento.'
 & $node.Source (Join-Path $PSScriptRoot 'hls-vod.cjs') '--autorizado' $url $output 2>&1 | ForEach-Object {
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
