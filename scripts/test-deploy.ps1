#requires -Version 7.4
<#
.SYNOPSIS
  Exercise deployment and recovery with a disposable offline Windows fixture.
.DESCRIPTION
  Uses local Git, npm workspaces and a loopback Node process. No tunnel or Azure DevOps calls.
.EXAMPLE
  .\scripts\test-deploy.ps1
  Run the transaction tests without installing the real application.
.OUTPUTS
  A pass message, or a terminating error.
.NOTES
  The test owns only the temporary directory it creates.
#>
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\deployment.ps1"
. "$PSScriptRoot\common.ps1"
$box = [IO.Directory]::CreateTempSubdirectory('pocket-test-').FullName
$originalLocation = Get-Location
$source = "$box\source"
$InstallDir = "$box\installed app"
$data = "$InstallDir-data"
$settings = "$box\private.env"
$deploy = "$source\scripts\deploy.ps1"
$listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, 0)
$listener.Start()
$port = $listener.LocalEndpoint.Port
$listener.Stop()

function Save-Fixture {
  git -C $source -c core.autocrlf=false add --all
  if ($LASTEXITCODE) { throw 'Fixture staging failed.' }
  git -C $source -c user.name=Fixture -c user.email=test@example.invalid commit --quiet -m fixture
  if ($LASTEXITCODE) { throw 'Fixture commit failed.' }
}

function Assert-Rejected([scriptblock]$Action, [string]$Pattern) {
  try { & $Action }
  catch {
    if ($_.Exception.Message -notmatch $Pattern) { throw }
    return
  }
  throw "Expected rejection: $Pattern"
}

function Assert-Running([string]$Commit) {
  if (!(Get-InstalledServer -RequireListener) -or
      [IO.File]::ReadAllText("$InstallDir\RELEASE").Trim() -cne $Commit -or
      !(Invoke-WebRequest -Uri "http://127.0.0.1:$port/").Content.Contains('id="root"')) {
    throw 'Expected the verified release to be serving.'
  }
  Get-TreeDigest $InstallDir -CheckOnly
}

function Test-TransientLock {
  $from = [IO.Directory]::CreateDirectory("$box\locked").FullName
  $to = "$box\promoted"
  $handle = [IO.File]::Open("$from\RELEASE", 'CreateNew', 'Write', 'Read')
  # Release a real lock only after the first failed rename, not on a timing-sensitive timer.
  function Start-Sleep([int]$Milliseconds) {
    if (!$handle.CanWrite) { throw 'Unexpected second retry.' }
    $handle.Dispose()
    Microsoft.PowerShell.Utility\Start-Sleep -Milliseconds $Milliseconds
  }
  try {
    Move-ReleaseDirectory $from $to 'promote test release'
    if ($handle.CanWrite -or ![IO.File]::Exists("$to\RELEASE") -or [IO.Directory]::Exists($from)) {
      throw 'The temporary lock did not force a successful retry.'
    }
    $null = [IO.Directory]::CreateDirectory($from)
    Assert-Rejected { Move-ReleaseDirectory $from $to 'occupied destination' } 'absent destination'
  } finally { $handle.Dispose() }
}

