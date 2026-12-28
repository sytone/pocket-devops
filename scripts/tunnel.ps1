<#
.SYNOPSIS
  Exposes Pocket DevOps to your phone from anywhere through a private Microsoft Dev Tunnel.

.DESCRIPTION
  Signs in to Dev Tunnels with GitHub (once), creates a PRIVATE tunnel to the app's port (only your GitHub
  account can open it, anonymous access is never enabled), hosts it in the background and prints the tunnel
  URL, the app access code and a QR code. The app still asks for its access code, so a stranger needs both.
  The server is started first if it is not running.

  Run it again at any time: it reuses the tunnel and just brings it back up.

.PARAMETER Stop
  Stop hosting the tunnel (the tunnel itself is kept).

.PARAMETER Status
  Show whether the tunnel is up, its URL and the signed-in GitHub account.

.PARAMETER Remove
  Stop hosting and delete the tunnel from your account.

.PARAMETER Login
  Sign in to Dev Tunnels with GitHub again (to switch account).

.PARAMETER NoLoginPrompt
  Fail instead of starting an interactive sign-in. Used by the logon task.

.PARAMETER KeepProxy
  Do not clear a local debugging proxy (for example mitmproxy) from the environment.
#>
[CmdletBinding()]
param(
  [switch]$Stop,
  [switch]$Status,
  [switch]$Remove,
  [switch]$Login,
  [switch]$NoLoginPrompt,
  [switch]$KeepProxy
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\devtunnel.ps1"

if (-not $KeepProxy) { Clear-LocalDebugProxy }

# Same directory the server reads tunnel.json from (DATA_DIR, .data by default).
$dataDir = Get-PocketDataDir
$idFile = Join-Path $dataDir 'tunnel.id'
$pidFile = Join-Path $dataDir 'tunnel.pid'
$stateFile = Join-Path $dataDir 'tunnel.json'
$log = Join-Path $dataDir 'tunnel.log'
$errLog = Join-Path $dataDir 'tunnel.err.log'
$hostProcessNames = 'devtunnel'

function Get-TunnelId {
  if (Test-Path $idFile) { return (Get-Content $idFile -Raw).Trim() }
  $suffix = -join ((1..6) | ForEach-Object { '0123456789abcdef'[(Get-Random -Maximum 16)] })
  $id = "pocket-devops-$suffix"
  Set-Content -Path $idFile -Value $id
  return $id
}

function Stop-TunnelHost {
  $null = Stop-RecordedProcess -PidFile $pidFile -ProcessNames $hostProcessNames
  Remove-Item $stateFile -ErrorAction SilentlyContinue
}

function Read-TunnelUrl {
  if (-not (Test-Path $stateFile)) { return $null }
  try { return (Get-Content $stateFile -Raw | ConvertFrom-Json).url } catch { return $null }
}

$null = Assert-Tool -Name 'devtunnel' -Hint 'Install it with: winget install Microsoft.devtunnel'
$hosting = Get-RecordedProcess -PidFile $pidFile -ProcessNames $hostProcessNames

if ($Stop) {
  Stop-TunnelHost
  Write-Host 'Stopped hosting the tunnel. It stays in your account; run scripts\tunnel.ps1 to bring it back.' -ForegroundColor Green
  return
}

if ($Remove) {
  Stop-TunnelHost
  if (Test-Path $idFile) {
    $id = Get-TunnelId
    if ((Get-DevTunnelAccount) -and (Test-DevTunnelExists -TunnelId $id)) {
      $null = Invoke-DevTunnel -Arguments 'delete', $id, '--force'
    }
    Remove-Item $idFile -ErrorAction SilentlyContinue
  }
  Write-Host 'Deleted the tunnel.' -ForegroundColor Green
  return
}

if ($Status) {
  $account = Get-DevTunnelAccount
  Write-Host ("Signed in    : " + $(if ($account) { $account } else { 'no (run scripts\tunnel.ps1)' }))
  Write-Host ("Tunnel       : " + $(if (Test-Path $idFile) { Get-TunnelId } else { 'not created yet' }))
  $url = Read-TunnelUrl
  if ($hosting -and $url) { Write-Host "Hosting      : $url" -ForegroundColor Green } else { Write-Host 'Hosting      : no' }
  return
}

# Sign in with GitHub so only that account can open the tunnel.
if ($Login -or -not (Get-DevTunnelAccount)) {
  if ($NoLoginPrompt) { throw 'Not signed in to Dev Tunnels. Run scripts\tunnel.ps1 once in a terminal to sign in with GitHub.' }
  Write-Host 'Sign in to Dev Tunnels with GitHub (a code and link are shown below)...' -ForegroundColor Cyan
  & devtunnel user login -g -d
  if ($LASTEXITCODE -ne 0 -or -not (Get-DevTunnelAccount)) { throw 'GitHub sign-in did not complete.' }
}
Write-Host ("Signed in: " + (Get-DevTunnelAccount)) -ForegroundColor Green

$port = Get-PocketPort
if (-not (Test-PocketRunning -Port $port)) {
  & "$PSScriptRoot\start.ps1" -Quiet -KeepProxy:$KeepProxy
}
if (-not (Test-PocketRunning -Port $port)) { throw "Pocket DevOps is not answering on port $port." }

if ($hosting -and (Read-TunnelUrl)) {
  Write-Host 'The tunnel is already up.' -ForegroundColor Green
} else {
  Stop-TunnelHost
  $tunnelId = Get-TunnelId
  Initialize-PrivateDevTunnel -TunnelId $tunnelId -Port $port
  Assert-DevTunnelPrivate -TunnelId $tunnelId -Port $port

  Remove-Item $log, $errLog -ErrorAction SilentlyContinue
  $devtunnel = (Get-Command devtunnel).Source
  $process = Start-Process -FilePath $devtunnel -ArgumentList @('host', $tunnelId) -WorkingDirectory $dataDir `
    -WindowStyle Hidden -PassThru `
    -RedirectStandardOutput $log -RedirectStandardError $errLog
  Set-Content -Path $pidFile -Value $process.Id

  $url = $null
  $deadline = (Get-Date).AddSeconds(45)
  while ((Get-Date) -lt $deadline -and -not $url) {
    if ($process.HasExited) { throw "The tunnel host exited.`n$((Get-Content $log, $errLog -ErrorAction SilentlyContinue) -join "`n")" }
    Start-Sleep -Milliseconds 500
    $url = Find-DevTunnelUrl -LogPath $log -Port $port
  }
  if (-not $url) {
    Stop-TunnelHost
    throw "The tunnel did not report a URL in time. See $log"
  }
  [pscustomobject]@{ url = $url; tunnelId = $tunnelId } | ConvertTo-Json | Set-Content -Path $stateFile
  Write-Host "Tunnel is up (PID $($process.Id))." -ForegroundColor Green
}

& node "$root\packages\server\dist\connect.js"
Write-Host "`nPrivate: only your GitHub account can open this link, then the app asks for its access code." -ForegroundColor DarkGray
Write-Host "Stop it with scripts\tunnel.ps1 -Stop. Logs: $log" -ForegroundColor DarkGray
