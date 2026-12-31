# Prepare a Windows Sandbox configuration. Never execute installers on the host.
param(
    [ValidatePattern('^phase[0-9]+$')][string]$Phase='phase62',
    [ValidatePattern('^phase[0-9]+$')][string]$PriorPhase,
    [ValidatePattern('^[a-fA-F0-9]{64}$')][string]$SignerSha256
)
$ErrorActionPreference = 'Stop'
$dir = New-Item -ItemType Directory -Path (Join-Path $PSScriptRoot ('.evidence-' + [guid]::NewGuid()))
$share = New-Item -ItemType Directory -Path (Join-Path $dir.FullName 'input')
foreach ($version in @('0.5.0','0.7.0')) {
    $file = "AbhiForge-$version-x64-Setup.exe"
    $folder = if ($version -eq '0.7.0') { "$PSScriptRoot/release/$Phase" } elseif ($PriorPhase) { "$PSScriptRoot/release/$PriorPhase" } else { "$PSScriptRoot/release" }
    $digest = (Get-Content -Raw -LiteralPath "$folder/$file.sha256").Trim()
    Copy-Item -LiteralPath "$folder/$file" -Destination $share.FullName
    $actual = (Get-FileHash -LiteralPath "$share/$file" -Algorithm SHA256).Hash
    if ($digest -cne "$actual  $file") { throw "Installer checksum mismatch for $version" }
    Set-Content -LiteralPath "$share/$file.sha256" -Encoding ASCII -Value $digest
}
if ($SignerSha256) {
    & "$PSScriptRoot/verify-release.ps1" -Phase $Phase -SignerSha256 $SignerSha256
    $old = if ($PriorPhase) { "$PSScriptRoot/release/$PriorPhase" } else { "$PSScriptRoot/release" }
    & "$PSScriptRoot/update-windows.ps1" -InstalledExe "$old/win-unpacked/AbhiForge.exe" -Installer "$share/AbhiForge-0.7.0-x64-Setup.exe" -SignerSha256 $SignerSha256
    Set-Content -LiteralPath "$share/signer.txt" -Value $SignerSha256 -Encoding ASCII
}
$probe = @'
const {DatabaseSync}=require('node:sqlite')
const db=new DatabaseSync(process.argv[2])
if(process.argv[3]==='seed')db.exec("CREATE TABLE sandbox_marker(id TEXT); INSERT INTO sandbox_marker VALUES('profile-05')")
if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||db.prepare('SELECT id FROM sandbox_marker').get().id!=='profile-05')throw Error('Profile lost')
db.close()
'@
Set-Content -LiteralPath "$share/probe.cjs" -Value $probe -Encoding ASCII
$test = @'
param([switch]$InterruptUpgrade,[switch]$CleanInstall)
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
function Assert-Publisher([string]$file) {
    if (!(Test-Path "$PSScriptRoot\signer.txt")) { return }
    $signature = Get-AuthenticodeSignature -LiteralPath $file
    if ($signature.Status -ne 'Valid' -or !$signature.TimeStamperCertificate) { throw 'Missing trusted timestamped signature' }
    $sha = [Security.Cryptography.SHA256]::Create()
    try { $actual = [BitConverter]::ToString($sha.ComputeHash($signature.SignerCertificate.RawData)).Replace('-','') }
    finally { $sha.Dispose() }
    if ($actual -ne (Get-Content -Raw "$PSScriptRoot\signer.txt").Trim()) { throw 'Unexpected publisher' }
}
foreach ($version in @('0.5.0','0.7.0')) { Assert-Publisher "$PSScriptRoot\AbhiForge-$version-x64-Setup.exe" }
$profile = Join-Path $env:TEMP 'ForgeSmoke'
$backup = Join-Path $env:TEMP 'ForgePreUpgrade'
$restored = Join-Path $env:TEMP 'ForgeRollback'
foreach ($path in @($profile,$backup,$restored)) {
    if (Test-Path -LiteralPath $path) { throw 'Expected fresh test profile paths' }
}
function Test-DesktopVersion([string]$version,[string]$userData) {
    $name = "AbhiForge-$version-x64-Setup.exe"
    $actual = (Get-FileHash -LiteralPath "$PSScriptRoot\$name" -Algorithm SHA256).Hash
    if ((Get-Content -Raw -LiteralPath "$PSScriptRoot\$name.sha256").Trim() -cne "$actual  $name") {
        throw "Guest installer checksum mismatch for $version"
    }
    Invoke-Setup "$PSScriptRoot\$name" @('/S',"/D=$target")
    Wait-ForCondition { (Test-Path -LiteralPath $app) -and (Get-Item -LiteralPath $app).VersionInfo.FileVersion -in @($version,"$version.0") }
    Assert-Publisher $app
    if ($version -eq '0.7.0') {
        foreach ($notice in @('runtime','renderer')) {
            if (!(Get-Item "$target\resources\$notice-notices.txt").Length) { throw 'Missing packaged notices' }
        }
    }
    $desktop = Start-Process -FilePath $app -ArgumentList "--user-data-dir=`"$userData`"" -PassThru
    Wait-ForCondition { $desktop.Refresh(); $desktop.MainWindowHandle -ne 0 -and (Test-Path "$userData\sessions.sqlite") }
    if (!$desktop.CloseMainWindow() -or !$desktop.WaitForExit(30000)) { throw 'App did not close normally' }
    $mode = if (($CleanInstall -or $version -eq '0.5.0') -and $userData -eq $profile) { 'seed' } else { 'verify' }
    $env:ELECTRON_RUN_AS_NODE='1'
    try { Invoke-Setup $app @('C:\ForgeInput\probe.cjs',"`"$userData\sessions.sqlite`"",$mode) }
    finally { Remove-Item Env:ELECTRON_RUN_AS_NODE }
    Write-Host "Passed setup and startup $version"
}
if ($CleanInstall) {
    Test-DesktopVersion '0.7.0' $profile
    $hash = (Get-FileHash "$profile\sessions.sqlite").Hash
    Invoke-Setup "$target\Uninstall AbhiForge.exe" @('/S')
    Wait-ForCondition { !(Test-Path -LiteralPath $app) }
    if ((Get-FileHash "$profile\sessions.sqlite").Hash -ne $hash) { throw 'Uninstall altered the profile' }
    Write-Host 'Passed clean installation, startup and uninstall'
    return
}
Test-DesktopVersion '0.5.0' $profile
Copy-Item -LiteralPath $profile -Destination $backup -Recurse
$before = (Get-FileHash -LiteralPath "$backup\sessions.sqlite").Hash
if ($InterruptUpgrade) {
    $name = 'AbhiForge-0.7.0-x64-Setup.exe'
    $setup = Join-Path $PSScriptRoot $name
    $actual = (Get-FileHash -LiteralPath $setup -Algorithm SHA256).Hash
    if ((Get-Content -Raw -LiteralPath "$setup.sha256").Trim() -cne "$actual  $name") {
        throw 'Interrupted upgrade installer mismatch'
    }
    $old = (Get-Item -LiteralPath $app).LastWriteTimeUtc
    $process = Start-Process -FilePath $setup -ArgumentList @('/S',"/D=$target") -WindowStyle Hidden -PassThru
    $deadline = [DateTime]::UtcNow.AddMinutes(2)
    while (!$process.HasExited -and [DateTime]::UtcNow -lt $deadline) {
        $current = Get-Item -LiteralPath $app -ErrorAction SilentlyContinue
        if (!$current -or $current.LastWriteTimeUtc -ne $old) { break }
        Start-Sleep -Milliseconds 25
    }
    if ($process.HasExited -or [DateTime]::UtcNow -ge $deadline) { throw 'No observable interruption window' }
    $process.Kill()
    if (!$process.WaitForExit(10000) -or $process.ExitCode -eq 0) { throw 'Interruption not confirmed' }
    if ((Get-FileHash -LiteralPath "$profile\sessions.sqlite").Hash -ne $before) { throw 'Interrupted upgrade changed history' }
    Write-Host 'Interrupted upgrade. Retrying the verified installer.'
}
Test-DesktopVersion '0.7.0' $profile
$upgraded = (Get-FileHash "$profile\sessions.sqlite").Hash
Invoke-Setup "$target\Uninstall AbhiForge.exe" @('/S')
Wait-ForCondition { !(Test-Path -LiteralPath $app) }
if ((Get-FileHash "$profile\sessions.sqlite").Hash -ne $upgraded) { throw 'Uninstall altered the upgraded profile' }
Write-Host 'Passed uninstall and external profile retention'
Copy-Item -LiteralPath $backup -Destination $restored -Recurse
if ((Get-FileHash -LiteralPath "$restored\sessions.sqlite").Hash -ne $before) { throw 'Restored database differs from backup' }
Test-DesktopVersion '0.5.0' $restored
Invoke-Setup "$target\Uninstall AbhiForge.exe" @('/S')
Wait-ForCondition { !(Test-Path -LiteralPath $app) }
Write-Host 'Passed rollback startup from a pre-upgrade profile copy'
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
$recovery = $config.Replace('smoke.ps1</Command>', 'smoke.ps1 -InterruptUpgrade</Command>')
[xml]$recovery | Out-Null
Set-Content -Encoding UTF8 -LiteralPath "$dir/InterruptedUpgrade.wsb" -Value $recovery
Write-Output "$dir/InterruptedUpgrade.wsb"
$clean = $config.Replace('smoke.ps1</Command>', 'smoke.ps1 -CleanInstall</Command>')
[xml]$clean | Out-Null
Set-Content -Encoding UTF8 -LiteralPath "$dir/CleanInstall.wsb" -Value $clean
Write-Output "$dir/CleanInstall.wsb"