function Test-CapturedDeployment([switch]$Files) {
  $shell = (Get-Command pwsh).Source
  if ($Files) {
    $out = "$box\deploy.stdout"
    $err = "$box\deploy.stderr"
    $arguments = '-NoProfile', '-File', "`"$deploy`"", '-InstallDir', "`"$InstallDir`"", '-SettingsFile', "`"$settings`""
    $child = Start-Process -FilePath $shell -ArgumentList $arguments -WindowStyle Hidden -PassThru `
      -RedirectStandardOutput $out -RedirectStandardError $err
  } else {
    $info = [Diagnostics.ProcessStartInfo]::new($shell)
    $info.UseShellExecute = $false
    $info.RedirectStandardOutput = $true
    $info.RedirectStandardError = $true
    foreach ($arg in '-NoProfile', '-File', $deploy, '-InstallDir', $InstallDir) { $info.ArgumentList.Add($arg) }
    $child = [Diagnostics.Process]::Start($info)
    $stdout = $child.StandardOutput.ReadToEndAsync()
    $stderr = $child.StandardError.ReadToEndAsync()
  }
  try {
    if (!$child.WaitForExit(60000)) {
      Stop-Process -Id $child.Id
      throw 'Captured deployment timed out.'
    }
    if ($child.ExitCode -ne 0) { throw 'Captured deployment failed.' }
    if (!$Files -and ![Threading.Tasks.Task]::WaitAll([Threading.Tasks.Task[]]@($stdout, $stderr), 3000)) {
      throw 'Server kept the deployment output pipe open.'
    }
  } finally { $child.Dispose() }
  if ($Files) {
    [IO.File]::Delete($out)
    [IO.File]::Delete($err)
  }
  Assert-Running (git -C $source rev-parse HEAD)
  $null = Invoke-WebRequest -Uri "http://127.0.0.1:$port/log-after-exit" -TimeoutSec 3
  if ((Get-Content -LiteralPath "$data\server.log" -Raw) -notmatch 'fixture stdout' -or
      (Get-Content -LiteralPath "$data\server.err.log" -Raw) -notmatch 'fixture stderr') {
    throw 'Server logs did not survive deployment exit.'
  }
}

try {
  Test-TransientLock
  git init --quiet -b main $source
  if ($LASTEXITCODE) { throw 'Fixture init failed.' }
  $null = New-Item -ItemType Directory -Path "$source\scripts", "$source\packages\web\dist", "$source\packages\server\dist"
  foreach ($file in 'deploy.ps1', 'deployment.ps1', 'start.ps1', 'start-server.mjs', 'common.ps1', 'settings.mjs') {
    Copy-Item -LiteralPath "$PSScriptRoot\$file" -Destination "$source\scripts"
  }
  foreach ($name in 'server', 'web', 'shared') {
    $null = [IO.Directory]::CreateDirectory("$source\packages\$name")
    Set-Content -LiteralPath "$source\packages\$name\package.json" -Value "{`"name`":`"@pocket/$name`",`"version`":`"1.0.0`"}"
  }
  Set-Content -LiteralPath "$source\packages\shared\defaults.json" -Value '{}'
  Set-Content -LiteralPath "$source\package.json" -Value @'
{"name":"pocket-devops","workspaces":["packages/*"],"scripts":{"check":"node -v","build":"node -v"}}
'@
  $page = "$source\packages\web\dist\index.html"
  Set-Content -LiteralPath $page -Value 'bad page'
  Set-Content -LiteralPath "$source\packages\server\dist\index.js" -Value @'
