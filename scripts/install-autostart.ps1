<#
.SYNOPSIS
  Optional: starts Pocket DevOps automatically when you sign in to Windows.

.DESCRIPTION
  Registers a per-user scheduled task that runs start.ps1 hidden at logon. Nothing is installed
  unless you run this. Use -Remove to undo it.

.PARAMETER WithTunnel
  Also bring the private Dev Tunnel up at logon (runs tunnel.ps1 instead, which starts the server too).
  Run scripts\tunnel.ps1 once by hand first so the GitHub sign-in is saved.
#>
[CmdletBinding()]
param(
  [switch]$Remove,
  [switch]$WithTunnel
)

$ErrorActionPreference = 'Stop'
$taskName = 'Pocket DevOps'

if ($Remove) {
  Unregister-ScheduledTask -TaskName $taskName -Confirm:$false -ErrorAction SilentlyContinue
  Write-Host "Removed the '$taskName' scheduled task." -ForegroundColor Green
  return
}

$shell = (Get-Process -Id $PID).Path
$script = Join-Path $PSScriptRoot $(if ($WithTunnel) { 'tunnel.ps1' } else { 'start.ps1' })
$extra = if ($WithTunnel) { ' -NoLoginPrompt' } else { ' -Quiet' }
$action = New-ScheduledTaskAction -Execute $shell `
  -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$script`"$extra"
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable

$what = if ($WithTunnel) { 'server and private Dev Tunnel' } else { 'server' }
Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Settings $settings `
  -Description "Starts the local Pocket DevOps $what for phone access." -Force | Out-Null
Write-Host "Pocket DevOps ($what) will now start when you sign in. Remove with: scripts\install-autostart.ps1 -Remove" -ForegroundColor Green
