#requires -Version 7.4
<#
.SYNOPSIS
  Install or update Pocket DevOps on Windows from a reviewed, clean main.
.DESCRIPTION
  Build and check the committed archive privately before replacing the app. Never replace
  the sibling data directory or manage the tunnel. A failed swap restores the previous
  install and restarts a previously running server. See README for interrupted recovery.
.PARAMETER InstallDir
  Absolute install path under an existing trusted local directory outside the checkout.
.PARAMETER SettingsFile
  Provision a fresh installation or retry an unfinished first install with the same settings.
.PARAMETER AdoptExisting
  Adopt a stopped archive installation after manually migrating its state and DATA_DIR.
  The old installation is preserved as <InstallDir>.previous for manual review.
.EXAMPLE
  .\scripts\deploy.ps1 -InstallDir C:\Apps\Pocket -WhatIf
  Check update prerequisites without staging, stopping or writing files.
.EXAMPLE
  .\scripts\deploy.ps1 -InstallDir C:\Apps\Pocket -SettingsFile C:\Private\pocket.env
  Provision a new instance, writing RELEASE and configuring the sibling data directory.
.EXAMPLE
  .\scripts\deploy.ps1 -InstallDir C:\Apps\Pocket
  Update a managed installation. After automatic rollback, fix the cause and rerun this command.
.OUTPUTS
  The installed commit and whether a legacy installation was retained.
.NOTES
  Run from the checkout, not the install. Keep a backup of private settings and state.
#>
[CmdletBinding(SupportsShouldProcess, DefaultParameterSetName = 'Update')]
param(
  [Parameter(Mandatory)][string]$InstallDir,
  [Parameter(Mandatory, ParameterSetName = 'New')][string]$SettingsFile,
  [Parameter(Mandatory, ParameterSetName = 'Adopt')][switch]$AdoptExisting
)

$ErrorActionPreference = 'Stop'
if (!$IsWindows) { throw 'This deployment requires Windows.' }
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\deployment.ps1"
$root = Split-Path -Parent $PSScriptRoot
$stage = "$InstallDir.staging"
$previous = "$InstallDir.previous"
$data = "$InstallDir-data"
$ownerFile = "$data\.pocket-install"
$envFile = "$InstallDir\.env"

foreach ($path in $InstallDir, $data, $stage, $previous) {
  Assert-LocalPath $path
  if ("$path\".StartsWith("$root\", 'OrdinalIgnoreCase') -or "$root\".StartsWith("$path\", 'OrdinalIgnoreCase')) {
    throw 'Deployment paths must not overlap the source.'
  }
}
if (![IO.Directory]::Exists([IO.Path]::GetDirectoryName($InstallDir))) { throw 'Create the trusted parent directory first.' }
if ((Test-Path -LiteralPath $stage) -or (Test-Path -LiteralPath $previous)) {
  throw 'Unresolved .staging or .previous directory. Inspect and recover it manually; see README.'
}
foreach ($name in 'NODE_OPTIONS', 'NODE_PATH', 'PORT', 'HOST', 'DATA_DIR', 'WEB_DIR', 'AZ_COMMAND',
    'ACCESS_CODE', 'ADO_ORG', 'ADO_PROJECT', 'ADO_PAT', 'TRUST_PROXY', 'DIRECTORY_ROOT', 'MENTION_ALIASES',
    'TRAFFIC_LOG', 'TRAFFIC_LOG_MAX_MB', 'LOG_LEVEL') {
  if ([Environment]::GetEnvironmentVariable($name)) { throw "Unset $name before deploying; use private settings." }
}
foreach ($tool in 'git', 'node', 'npm.cmd', 'az') { $null = Assert-Tool -Name $tool -Hint 'Install prerequisites first.' }
$commit = Get-ReleaseCommit
if ($SettingsFile) {
  if (Test-Path -LiteralPath $InstallDir) { throw 'First install requires an unused app path.' }
  $pending = "$data\.pocket-provisioning"
  $retry = Test-Path -LiteralPath $data
  if ($retry) {
    Get-TreeDigest $data -CheckOnly
    if (![IO.File]::Exists($pending) -or [IO.File]::ReadAllText($pending) -ne $InstallDir -or
        (Test-Path -LiteralPath $ownerFile)) { throw 'First install requires an unused data path.' }
  }
  $config = Get-DeploymentConfig $SettingsFile
} else {
  Get-TreeDigest $data -CheckOnly
  foreach ($key in 'access-code', 'session-key') {
    if (![IO.File]::Exists("$data\$key") -or ![IO.File]::ReadAllText("$data\$key").Trim()) {
      throw 'Missing or empty state. Restore the original data before deploying.'
    }
  }
  if (!$AdoptExisting -or (Test-Path -LiteralPath $ownerFile)) {
    if ([IO.File]::ReadAllText($ownerFile) -ne $InstallDir) { throw 'Data belongs to a different installation.' }
  }
  $digest = Get-TreeDigest $InstallDir -CheckOnly:$AdoptExisting -Legacy:$AdoptExisting
  if ((Test-Path -LiteralPath "$InstallDir\.git") -or (Test-Path -LiteralPath "$InstallDir\.data") -or
      [IO.File]::ReadAllText("$InstallDir\RELEASE").Trim() -cnotmatch '^[a-f0-9]{40}$' -or
      (Get-Content -LiteralPath "$InstallDir\package.json" -Raw | ConvertFrom-Json).name -cne 'pocket-devops' -or
      ![IO.File]::Exists("$InstallDir\packages\server\dist\index.js") -or
      ![IO.File]::Exists("$InstallDir\packages\web\dist\index.html")) {
    throw 'Not a standalone Pocket DevOps release.'
  }
  if ($AdoptExisting) {
    if (Test-Path -LiteralPath "$InstallDir\.pocket-release") { throw 'Already managed; omit -AdoptExisting.' }
  } elseif ($digest -cne [IO.File]::ReadAllText("$InstallDir\.pocket-release")) {
    throw 'Installed files have changed. Preserve and reconcile them before updating.'
  }
  $config = Get-DeploymentConfig $envFile
}
$port = $config.Port
$oldServer = Get-InstalledServer
if ($oldServer -and ($AdoptExisting -or $SettingsFile)) { throw 'Stop the legacy server first.' }
if (!$PSCmdlet.ShouldProcess($InstallDir, "Build, check and install main $commit on port $port")) { return }

