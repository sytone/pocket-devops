# Internal helpers for deploy.ps1 (PowerShell 7.4+, Windows).

function Invoke-SourceGit {
  $output = & git --no-optional-locks -C $root @args 2>$null
  if ($LASTEXITCODE -ne 0) { throw "git $($args[0]) failed; cannot verify or export the release." }
  return $output
}

function Get-ReleaseCommit {
  if ((Invoke-SourceGit rev-parse --show-toplevel).Replace('/', '\') -ne $root -or
      (Invoke-SourceGit symbolic-ref HEAD) -cne 'refs/heads/main' -or
      (Invoke-SourceGit status --porcelain --untracked-files=all)) {
    throw 'Deploy from a clean main checkout only.'
  }
  $commit = Invoke-SourceGit rev-parse --verify HEAD
  if ((Invoke-SourceGit remote) -ccontains 'origin') {
    $remote = Invoke-SourceGit ls-remote --exit-code origin refs/heads/main
    if ($remote -cne "$commit`trefs/heads/main") { throw 'HEAD does not match origin/main.' }
  }
  if ((Invoke-SourceGit ls-tree -r $commit) -notmatch '^100(644|755) blob ') {
    throw 'Links and submodules are not allowed in a release.'
  }
  return $commit
}

function Assert-LocalPath([string]$Path) {
  if ($Path -notmatch '^[A-Za-z]:\\[^\\]+' -or $Path -match '[<>"/|?*\[\]#]|[. ](\\|$)|\\$' -or
      $Path.Substring(2).Contains(':') -or [IO.Path]::GetFullPath($Path) -ne $Path) {
    throw 'Use a canonical absolute local path without wildcards, traversal or trailing separators.'
  }
  $part = [IO.Path]::GetPathRoot($Path)
  foreach ($name in $Path.Substring(3).Split('\')) {
    $part = [IO.Path]::Combine($part, $name)
    if (Test-Path -LiteralPath $part) {
      $item = Get-Item -LiteralPath $part -Force
      if ($item.Name -ne $name -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw 'Refusing an alias or reparse point in a deployment path.'
      }
    }
  }
}

function Move-ReleaseDirectory([string]$From, [string]$To, [string]$Step, [switch]$Legacy) {
  $timer = [Diagnostics.Stopwatch]::StartNew()
  $attempt = 0
  try {
    do {
      Assert-LocalPath $To
      Assert-LocalPath $From
      if ((Test-Path -LiteralPath $To) -or ![IO.Directory]::Exists($From)) {
        throw 'Expected an existing source directory and an absent destination.'
      }
      $created = [IO.Directory]::GetCreationTimeUtc($From)
      if (!$attempt) { $original = $created }
      if ($created -ne $original) { throw 'Source directory changed during retry.' }
      Get-TreeDigest $From -CheckOnly -Legacy:$Legacy
      $attempt++
      try {
        [IO.Directory]::Move($From, $To)
        return
      } catch {
        $cause = $_.Exception.GetBaseException()
        # Windows access denied, sharing violation and lock violation, respectively.
        if ($cause.HResult -notin 0x80070005, 0x80070020, 0x80070021 -or
            $attempt -ge 33 -or $timer.ElapsedMilliseconds -ge 8000) { throw }
        Start-Sleep -Milliseconds 250
      }
    } while ($true)
  } catch {
    throw [IO.IOException]::new("Move failed ($Step): $($_.Exception.GetBaseException().Message)", $_.Exception)
  }
}

function New-PrivateDirectory([string]$Path) {
  $acl = [Security.AccessControl.DirectorySecurity]::new()
  $acl.SetAccessRuleProtection($true, $false)
  $owner = [Security.Principal.WindowsIdentity]::GetCurrent().User
  $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new(
    $owner, 'FullControl', 'ContainerInherit, ObjectInherit', 'None', 'Allow'))
  $dir = New-Item -ItemType Directory -Path $Path -ErrorAction Stop
  Set-Acl -LiteralPath $dir.FullName -AclObject $acl
}

function Remove-WorkspaceJunction([string]$Path) {
  # npm's Windows junctions point at the build location. The server bundles workspace code.
  $scope = "$Path\node_modules\@pocket"
  Assert-LocalPath $scope
  foreach ($name in 'server', 'shared', 'web') {
    $link = Get-Item -LiteralPath "$scope\$name" -Force -ErrorAction SilentlyContinue
    if ($link -and $link.LinkType -eq 'Junction' -and $link.PSIsContainer) {
      [IO.Directory]::Delete($link.FullName)
    }
  }
}

function Get-TreeDigest([string]$Path, [switch]$CheckOnly, [switch]$Legacy) {
  # Enumerate one level at a time: inspect links before descending, including hidden entries.
  Assert-LocalPath $Path
  $dirs = [Collections.Generic.Stack[IO.DirectoryInfo]]::new()
  $dirs.Push([IO.DirectoryInfo]::new($Path))
  $entries = [Collections.Generic.List[string]]::new()
  while ($dirs.Count) {
    foreach ($item in $dirs.Pop().EnumerateFileSystemInfos()) {
      $relative = $item.FullName.Substring($Path.Length + 1)
      if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
        if ($Legacy -and $relative -match '^node_modules\\@pocket\\(server|shared|web)$' -and
            $item.LinkType -eq 'Junction') { continue }
        throw 'Unexpected link in the installation or data. Nothing will be recursively removed.'
      }
      if ($item -is [IO.DirectoryInfo]) {
        $dirs.Push($item)
        if (!$CheckOnly) { $entries.Add("$relative\") }
      } elseif (!$CheckOnly -and $relative -notin '.env', '.pocket-release') {
        $stream = $item.OpenRead()
        try { $hash = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($stream)) }
        finally { $stream.Dispose() }
        $entries.Add("$relative|$hash")
      }
    }
  }
  if (!$CheckOnly) {
    $entries.Sort([StringComparer]::Ordinal)
    $bytes = [Text.Encoding]::UTF8.GetBytes($entries -join "`n")
    return [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($bytes))
  }
}

function Get-DeploymentConfig([string]$File) {
  Assert-LocalPath $File
  $text = [IO.File]::ReadAllText($File)
  $parsed = & node -e @'
    const env = require('node:util').parseEnv(require('node:fs').readFileSync(process.argv[1], 'utf8'));
    if (Object.keys(env).some(key => key !== key.toUpperCase())) process.exit(1);
    const configured = !!(env.ADO_ORG?.trim() && env.ADO_PROJECT?.trim());
    const external = !!env.WEB_DIR || (env.AZ_COMMAND && !['az', 'az.cmd'].includes(env.AZ_COMMAND));
    console.log(JSON.stringify({ configured, external, port: env.PORT, dataDir: env.DATA_DIR }));
'@ $File 2>$null
  if ($LASTEXITCODE -ne 0) { throw 'Cannot parse private settings.' }
  $settings = $parsed | ConvertFrom-Json -AsHashtable
  if (!$settings.configured -or $settings.external) {
    throw 'Set ADO_ORG and ADO_PROJECT and use the built-in web directory and Azure CLI.'
  }
  if ($SettingsFile -and !$settings.Contains('dataDir')) {
    $text += "`r`nDATA_DIR=$data`r`n"
  } elseif ($settings.dataDir -ne $data) {
    throw 'DATA_DIR must point at the absolute <InstallDir>-data sibling. Migrate existing state first.'
  }
  $port = if ($settings.port) { [int]$settings.port } else {
    (Get-Content -LiteralPath "$root\packages\shared\defaults.json" -Raw | ConvertFrom-Json).port
  }
  if ($port -lt 1 -or $port -gt 65535) { throw 'Invalid deployment port.' }
  return @{ Text = $text; Port = $port }
}

function Get-InstalledServer([switch]$RequireListener) {
  $listeners = @(Get-NetTCPConnection -State Listen | Where-Object LocalPort -eq $port)
  $server = Get-RecordedProcess -PidFile "$data\server.pid" -ProcessNames 'node'
  if ($server) {
    $cmd = (Get-CimInstance -ClassName Win32_Process -Filter "ProcessId=$($server.Id)").CommandLine
    $entry = [regex]::Escape("$InstallDir\packages\server\dist\index.js")
    if ($cmd -notmatch "^(?:`"[^`"]+`"|\S+)\s+`"?$entry`"?\s*$") { $server = $null }
  }
  if ($listeners -and (!$server -or ($listeners.OwningProcess -ne $server.Id))) {
    throw 'Port occupied by an unverified process. Stop the correct instance manually.'
  }
  if ($RequireListener -and !$listeners) { throw 'No server listening on the configured port.' }
  return $server
}

function Stop-InstalledServer([Diagnostics.Process]$Server) {
  if ($Server -and !$Server.HasExited) {
    if ((Get-InstalledServer).Id -ne $Server.Id) { throw 'Server ownership changed; not stopping it.' }
    Stop-Process -Id $Server.Id -ErrorAction Stop
    if (!$Server.WaitForExit(10000)) { throw 'Server did not exit.' }
  }
}

function Start-InstalledServer {
  Push-Location
  try {
    & "$InstallDir\scripts\start.ps1" -Quiet *> $null
    $base = "http://127.0.0.1:$port"
    $homepage = Invoke-WebRequest -Uri "$base/" -TimeoutSec 5 -MaximumRedirection 0
    $session = Invoke-RestMethod -Uri "$base/api/session" -TimeoutSec 5 -MaximumRedirection 0
    $server = Get-InstalledServer -RequireListener
    if (!$server -or $server.HasExited -or !$homepage.Content.Contains('<div id="root">') -or
        $session.authenticated -isnot [bool] -or $session.authenticated) {
      throw 'Unexpected response.'
    }
  } catch {
    throw 'Server startup or local health check failed. Inspect the private server logs.'
  } finally {
    Pop-Location
  }
}

function Build-Release {
  $archive = "$stage\release.zip"
  Invoke-SourceGit archive --format=zip "--output=$archive" $commit
  [IO.Compression.ZipFile]::ExtractToDirectory($archive, $stage)
  [IO.File]::Delete($archive)
  foreach ($reserved in '.env', '.data', 'RELEASE', '.pocket-release', 'node_modules') {
    if (Test-Path -LiteralPath "$stage\$reserved") { throw 'Reserved deployment file in source.' }
  }
  Push-Location -LiteralPath $stage
  try {
    & npm.cmd ci --include=dev --ignore-scripts --no-audit --no-fund *> $null
    if ($LASTEXITCODE) { throw 'Staged npm ci failed.' }
    foreach ($scriptName in 'check', 'build') {
      & npm.cmd run $scriptName *> $null
      if ($LASTEXITCODE) { throw "Staged npm run $scriptName failed." }
    }
  } finally {
    Pop-Location
  }
  Remove-WorkspaceJunction $stage
  foreach ($entry in 'packages\server\dist\index.js', 'packages\web\dist\index.html') {
    if (![IO.File]::Exists("$stage\$entry")) { throw 'Missing build output.' }
  }
  [IO.File]::WriteAllText("$stage\RELEASE", "$commit`n")
  $digest = Get-TreeDigest $stage
  [IO.File]::WriteAllText("$stage\.pocket-release", $digest)
  [IO.File]::WriteAllText("$stage\.env", $config.Text)
  return $digest
}
