$ErrorActionPreference = 'Stop'
try {
 $node = Get-Command node.exe -ErrorAction Stop
 $ffmpeg = Get-Command ffmpeg.exe -ErrorAction Stop
 $file = (Read-Host 'Caminho do arquivo TS local').Trim().Trim('"')
 if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { throw 'Arquivo inexistente' }
 $file = (Resolve-Path -LiteralPath $file).Path
 $out = [System.IO.Path]::ChangeExtension($file, '.mp4')
 if (Test-Path -LiteralPath $out) { throw 'Arquivo MP4 de destino ja existe' }
 $report = & $node.Source (Join-Path $PSScriptRoot 'converter-mp4.cjs') $file $out
 $code = $LASTEXITCODE
 $report | Write-Host
 $log = Join-Path (Split-Path -Parent $file) ('conversao-' + [guid]::NewGuid().ToString('N') + '.json')
 if ($report) { $report | Set-Content -LiteralPath $log -Encoding UTF8; Write-Host "Relatorio: $log" }
 if ($code -eq 0) { Write-Host "MP4: $out" }
 exit $code
} catch {
 Write-Host 'Confira Node.js, FFmpeg no PATH, arquivo TS e destino. O original nao sera substituido.'
 exit 1
}
