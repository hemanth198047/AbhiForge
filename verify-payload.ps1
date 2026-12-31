param([ValidatePattern('^phase[0-9]+$')][string]$Phase='phase62',[switch]$Prior)
$ErrorActionPreference='Stop'
$zip=Join-Path $env:ProgramFiles '7-Zip\7z.exe'
$root=Join-Path $PSScriptRoot "release/$Phase"
$version=(Get-Content -Raw "$PSScriptRoot/package.json" | ConvertFrom-Json).version
if ($Prior) { $root=Join-Path $PSScriptRoot 'release'; $version='0.5.0' }
$setup=Join-Path $root "AbhiForge-$version-x64-Setup.exe"
if ((Get-Content -Raw -LiteralPath "$setup.sha256").Trim() -cne "$((Get-FileHash -LiteralPath $setup).Hash)  $(Split-Path $setup -Leaf)") { throw 'Installer checksum mismatch' }
$work=(New-Item -ItemType Directory -Path (Join-Path $PSScriptRoot ('.evidence-payload-'+[guid]::NewGuid()))).FullName
# Inspect a locally built NSIS payload without invoking setup or its uninstaller.
& $zip e -bd -bso0 "-o$work" $setup '$PLUGINSDIR\app-64.7z'
if ($LASTEXITCODE -or !(Test-Path "$work/app-64.7z")) { throw 'Missing NSIS application archive' }
& $zip x -bd -bso0 "-o$work/payload" "$work/app-64.7z"
if ($LASTEXITCODE) { throw 'Application extraction failed' }
function Get-PayloadManifest([string]$Folder) {
    Get-ChildItem -LiteralPath $Folder -File -Force -Recurse | ForEach-Object {
        if ($_.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Unexpected payload link' }
        $name=$_.FullName.Substring($Folder.Length+1)
        "$name $((Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash)"
    }
}
$expected=@(Get-PayloadManifest "$root\win-unpacked")
$actual=@(Get-PayloadManifest "$work\payload")
if (!$expected.Count -or (Compare-Object $expected $actual -CaseSensitive)) { throw 'NSIS payload differs from the packaged desktop' }
Write-Output "Verified $($actual.Count) files in the installer payload against win-unpacked"
