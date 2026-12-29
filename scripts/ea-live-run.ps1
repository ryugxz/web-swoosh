$ErrorActionPreference='Stop'
$base=Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$target=Split-Path -Leaf $base
if ($target -cnotin 'staging','production') {throw 'Invalid collector target'}
$nodePath=(Get-Content -LiteralPath (Join-Path $base 'node.txt') -Raw).Trim()
$summary=Join-Path $base 'last.json'
try {
  $cred=Import-Clixml -LiteralPath (Join-Path $base 'device.xml')
  $env:EA_START=$cred.UserName
  $env:EA_DEVICE=$cred.GetNetworkCredential().Password
  $result=& $nodePath (Join-Path $PSScriptRoot 'ea-live.mjs') $target
  $code=$LASTEXITCODE
  if (!$result) {throw 'No status'}
  $safe=$result | ConvertFrom-Json | Select-Object archived,queued,lastAttempt,lastSuccess,lastNew,lastGap,http,reason,added,rejected
  $safe | ConvertTo-Json -Compress | Set-Content -LiteralPath $summary -Encoding UTF8
  exit $code
} catch {
  Set-Content -LiteralPath $summary -Value '{"reason":"launcher"}' -Encoding UTF8
  exit 1
} finally {
  $env:EA_DEVICE=$null
  $env:EA_START=$null
}
