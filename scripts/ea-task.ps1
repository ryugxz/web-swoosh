[CmdletBinding()]
param(
  [Parameter(Mandatory=$true)]
  [ValidateSet('Install','Update','Disable','Enable','Status','Remove','ConnectDev','DisconnectDev')]
  [string]$Action,
  [string]$DevRef
)
$ErrorActionPreference = 'Stop'
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$name = "Swoosh-EA-$($identity.User.Value)"
$description = 'Swoosh FC friendly match collector - current user'
$root = Join-Path $env:LOCALAPPDATA 'Swoosh\EA\runtime'
$task = Get-ScheduledTask -TaskPath '\' | Where-Object { $_.TaskName -eq $name }
if ($task -and $task.Description -ne $description) { throw 'Task name is already used by another task.' }
$config = Join-Path (Split-Path -Parent $root) 'dev-upload.xml'
if ($Action -in 'Install','Update') {
  if ($Action -eq 'Install' -and $task) { throw 'Task exists. Use Update.' }
  if ($Action -eq 'Update' -and (!$task -or $task.State -eq 'Running')) { throw 'Update requires an installed idle task.' }
  if ($Action -eq 'Install' -and (Test-Path -LiteralPath $config)) { throw 'DisconnectDev before reinstalling.' }
  $nodePath = (Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
  if ([int](& $nodePath -p 'process.versions.node.split(".")[0]') -lt 24) { throw 'Node 24 or later required.' }
  $source = Split-Path -Parent $PSScriptRoot
  $files = @('scripts\ea-background.wsf','scripts\ea-background.ps1','scripts\ea-collector.mjs','supabase\functions\sync-matches\logic.mjs')
  foreach ($file in $files) {
    $destination = Join-Path $root $file
    New-Item -ItemType Directory -Path (Split-Path -Parent $destination) -Force | Out-Null
    Copy-Item -LiteralPath (Join-Path $source $file) -Destination $destination
  }
  $entry = Join-Path $root $files[0]
  Set-Content -LiteralPath (Join-Path $root 'node.txt') -Value $nodePath -Encoding UTF8
  $shell = Join-Path $env:SystemRoot 'System32\wscript.exe'
  $run = New-ScheduledTaskAction -Execute $shell -Argument ('//B //NoLogo "' + $entry + '"') -WorkingDirectory $root
  if ($Action -eq 'Update') {
    Set-ScheduledTask -TaskName $name -TaskPath '\' -Action $run | Out-Null
    return
  }
  $logon = New-ScheduledTaskTrigger -AtLogOn -User $identity.Name
  $repeat = New-ScheduledTaskTrigger -Once -At ((Get-Date).AddMinutes(15)) -RepetitionInterval (New-TimeSpan -Minutes 15)
  $principal = New-ScheduledTaskPrincipal -UserId $identity.Name -LogonType Interactive -RunLevel Limited
  $settings = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 4)
  Register-ScheduledTask -TaskName $name -TaskPath '\' -Description $description -Action $run -Trigger @($logon,$repeat) -Principal $principal -Settings $settings | Out-Null
} elseif ($Action -eq 'DisconnectDev') {
  if (Test-Path -LiteralPath $config) { Remove-Item -LiteralPath $config }
  return
} elseif (!$task) {
  if ($Action -eq 'Status') { Write-Output 'Not installed'; return }
  throw 'Collector task is not installed.'
} elseif ($Action -eq 'ConnectDev') {
  if ($DevRef -cnotmatch '^[a-z0-9]{20}$' -or $DevRef -in 'nsdzplvxseckcempxzzi','sfzosreaccefwgedrpoe') { throw 'Use a separate Swoosh Dev project.' }
  if (Test-Path -LiteralPath $config) { throw 'DisconnectDev before changing credentials.' }
  $token = Read-Host 'Collector token for the approved Dev project' -AsSecureString
  if ($token.Length -lt 32) { throw 'Use a dedicated collector token.' }
  [PSCredential]::new($DevRef,$token) | Export-Clixml -LiteralPath $config
} elseif ($Action -eq 'Enable') {
  Enable-ScheduledTask -InputObject $task | Out-Null
} elseif ($Action -eq 'Disable') {
  Disable-ScheduledTask -InputObject $task | Out-Null
} elseif ($Action -eq 'Remove') {
  Unregister-ScheduledTask -InputObject $task -Confirm:$false
  Write-Output 'Task removed. Local archive retained.'
  return
}
Get-ScheduledTask -TaskName $name -TaskPath '\' | Select-Object TaskName,State
Get-ScheduledTaskInfo -TaskName $name -TaskPath '\' | Select-Object LastRunTime,NextRunTime,LastTaskResult | Format-List
