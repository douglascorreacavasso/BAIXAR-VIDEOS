$ErrorActionPreference = 'Stop'
try {
 $node = Get-Command node.exe -ErrorAction Stop
 $folder = (Read-Host 'Pasta com arquivos TS locais').Trim().Trim('"')
 if (-not (Test-Path -LiteralPath $folder -PathType Container)) { throw 'Pasta invalida' }
 $folder = (Resolve-Path -LiteralPath $folder).Path
 $mode = Read-Host '1 = verificar; 2 = converter MP4'
 if ($mode -eq '1') { $operation = 'verify' }
 elseif ($mode -eq '2') {
  $operation = 'convert'
  $null = Get-Command ffmpeg.exe -ErrorAction Stop
 } else { exit 2 }
 Write-Host 'Processamento sequencial, ate 100 arquivos TS na pasta. Originais preservados.'
 $confirm = Read-Host 'Digite SIM para continuar'
 if ($confirm -cne 'SIM') { exit 2 }
 $report = & $node.Source (Join-Path $PSScriptRoot 'fila-local.cjs') $operation $folder
 $code = $LASTEXITCODE
 $report | Write-Host
 if ($report) {
  $dest = Join-Path $folder ('fila-' + [guid]::NewGuid().ToString('N') + '.json')
  $report | Set-Content -LiteralPath $dest -Encoding UTF8
  Write-Host "Relatorio: $dest"
 }
 exit $code
} catch { Write-Host 'Confira a pasta e as dependencias Node.js/FFmpeg.'; exit 1 }
