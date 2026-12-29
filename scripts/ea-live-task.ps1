[CmdletBinding()]
param(
  [Parameter(Mandatory=$true)][ValidateSet('staging','production')][string]$Target,
  [Parameter(Mandatory=$true)][ValidateSet('Prepare','Install','Start','Status','Disable','Enable','Remove')][string]$Action
)
$ErrorActionPreference='Stop'
$Target=$Target.ToLowerInvariant()
$identity=[Security.Principal.WindowsIdentity]::GetCurrent()
$name="Swoosh-EA0316-$Target-$($identity.User.Value)"
$description="Swoosh EA 0316 $Target - current user"
$base=Join-Path $env:LOCALAPPDATA "Swoosh\EA0316\$Target"
$runtime=Join-Path $base 'runtime'
$config=Join-Path $base 'device.xml'
$summary=Join-Path $base 'last.json'
$task=Get-ScheduledTask -TaskPath '\' | Where-Object {$_.TaskName -eq $name}
if ($task -and $task.Description -ne $description) {throw 'Task name conflict'}
if ($Action -eq 'Status') {
  if ($task) {
    $task | Select-Object State,@{Name='Triggers';Expression={$_.Triggers.Count}},@{Name='RunLevel';Expression={$_.Principal.RunLevel}}
    Get-ScheduledTaskInfo -InputObject $task | Format-List LastRunTime,NextRunTime,LastTaskResult
  } else {Write-Output 'Not installed'}
  if (Test-Path -LiteralPath $summary) {Get-Content -LiteralPath $summary}
  return
}
if ($Action -eq 'Prepare') {
  if ($task) {throw 'Do not reconfigure a registered task'}
  $source=Split-Path -Parent $PSScriptRoot
  $nodePath=(Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
  if ([int](& $nodePath -p 'process.versions.node.split(".")[0]') -lt 24) {throw 'Node 24 required'}
  $files=@('scripts\ea-background.wsf','scripts\ea-live-run.ps1','scripts\ea-live.mjs','scripts\ea-collector.mjs','supabase\functions\sync-matches\logic.mjs')
  if ($Target -eq 'staging') {$files+='supabase\functions\verify-ea-staging\demo.mjs'}
  foreach ($file in $files) {
    $dest=Join-Path $runtime ($file.Replace('ea-live-run.ps1','ea-background.ps1'))
    New-Item -Type Directory -Path (Split-Path -Parent $dest) -Force | Out-Null
    Copy-Item -LiteralPath (Join-Path $source $file) -Destination $dest -Force
    if ((Get-FileHash -LiteralPath $dest).Hash -ne (Get-FileHash -LiteralPath (Join-Path $source $file)).Hash) {throw 'File mismatch'}
  }
  Set-Content -LiteralPath (Join-Path $base 'node.txt') -Value $nodePath -Encoding UTF8
  $cli=Join-Path $source 'node_modules\.cache\swoosh-local-tools\node_modules\.bin\supabase.cmd'
  $ref=if ($Target -eq 'production') {'nsdzplvxseckcempxzzi'} else {'sfchwssxxhxhaiccmxtk'}
  if (!(Test-Path -LiteralPath $config)) {
    $list=& $cli secrets list "--remote=$ref" -o json
    if ($LASTEXITCODE -ne 0 -or !$list -or ($list | ConvertFrom-Json).name -contains 'SWOOSH_0316_COLLECTOR') {throw 'Check existing device registration'}
    $start=if ($Target -eq 'production') {[DateTimeOffset]::UtcNow.ToUnixTimeSeconds()} else {1767225600}
    $bytes=New-Object byte[] 32
    $rng=[Security.Cryptography.RandomNumberGenerator]::Create()
    try {$rng.GetBytes($bytes)} finally {$rng.Dispose()}
    $secret=[BitConverter]::ToString($bytes).Replace('-','').ToLowerInvariant()
    $secure=ConvertTo-SecureString -String $secret -AsPlainText -Force
    [PSCredential]::new([string]$start,$secure) | Export-Clixml -LiteralPath $config -NoClobber
  }
  $device=Import-Clixml -LiteralPath $config
  $sha=[Security.Cryptography.SHA256]::Create()
  try {$hash=[BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($device.GetNetworkCredential().Password))).Replace('-','').ToLowerInvariant()} finally {$sha.Dispose()}
  $output=& $cli secrets set "SWOOSH_0316_COLLECTOR=$($device.UserName):$hash" "--remote=$ref" --yes 2>&1
  if ($LASTEXITCODE -ne 0) {
    $message=($output -join ' ') -replace '[a-zA-Z0-9_-]{24,}','[hidden]'
    throw "Device registration failed: $message"
  }
  Write-Output "Prepared $Target"
  return
}
if ($Action -eq 'Install') {
  if ($task -or !(Test-Path -LiteralPath $config)) {throw 'Requires prepared, unregistered device'}
  $entry=Join-Path $runtime 'scripts\ea-background.wsf'
  $exec=New-ScheduledTaskAction -Execute (Join-Path $env:SystemRoot 'System32\wscript.exe') -Argument ('//B //NoLogo "' + $entry + '"') -WorkingDirectory $runtime
  $logon=New-ScheduledTaskTrigger -AtLogOn -User $identity.Name
  $now=Get-Date
  $repeat=New-ScheduledTaskTrigger -Once -At ($now.AddMinutes(15)) -RepetitionInterval (New-TimeSpan -Minutes 15)
  $principal=New-ScheduledTaskPrincipal -UserId $identity.Name -LogonType Interactive -RunLevel Limited
  $settings=New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 4)
  Register-ScheduledTask -TaskName $name -TaskPath '\' -Description $description -Action $exec -Trigger @($logon,$repeat) -Principal $principal -Settings $settings | Out-Null
  return
}
if (!$task) {throw 'Not installed'}
switch ($Action) {
  Start {Start-ScheduledTask -InputObject $task}
  Disable {Disable-ScheduledTask -InputObject $task | Out-Null}
  Enable {Enable-ScheduledTask -InputObject $task | Out-Null}
  Remove {
    if ($task.State -ne 'Disabled') {throw 'Disable first'}
    Unregister-ScheduledTask -InputObject $task -Confirm:$false
  }
}
