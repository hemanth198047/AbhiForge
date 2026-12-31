param(
    [Parameter(Mandatory)][ValidatePattern('^phase[0-9]+$')][string]$Phase,
    [Parameter(Mandatory)][ValidatePattern('^[A-Fa-f0-9]{64}$')][string]$SignerSha256,
    [Parameter(Mandatory)][string]$BaseHttpsUrl
)
$ErrorActionPreference = 'Stop'
if ($BaseHttpsUrl -notmatch '^https://') { throw 'BaseHttpsUrl must use https://' }
& "$PSScriptRoot\..\verify-release.ps1" -Phase $Phase -SignerSha256 $SignerSha256
$version = (Get-Content -Raw -LiteralPath "$PSScriptRoot\..\package.json" | ConvertFrom-Json).version
$name = "AbhiForge-$version-x64-Setup.exe"
$folder = Join-Path "$PSScriptRoot\..\release" $Phase
$setup = Get-Item -LiteralPath (Join-Path $folder $name)
$sha = [Security.Cryptography.SHA512]::Create()
$stream = $setup.OpenRead()
try {
    $digest = [Convert]::ToBase64String($sha.ComputeHash($stream))
} finally {
    $stream.Dispose()
    $sha.Dispose()
}
$manifest = [ordered]@{
    version = $version
    url = ($BaseHttpsUrl.TrimEnd('/') + '/' + $name)
    sha512 = $digest
    size = $setup.Length
    signerSha256 = $SignerSha256.ToLowerInvariant()
    signed = $true
    generatedAt = (Get-Date).ToUniversalTime().ToString('o')
}
$out = Join-Path $folder 'update-feed.json'
$manifest | ConvertTo-Json | Set-Content -LiteralPath $out -Encoding utf8
Write-Output "Generated signed update feed manifest at $out"
