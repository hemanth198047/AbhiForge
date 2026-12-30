param(
    [switch]$LocalBuild,
    [ValidatePattern('^phase[0-9]+$')][string]$Phase,
    [ValidatePattern('^[A-Fa-f0-9]{64}$')][string]$SignerSha256
)
$ErrorActionPreference = 'Stop'
$version = (Get-Content -Raw -LiteralPath "$PSScriptRoot/package.json" | ConvertFrom-Json).version
if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'Expected a stable release version' }
$name = "AbhiForge-$version-x64-Setup.exe"
$folder = Join-Path $PSScriptRoot release
if ($Phase) { $folder = Join-Path $folder $Phase }
$setup = Get-Item -LiteralPath (Join-Path $folder $name)
$desktop = Get-Item -LiteralPath "$folder/win-unpacked/AbhiForge.exe"
foreach ($item in @($setup,$desktop)) {
    if ($item -isnot [System.IO.FileInfo] -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw 'Expected regular release files'
    }
    $meta = $item.VersionInfo
    $description = if ($item.Name -eq $name) { 'Local-first engineering workspace' } else { 'AbhiForge' }
    if ($meta.ProductName -cne 'AbhiForge' -or $meta.FileDescription -cne $description -or
        $meta.ProductVersion -notin @($version,"$version.0") -or
        $meta.FileVersion -notin @($version,"$version.0")) {
        throw "Unexpected product, executable type or version in $($item.Name)"
    }
}
# NSIS can use a 32-bit bootstrapper. Check the desktop PE machine type.
$reader = [IO.BinaryReader]::new($desktop.OpenRead())
try {
    if ($reader.ReadUInt16() -ne 0x5A4D) { throw 'Missing executable header' }
    $reader.BaseStream.Position = 0x3C
    $offset = $reader.ReadUInt32()
    $reader.BaseStream.Position = $offset
    if ($reader.ReadUInt32() -ne 0x4550 -or $reader.ReadUInt16() -ne 0x8664) {
        throw 'Expected Windows x64 desktop executable'
    }
} finally { $reader.Dispose() }
$lines = Get-Content -LiteralPath "$folder/latest.yml"
$sha = [Security.Cryptography.SHA512]::Create()
$stream = $setup.OpenRead()
try {
    $digest = [Convert]::ToBase64String($sha.ComputeHash($stream))
} finally {
    $stream.Dispose()
    $sha.Dispose()
}
# Require the single-artifact format emitted by this project's NSIS build.
$expected = @("version: $version", 'files:', "  - url: $name", "    sha512: $digest",
              "    size: $($setup.Length)", "path: $name", "sha512: $digest")
if ($lines.Count -ne 8 -or $lines[7] -cnotmatch "^releaseDate: '[0-9T:.Z-]+'$" -or
    ($lines[0..6] -join "`n") -cne ($expected -join "`n")) {
    throw 'Installer and latest.yml disagree or metadata format changed'
}
Write-Output "$name matches build metadata ($($setup.Length) bytes)"
foreach ($file in @($setup, $desktop)) {
    $signature = Get-AuthenticodeSignature -LiteralPath $file.FullName
    Write-Output "$($file.Name) Authenticode $($signature.Status)"
    if ($LocalBuild -and $signature.Status -eq 'NotSigned' -and !$SignerSha256) {
        Write-Warning 'Unsigned local test artifact only'
        continue
    }
    if ($signature.Status -ne 'Valid' -or !$signature.TimeStamperCertificate) {
        throw 'A valid timestamped Authenticode signature is required'
    }
    $hash = [Security.Cryptography.SHA256]::Create()
    try {
        $pin = [BitConverter]::ToString($hash.ComputeHash($signature.SignerCertificate.RawData)).Replace('-', '')
    } finally { $hash.Dispose() }
    if (!$SignerSha256 -or $pin -ne $SignerSha256) { throw 'Missing or mismatched trusted signer SHA-256' }
}
