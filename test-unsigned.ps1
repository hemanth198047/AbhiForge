# Negative tests only. Never requests installation or executes a candidate.
[CmdletBinding()]
param([ValidatePattern('^phase[0-9]+$')][string]$Phase = 'phase52')
$ErrorActionPreference = 'Stop'
$folder = Join-Path "$PSScriptRoot/release" $Phase
$version = (Get-Content -Raw -LiteralPath "$PSScriptRoot/package.json" | ConvertFrom-Json).version
$installer = "$folder/AbhiForge-$version-x64-Setup.exe"
$desktop = "$folder/win-unpacked/AbhiForge.exe"
$pin = '0' * 64
function Assert-UnsignedRejection([scriptblock]$Check) {
    try { & $Check }
    catch {
        if ($_.Exception.Message -ne 'A valid timestamped signature is required' -and
            $_.Exception.Message -ne 'A valid timestamped Authenticode signature is required') { throw }
        return
    }
    throw 'Unsigned candidate was not rejected'
}
Assert-UnsignedRejection { & "$PSScriptRoot/verify-release.ps1" -Phase $Phase -SignerSha256 $pin }
Assert-UnsignedRejection { & "$PSScriptRoot/update-windows.ps1" -InstalledExe $desktop -Installer $installer -SignerSha256 $pin }
Write-Output 'Both release and update checks rejected the unsigned build'