New-PrivateDirectory $stage
$staged = $true
$retired = $false
$installed = $false
$healthy = $false
$stopping = $false
$failure = [OperationCanceledException]::new('Deployment interrupted.')
$newDigest = $null
try {
  $newDigest = Build-Release
  if ((Get-ReleaseCommit) -cne $commit) { throw 'Source changed during the build.' }
  if (!$SettingsFile -and $config.Text -cne [IO.File]::ReadAllText($envFile)) { throw 'Private settings changed during the build.' }
  if ($SettingsFile -and !$retry) {
    New-PrivateDirectory $data
    [IO.File]::WriteAllText($pending, $InstallDir)
  }
  Get-TreeDigest $data -CheckOnly
  if ((Get-InstalledServer).Id -ne $oldServer.Id) { throw 'Server changed during the build.' }
  $stopping = $true
  Stop-InstalledServer $oldServer
  if (!$SettingsFile) {
    Move-ReleaseDirectory $InstallDir $previous 'retire current install' -Legacy:$AdoptExisting
    $retired = $true
  }
  Move-ReleaseDirectory $stage $InstallDir 'promote staged release'
  $staged = $false
  $installed = $true
  Get-TreeDigest $InstallDir -CheckOnly
  Start-InstalledServer
  if ($SettingsFile) { [IO.File]::Move($pending, $ownerFile) }
  elseif ($AdoptExisting -and ![IO.File]::Exists($ownerFile)) { [IO.File]::WriteAllText($ownerFile, $InstallDir) }
  $healthy = $true
} catch {
  $failure = $_.Exception
  throw
} finally {
  if (!$healthy -and $stopping) {
    try {
      if ($installed) {
        Stop-InstalledServer (Get-InstalledServer)
        Move-ReleaseDirectory $InstallDir $stage 'set aside failed release'
        $staged = $true
      }
      if ($retired) { Move-ReleaseDirectory $previous $InstallDir 'restore previous install' -Legacy:$AdoptExisting }
      if ($oldServer -and $oldServer.HasExited) { Start-InstalledServer }
    } catch {
      throw [AggregateException]::new(
        'Automatic rollback incomplete. Preserve all folders, release locks and follow README recovery.',
        [Exception[]]@($failure, $_.Exception))
    }
  }
  if ($staged) {
    try {
      if ($newDigest) {
        if ((Get-TreeDigest $stage) -cne $newDigest -or [IO.File]::ReadAllText("$stage\.env") -cne $config.Text) {
          throw 'Staged release changed. Inspect .staging manually.'
        }
      } else {
        Remove-WorkspaceJunction $stage
        Get-TreeDigest $stage -CheckOnly
      }
      [IO.Directory]::Delete($stage, $true)
    } catch {
      throw [AggregateException]::new('Staging cleanup incomplete. Inspect .staging manually.',
        [Exception[]]@($failure, $_.Exception))
    }
  }
}

if ($retired -and !$AdoptExisting) {
  if ((Get-TreeDigest $previous) -cne $digest -or [IO.File]::ReadAllText("$previous\.env") -cne $config.Text -or
      [IO.File]::ReadAllText("$previous\.pocket-release") -cne $digest) {
    throw 'New release is healthy but retired files changed. Inspect .previous manually.'
  }
  [IO.Directory]::Delete($previous, $true)
}
[pscustomobject]@{ Release = $commit; LegacyRetained = [bool]$AdoptExisting }
