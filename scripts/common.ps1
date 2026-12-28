# Helpers shared by the scripts in this folder. Dot-source it: . "$PSScriptRoot\common.ps1"

function Clear-LocalDebugProxy {
  # A debugging proxy such as mitmproxy (127.0.0.1) in the environment breaks az, npm and node's TLS.
  # Only variables pointing at this machine are cleared, so a real corporate proxy is left alone.
  $proxyVars = 'HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'http_proxy', 'https_proxy', 'all_proxy'
  $local = $false
  foreach ($name in $proxyVars) {
    $value = [Environment]::GetEnvironmentVariable($name)
    if ($value -and $value -match '127\.0\.0\.1|localhost|\[::1\]') { $local = $true }
  }
  if (-not $local) { return }

  foreach ($name in $proxyVars + 'REQUESTS_CA_BUNDLE', 'SSL_CERT_FILE', 'CURL_CA_BUNDLE', 'NODE_EXTRA_CA_CERTS') {
    Remove-Item "env:$name" -ErrorAction SilentlyContinue
  }
  Write-Host 'Cleared a local debugging proxy from this session (use -KeepProxy to leave it).' -ForegroundColor DarkYellow
}

function Assert-Tool {
  param([string]$Name, [string]$Hint)
  $command = Get-Command $Name -ErrorAction SilentlyContinue
  if (-not $command) { throw "'$Name' was not found on PATH. $Hint" }
  return $command
}

function Get-PocketSettings {
  # PORT, DATA_DIR, ADO_ORG and ADO_PROJECT resolved by scripts/settings.mjs exactly as the server does
  # (environment, then .env through Node's own parser, then packages/shared/defaults.json). Cached per run.
  if (-not $script:PocketSettings) {
    $json = & node (Join-Path $PSScriptRoot 'settings.mjs') 2>&1
    if ($LASTEXITCODE -ne 0) { throw ($json -join "`n") }
    $script:PocketSettings = ($json -join "`n") | ConvertFrom-Json
  }
  return $script:PocketSettings
}

function Get-PocketPort { return [int](Get-PocketSettings).port }

function Get-PocketDataDir {
  # Where the server keeps its state and where these scripts keep the PID files and logs they own.
  $dir = (Get-PocketSettings).dataDir
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  return $dir
}

function Assert-PocketConfigured {
  # The server has no built-in organization or project; fail early with the fix instead of a crashed process.
  $settings = Get-PocketSettings
  $missing = @()
  if (-not $settings.organization) { $missing += 'ADO_ORG' }
  if (-not $settings.project) { $missing += 'ADO_PROJECT' }
  if ($missing) {
    throw ("Not configured: $($missing -join ', ').`n" +
      "Copy .env.example to .env and set your Azure DevOps organization (ADO_ORG) and project (ADO_PROJECT).")
  }
}

function Test-PocketRunning {
  param([int]$Port)
  try {
    $null = Invoke-RestMethod -Uri "http://127.0.0.1:$Port/api/session" -TimeoutSec 2
    return $true
  } catch {
    return $false
  }
}

function Get-RecordedProcess {
  # The live process whose id is in $PidFile, or $null. The name check guards against a recycled PID.
  param([string]$PidFile, [string[]]$ProcessNames)
  if (-not (Test-Path $PidFile)) { return $null }
  $recorded = (Get-Content $PidFile -Raw).Trim()
  if ($recorded -notmatch '^\d+$') { return $null }
  $process = Get-Process -Id ([int]$recorded) -ErrorAction SilentlyContinue
  if ($process -and $ProcessNames -contains $process.ProcessName) { return $process }
  return $null
}

function Stop-RecordedProcess {
  # Stops the process recorded in $PidFile (if it is still the expected program) and forgets the file.
  param([string]$PidFile, [string[]]$ProcessNames)
  $process = Get-RecordedProcess -PidFile $PidFile -ProcessNames $ProcessNames
  if ($process) {
    $stoppedId = $process.Id
    Stop-Process -Id $stoppedId
    $process.WaitForExit(5000) | Out-Null
  }
  Remove-Item $PidFile -ErrorAction SilentlyContinue
  return $stoppedId
}