const fs = require('node:fs');
process.loadEnvFile();
for (const file of ['access-code','session-key']) {
  const path = require('node:path').join(process.env.DATA_DIR, file);
  if (!fs.existsSync(path)) fs.writeFileSync(path, 'fixture');
}
require('node:http').createServer((req, res) => {
  if (req.url === '/log-after-exit') {
    console.log('fixture stdout');
    console.error('fixture stderr');
  }
  if (req.url === '/') {
    res.setHeader('content-type','text/html');
    return res.end(fs.readFileSync('packages/web/dist/index.html'));
  }
  res.setHeader('content-type','application/json');
  res.end('{"authenticated":false}');
}).listen(Number(process.env.PORT),'127.0.0.1');
'@
  Set-Content -LiteralPath $settings -Value "ADO_ORG=example`nADO_PROJECT=Sample`nHOST=127.0.0.1`nPORT=$port"
  Push-Location -LiteralPath $source
  try {
    npm.cmd install --offline --package-lock-only --ignore-scripts --no-audit --no-fund *> $null
    if ($LASTEXITCODE) { throw 'Offline fixture setup failed.' }
  } finally { Pop-Location }
  Save-Fixture
  $first = { & $deploy -InstallDir $InstallDir -SettingsFile $settings }
  & $deploy -InstallDir $InstallDir -SettingsFile $settings -WhatIf
  if ((Test-Path -LiteralPath $InstallDir) -or (Test-Path -LiteralPath $data)) { throw 'Preview wrote files.' }
  git -C $source remote add origin "$box\absent"
  Assert-Rejected $first 'ls-remote failed'
  git -C $source remote set-url origin $source
  & $deploy -InstallDir $InstallDir -SettingsFile $settings -WhatIf
  git -C $source remote remove origin
  Set-Content -LiteralPath "$source\untracked.txt" -Value 'do not export'
  Assert-Rejected $first 'clean main'
  [IO.File]::Delete("$source\untracked.txt")
  Assert-Rejected { & $deploy -InstallDir "$box\..\outside" -WhatIf } 'canonical'
  $null = New-Item -ItemType Directory -Path $data
  Assert-Rejected $first 'unused data'
  [IO.Directory]::Delete($data)
  Assert-Rejected $first 'health check failed'
  Set-Content -LiteralPath $page -Value '<div id="root"></div>'
  Save-Fixture
  Test-CapturedDeployment -Files
  $good = git -C $source rev-parse HEAD
  $null = New-Item -ItemType Junction -Path "$InstallDir.staging" -Target $source
  Assert-Rejected { & $deploy -InstallDir $InstallDir } 'reparse point'
  [IO.Directory]::Delete("$InstallDir.staging")
  $null = New-Item -ItemType Junction -Path "$InstallDir\foreign" -Target $source
  Assert-Rejected { & $deploy -InstallDir $InstallDir } 'Unexpected link'
  [IO.Directory]::Delete("$InstallDir\foreign")
  Set-Content -LiteralPath "$InstallDir\personal.txt" -Value 'preserve'
  Assert-Rejected { & $deploy -InstallDir $InstallDir } 'Installed files have changed'
  [IO.File]::Delete("$InstallDir\personal.txt")
  Set-Content -LiteralPath "$data\traffic-example" -Value 'preserve'
  Test-CapturedDeployment
  $lock = [IO.File]::Open("$InstallDir\RELEASE", 'Open', 'Read', 'Read')
  try {
    $null = & $deploy -InstallDir $InstallDir
    throw 'A permanently locked release was replaced.'
  } catch {
    if ($_.Exception.Message -notmatch 'Move failed \(retire current install\)' -or
        $_.Exception.GetBaseException().HResult -notin 0x80070005, 0x80070020, 0x80070021) { throw }
  } finally { $lock.Dispose() }
  Assert-Running $good
  Set-Content -LiteralPath $page -Value 'broken update'
  Save-Fixture
  Assert-Rejected { & $deploy -InstallDir $InstallDir } 'health check failed'
  Assert-Running $good
  if ((Get-Content -LiteralPath "$data\traffic-example") -ne 'preserve' -or
      (Test-Path -LiteralPath "$InstallDir.previous") -or (Test-Path -LiteralPath "$InstallDir.staging")) {
    throw 'State or cleanup invariant failed.'
  }
  Stop-InstalledServer (Get-InstalledServer)
  [IO.File]::Delete("$InstallDir\.pocket-release")
  [IO.File]::Delete("$data\.pocket-install")
  $null = New-Item -ItemType Junction -Path "$InstallDir\node_modules\@pocket\web" -Target $source
  $adopt = { & $deploy -InstallDir $InstallDir -AdoptExisting }
  Assert-Rejected $adopt 'health check failed'
  if ([IO.File]::ReadAllText("$InstallDir\RELEASE").Trim() -cne $good) { throw 'Lost the legacy release.' }
  Set-Content -LiteralPath $page -Value '<div id="root"></div>'
  Save-Fixture
  $null = & $adopt
  Assert-Running (git -C $source rev-parse HEAD)
  Assert-Rejected { & $deploy -InstallDir $InstallDir } 'Unresolved'
  [IO.Directory]::Delete("$InstallDir.previous\node_modules\@pocket\web")
  if (![IO.File]::Exists($deploy)) { throw 'Legacy junction target was damaged.' }
  $good = git -C $source rev-parse HEAD
  [IO.Directory]::Move($source, "$box\offline")
  Stop-InstalledServer (Get-InstalledServer)
  & "$InstallDir\scripts\start.ps1" -Quiet *> $null
  Assert-Running $good
  'Deployment transaction tests passed.'
} finally {
  Set-Location -LiteralPath $originalLocation.Path
  Stop-InstalledServer (Get-InstalledServer)
  Get-TreeDigest $box -CheckOnly
  Remove-Item -LiteralPath $box -Recurse -Force
}
