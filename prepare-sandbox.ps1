# Prepare a Windows Sandbox configuration. Never execute installers on the host.
$ErrorActionPreference = 'Stop'
$dir = New-Item -ItemType Directory -Path (Join-Path $PSScriptRoot ('.evidence-' + [guid]::NewGuid()))
$share = New-Item -ItemType Directory -Path (Join-Path $dir.FullName 'input')
foreach ($version in @('0.3.0','0.4.0')) {
    $file = "AbhiForge-$version-x64-Setup.exe"
    Copy-Item -LiteralPath "$PSScriptRoot/release/$file" -Destination $share.FullName
}
$test = @'
$ErrorActionPreference = 'Stop'
if ($env:USERNAME -ne 'WDAGUtilityAccount' -or $PSScriptRoot -ne 'C:\ForgeInput') {
    throw 'Run only inside a fresh Windows Sandbox'
}
$target = Join-Path $env:LOCALAPPDATA 'Programs\AbhiForge'
if (Test-Path -LiteralPath $target) { throw 'Expected empty install destination' }
function Invoke-Setup([string]$exe,[string[]]$arguments) {
    $process = Start-Process -FilePath $exe -ArgumentList $arguments -WindowStyle Hidden -PassThru
    if (!$process.WaitForExit(180000) -or $process.ExitCode -ne 0) { throw 'Setup failed or timed out' }
}
function Wait-ForCondition([scriptblock]$check) {
    for ($i=0; $i -lt 60; $i++) {
        if (& $check) { return }
        Start-Sleep -Seconds 1
    }
    throw 'Timed out waiting for expected application state'
}
$app = Join-Path $target 'AbhiForge.exe'
$profile = Join-Path $env:TEMP 'ForgeSmoke'
foreach ($version in @('0.3.0','0.4.0')) {
    Invoke-Setup "$PSScriptRoot\AbhiForge-$version-x64-Setup.exe" @('/S',"/D=$target")
    Wait-ForCondition { (Test-Path -LiteralPath $app) -and (Get-Item -LiteralPath $app).VersionInfo.FileVersion -eq $version }
    $desktop = Start-Process -FilePath $app -ArgumentList "--user-data-dir=$profile" -PassThru
    Wait-ForCondition { $desktop.Refresh(); $desktop.MainWindowHandle -ne 0 -and (Test-Path "$profile\sessions.sqlite") }
    if (!$desktop.CloseMainWindow() -or !$desktop.WaitForExit(30000)) { throw 'App did not close normally' }
    Write-Host "Passed setup and startup $version"
}
Invoke-Setup "$target\Uninstall AbhiForge.exe" @('/S')
Wait-ForCondition { !(Test-Path -LiteralPath $app) }
if (!(Test-Path "$profile\sessions.sqlite")) { throw 'Test history missing' }
Write-Host 'Passed uninstall and external profile retention'
'@
Set-Content -Encoding UTF8 -LiteralPath "$share/smoke.ps1" -Value $test
$escaped = [Security.SecurityElement]::Escape($share.FullName)
$config = @"
<Configuration>
  <Networking>Disable</Networking>
  <ClipboardRedirection>Disable</ClipboardRedirection>
  <MappedFolders><MappedFolder>
    <HostFolder>$escaped</HostFolder>
    <SandboxFolder>C:\ForgeInput</SandboxFolder>
    <ReadOnly>true</ReadOnly>
  </MappedFolder></MappedFolders>
  <LogonCommand><Command>powershell.exe -NoProfile -NoExit -File C:\ForgeInput\smoke.ps1</Command></LogonCommand>
</Configuration>
"@
[xml]$config | Out-Null
[scriptblock]::Create($test) | Out-Null
Set-Content -Encoding UTF8 -LiteralPath "$dir/AbhiForge.wsb" -Value $config
Write-Output "$dir/AbhiForge.wsb"
