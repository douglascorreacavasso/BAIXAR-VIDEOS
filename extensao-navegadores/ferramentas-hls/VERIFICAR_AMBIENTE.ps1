$ErrorActionPreference = 'Stop'
$node = Get-Command node.exe -ErrorAction SilentlyContinue
$ffmpeg = Get-Command ffmpeg.exe -ErrorAction SilentlyContinue
$nodeVersion = $null
$nodeReady = $false
$ffmpegReady = $false
if ($node) {
 try {
  $nodeVersion = [string](& $node.Source --version)
  if ($LASTEXITCODE -eq 0 -and $nodeVersion -match '^v(\d+)\.') { $nodeReady = [int]$Matches[1] -ge 22 }
 } catch {}
}
if ($ffmpeg) {
 try {
  & $ffmpeg.Source -version | Out-Null
  $ffmpegReady = $LASTEXITCODE -eq 0
 } catch {}
}
[ordered]@{
 nodeVersion = $nodeVersion
 nodeReady = $nodeReady
 ffmpegReady = $ffmpegReady
 hlsReady = $nodeReady
 verifyReady = $nodeReady
 convertReady = ($nodeReady -and $ffmpegReady)
} | ConvertTo-Json
