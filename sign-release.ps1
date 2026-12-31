[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidatePattern('^[a-fA-F0-9]{64}$')][string]$SignerSha256,
    [ValidatePattern('^phase[0-9]+$')][string]$Phase,
    [switch]$Build
)
$ErrorActionPreference = 'Stop'
# Use the certificate store. Only public certificate identifiers reach the builder.
$sha = [Security.Cryptography.SHA256]::Create()
try {
    $matchesFound = @(Get-ChildItem Cert:\CurrentUser\My,Cert:\LocalMachine\My -CodeSigningCert |
        Where-Object {
            $_.HasPrivateKey -and $_.NotBefore -le (Get-Date) -and $_.NotAfter -gt (Get-Date) -and
            [BitConverter]::ToString($sha.ComputeHash($_.RawData)).Replace('-','') -eq $SignerSha256
        })
} finally { $sha.Dispose() }
if ($matchesFound.Count -ne 1) { throw 'Expected one current pinned code-signing certificate with a private key' }
$cert = $matchesFound[0]
if (!$cert.Verify()) { throw 'Code signing certificate chain verification failed' }
Write-Output 'Trusted signing identity matched the supplied pin.'
if (!$Build) { return }
if (!$Phase -or (Test-Path -LiteralPath "$PSScriptRoot/release/$Phase")) { throw 'Specify a new release phase for signing' }
if ($env:CSC_LINK -or $env:WIN_CSC_LINK) { throw 'Conflicting signing configuration. Use certificate store selection only.' }
Push-Location $PSScriptRoot
try {
    npm.cmd run build
    if ($LASTEXITCODE) { throw 'Build failed' }
    node scripts/sign-windows.cjs $Phase $cert.Thumbprint
    if ($LASTEXITCODE) { throw 'Signing or packaging failed' }
    & .\verify-release.ps1 -Phase $Phase -SignerSha256 $SignerSha256
    & .\release-inventory.ps1 -Phase $Phase
} finally { Pop-Location }
