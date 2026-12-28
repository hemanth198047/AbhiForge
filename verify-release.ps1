param(
    [switch]$LocalBuild,
    [ValidatePattern('^[A-Fa-f0-9]{64}$')][string]$SignerSha256
)
$ErrorActionPreference = 'Stop'
$version = (Get-Content -Raw -LiteralPath "$PSScriptRoot/package.json" | ConvertFrom-Json).version
if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'Expected a stable release version' }
$name = "AbhiForge-$version-x64-Setup.exe"
$folder = Join-Path $PSScriptRoot release
$setup = Get-Item -LiteralPath (Join-Path $folder $name)
$desktop = Get-Item -LiteralPath "$folder/win-unpacked/AbhiForge.exe"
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
