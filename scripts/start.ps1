<#
.SYNOPSIS
  Starts Pocket DevOps in the background and shows how to open it on your phone.

.DESCRIPTION
  Installs dependencies and builds the app when needed, starts the server hidden (logs go to server.log
  in the data directory, .data unless DATA_DIR says otherwise), waits until it answers, then prints the
  phone URL, the access code and a QR code.

.PARAMETER Rebuild
  Rebuild the web app and server even if a build already exists.

.PARAMETER KeepProxy
  Do not clear a local debugging proxy (for example mitmproxy) from the environment.

.PARAMETER Quiet
  Do not print the phone URL, access code and QR code once the server is up.
#>
[CmdletBinding()]
param(
  [switch]$Rebuild,
  [switch]$KeepProxy,
  [switch]$Quiet
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

. "$PSScriptRoot\common.ps1"

if (-not $KeepProxy) { Clear-LocalDebugProxy }

$null = Assert-Tool -Name 'node' -Hint 'Install Node.js 22 or newer from https://nodejs.org'
$nodeMajor = [int]((& node --version).TrimStart('v').Split('.')[0])
if ($nodeMajor -lt 22) { throw "Node.js 22 or newer is required (found $(& node --version))." }
$null = Assert-Tool -Name 'az' -Hint 'Install the Azure CLI, then run: az login'
Assert-PocketConfigured

$port = Get-PocketPort
if (Test-PocketRunning -Port $port) {
  Write-Host "Pocket DevOps is already running on port $port." -ForegroundColor Green
  if (-not $Quiet) { & node "$root\packages\server\dist\connect.js" }
  return
}

if (-not (Test-Path "$root\node_modules")) {
  Write-Host 'Installing dependencies...' -ForegroundColor Cyan
  & npm ci
  if ($LASTEXITCODE -ne 0) { throw 'npm ci failed.' }
}

$built = (Test-Path "$root\packages\server\dist\index.js") -and (Test-Path "$root\packages\web\dist\index.html")
if ($Rebuild -or -not $built) {
  Write-Host 'Building...' -ForegroundColor Cyan
  & npm run build
  if ($LASTEXITCODE -ne 0) { throw 'Build failed.' }
}

# Start without redirection so Windows does not pass the caller's capture handles to the launcher.
# The launcher assigns the server's private logs and records its PID before exiting.
$dataDir = Get-PocketDataDir
$log = Join-Path $dataDir 'server.log'
$errLog = Join-Path $dataDir 'server.err.log'
$pidFile = Join-Path $dataDir 'server.pid'
$launcher = Start-Process -FilePath 'node' -ArgumentList "`"$PSScriptRoot\start-server.mjs`"", "`"$pidFile`"" `
  -WorkingDirectory $root -WindowStyle Hidden -PassThru
if (!$launcher.WaitForExit(10000)) {
  if (!$launcher.HasExited) { Stop-Process -Id $launcher.Id }
  throw 'Server launcher timed out.'
}
if ($launcher.ExitCode -ne 0) { throw "Could not launch the server. Check write access to $dataDir." }
$process = Get-RecordedProcess -PidFile $pidFile -ProcessNames 'node'

$deadline = (Get-Date).AddSeconds(30)
while ((Get-Date) -lt $deadline -and -not (Test-PocketRunning -Port $port)) {
  if (!$process -or $process.HasExited) { throw "The server exited during startup. See $errLog" }
  Start-Sleep -Milliseconds 400
}
if (-not (Test-PocketRunning -Port $port)) { throw "The server did not answer on port $port. See $errLog" }

Write-Host "Pocket DevOps started (PID $($process.Id))." -ForegroundColor Green
if ($Quiet) { return }
& node "$root\packages\server\dist\connect.js"
Write-Host "`nStop it with scripts\stop.ps1. Logs: $log" -ForegroundColor DarkGray
