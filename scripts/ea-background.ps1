$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$node = Get-Content -LiteralPath (Join-Path $root 'node.txt') -Raw -Encoding UTF8
$entry = Join-Path $PSScriptRoot 'ea-collector.mjs'
$config = Join-Path (Split-Path -Parent $root) 'dev-upload.xml'
$mode = '--local-only'
$broken = $false
if (Test-Path -LiteralPath $config) {
  try {
    $cred = Import-Clixml -LiteralPath $config
    if ($cred -isnot [PSCredential] -or $cred.UserName -cnotmatch '^[a-z0-9]{20}$') { throw 'Invalid Dev configuration' }
    $env:SWOOSH_EA_ENDPOINT = "https://$($cred.UserName).supabase.co/functions/v1/sync-matches"
    $env:SWOOSH_EA_TOKEN = $cred.GetNetworkCredential().Password
    $mode = '--dev-sync'
  } catch { $broken = $true }
}
& $node.Trim() $entry $mode
if ($broken) { exit 3 }
exit $LASTEXITCODE
