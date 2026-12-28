<#
.SYNOPSIS
  Stops the background Pocket DevOps server started by start.ps1.
#>
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\common.ps1"

$pidFile = Join-Path (Get-PocketDataDir) 'server.pid'
if (-not (Test-Path $pidFile)) {
  Write-Host 'No server.pid found; nothing to stop.'
  return
}

$stoppedId = Stop-RecordedProcess -PidFile $pidFile -ProcessNames 'node'
if ($stoppedId) {
  Write-Host "Stopped Pocket DevOps (PID $stoppedId)." -ForegroundColor Green
} else {
  Write-Host 'The recorded server process is not running.'
}
