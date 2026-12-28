# Dev Tunnels helpers used by tunnel.ps1. Dot-source it after common.ps1: . "$PSScriptRoot\devtunnel.ps1"

function Invoke-DevTunnel {
  # Runs the devtunnel CLI and returns its exit code and text, without a native error stopping the script.
  param([string[]]$Arguments)
  $previous = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try {
    $lines = & devtunnel @Arguments 2>&1 | ForEach-Object { "$_" }
    return [pscustomobject]@{ ExitCode = $LASTEXITCODE; Output = ($lines -join "`n").Trim() }
  } finally {
    $ErrorActionPreference = $previous
  }
}

function Get-DevTunnelAccount {
  # The signed-in account as devtunnel describes it, or $null when logged out.
  $result = Invoke-DevTunnel -Arguments 'user', 'show'
  if ($result.ExitCode -ne 0 -or -not $result.Output -or $result.Output -match 'Not logged in') { return $null }
  return $result.Output
}

function Test-DevTunnelExists {
  param([string]$TunnelId)
  return (Invoke-DevTunnel -Arguments 'show', $TunnelId).ExitCode -eq 0
}

function Get-DevTunnelPorts {
  param([string]$TunnelId)
  $result = Invoke-DevTunnel -Arguments 'show', $TunnelId, '--json'
  if ($result.ExitCode -ne 0) { return @() }
  try {
    $details = $result.Output | ConvertFrom-Json
    return @($details.tunnel.ports | ForEach-Object { [int]$_.portNumber })
  } catch {
    return @()
  }
}

function Initialize-PrivateDevTunnel {
  # Creates the tunnel and exposes the port over http if they are missing. Never allows anonymous access.
  param([string]$TunnelId, [int]$Port)

  if (-not (Test-DevTunnelExists -TunnelId $TunnelId)) {
    $created = Invoke-DevTunnel -Arguments 'create', $TunnelId, '--description', 'Pocket DevOps (private)'
    if ($created.ExitCode -ne 0) { throw "Could not create the tunnel '$TunnelId'.`n$($created.Output)" }
    Write-Host "Created the private tunnel '$TunnelId'." -ForegroundColor Green
  }

  if ((Get-DevTunnelPorts -TunnelId $TunnelId) -notcontains $Port) {
    $exposed = Invoke-DevTunnel -Arguments 'port', 'create', $TunnelId, '--port-number', $Port, '--protocol', 'http'
    if ($exposed.ExitCode -ne 0) { throw "Could not expose port $Port on '$TunnelId'.`n$($exposed.Output)" }
  }
}

function Assert-DevTunnelPrivate {
  # Resets access to the default (only the signed-in account) if anything such as anonymous access crept in.
  param([string]$TunnelId, [int]$Port)
  foreach ($scope in @(@(), @('--port-number', $Port))) {
    $access = Invoke-DevTunnel -Arguments (@('access', 'list', $TunnelId) + $scope)
    if ($access.Output -match '(?i)anonymous') {
      Write-Host 'Removing anonymous access from the tunnel...' -ForegroundColor Yellow
      $null = Invoke-DevTunnel -Arguments (@('access', 'reset', $TunnelId) + $scope)
    }
  }
}

function Find-DevTunnelUrl {
  # Pulls the browser URL for $Port out of the log of a running `devtunnel host`.
  param([string]$LogPath, [int]$Port)
  if (-not (Test-Path $LogPath)) { return $null }
  $text = Get-Content $LogPath -Raw
  if (-not $text) { return $null }
  $pattern = "https://[a-z0-9-]+-$Port\.[a-z0-9]+\.devtunnels\.ms"
  $match = [regex]::Match($text, $pattern)
  if ($match.Success) { return $match.Value }
  return $null
}
