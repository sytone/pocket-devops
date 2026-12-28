<#
.SYNOPSIS
  Lets your phone reach Pocket DevOps through Windows Firewall (home/private networks only).

.DESCRIPTION
  Adds one inbound TCP rule for the app's port on the Private network profile. Run it once.
  It asks for administrator rights itself. Use -Remove to delete the rule again.
#>
[CmdletBinding()]
param(
  [int]$Port = 0,
  [switch]$Remove
)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\common.ps1"
if ($Port -eq 0) { $Port = Get-PocketPort }
$ruleName = 'Pocket DevOps'

$principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  Write-Host 'Asking for administrator rights...' -ForegroundColor Cyan
  $arguments = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSCommandPath`"", '-Port', $Port)
  if ($Remove) { $arguments += '-Remove' }
  Start-Process -FilePath (Get-Process -Id $PID).Path -ArgumentList $arguments -Verb RunAs -Wait
  return
}

Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue | Remove-NetFirewallRule
if ($Remove) {
  Write-Host "Removed the '$ruleName' firewall rule." -ForegroundColor Green
  Start-Sleep -Seconds 2
  return
}

New-NetFirewallRule -DisplayName $ruleName -Direction Inbound -Protocol TCP -LocalPort $Port `
  -Action Allow -Profile Private -Description 'Phone access to the local Pocket DevOps server.' | Out-Null
Write-Host "Allowed inbound TCP $Port on Private networks." -ForegroundColor Green
Write-Host 'If your Wi-Fi is set to "Public", change it to "Private" in Settings > Network & internet.'
Start-Sleep -Seconds 3
