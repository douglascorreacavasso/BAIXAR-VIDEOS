$ErrorActionPreference = 'Stop'
try {
 $node = Get-Command node.exe -ErrorAction Stop
 $file = (Read-Host 'Caminho do arquivo TS local').Trim().Trim('"')
 if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { throw 'Arquivo inexistente' }
 $expected = (Read-Host 'SHA-256 do relatorio original (Enter para ignorar)').Trim()
 if ($expected -and $expected -notmatch '^[a-fA-F0-9]{64}$') { throw 'SHA-256 invalido' }
 $file = (Resolve-Path -LiteralPath $file).Path
 $arguments = @((Join-Path $PSScriptRoot 'verificar-ts.cjs'), $file)
 if ($expected) { $arguments += $expected }
 $report = & $node.Source @arguments
 $code = $LASTEXITCODE
 $report | Write-Host
 $name = 'verificacao-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff') + '-' + [guid]::NewGuid().ToString('N') + '.json'
 $dest = Join-Path (Split-Path -Parent $file) $name
 if ($report) { $report | Set-Content -LiteralPath $dest -Encoding UTF8; Write-Host "Relatorio: $dest" }
 exit $code
} catch {
 Write-Host 'Falha na verificacao. Confira o arquivo, o SHA-256 e o Node.js.'
 exit 1
}
