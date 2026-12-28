[CmdletBinding(SupportsShouldProcess, ConfirmImpact='High')]
param(
    [Parameter(Mandatory)][string]$InstalledExe,
    [Parameter(Mandatory)][string]$Installer,
    [Parameter(Mandatory)][ValidatePattern('^[0-9a-fA-F]{64}$')][string]$SignerSha256,
    [switch]$Install
)
$ErrorActionPreference = 'Stop'

function Get-VerifiedAbhiForgeVersion([System.IO.FileInfo]$File) {
    $signature = Get-AuthenticodeSignature -LiteralPath $File.FullName
    if ($signature.Status -ne 'Valid' -or !$signature.TimeStamperCertificate) {
        throw 'A valid timestamped signature is required'
    }
    $sha = [Security.Cryptography.SHA256]::Create()
    try {
        $actual = [BitConverter]::ToString($sha.ComputeHash($signature.SignerCertificate.RawData)).Replace('-', '')
    } finally { $sha.Dispose() }
    if ($actual -ne $SignerSha256) { throw 'Publisher certificate mismatch' }
    $info = $File.VersionInfo
    if ($info.ProductName -cne 'AbhiForge' -or $info.ProductVersion -notmatch '^\d+\.\d+\.\d+(?:\.0)?$') {
        throw 'Expected a stable AbhiForge executable'
    }
    return [version]($info.ProductVersion -replace '^(\d+\.\d+\.\d+)\.0$', '$1')
}

$current = Get-Item -LiteralPath $InstalledExe
$candidate = Get-Item -LiteralPath $Installer
foreach ($file in @($current, $candidate)) {
    if ($file -isnot [System.IO.FileInfo] -or $file.FullName -notmatch '^[a-zA-Z]:\\' -or
        ($file.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'Select regular local files' }
}
if ($current.Name -ne 'AbhiForge.exe') { throw 'Select the current AbhiForge.exe' }
$handle = $candidate.OpenRead()
try {
    $from = Get-VerifiedAbhiForgeVersion $current
    $to = Get-VerifiedAbhiForgeVersion $candidate
    if ($current.VersionInfo.FileDescription -cne 'AbhiForge' -or
        $candidate.VersionInfo.FileDescription -cne 'Local-first engineering workspace') {
        throw 'Unexpected executable type'
    }
    if ($candidate.Name -cne "AbhiForge-$to-x64-Setup.exe") { throw 'Unexpected installer name' }
    if ($to -le $from) { throw 'Rejected reinstall or downgrade' }
    Write-Output "Verified AbhiForge $from to $to"
    if ($Install -and $PSCmdlet.ShouldProcess($candidate.FullName, "Install AbhiForge $to")) {
        if (Get-Process -Name AbhiForge -ErrorAction SilentlyContinue) { throw 'Close AbhiForge before updating' }
        $process = Start-Process -FilePath $candidate.FullName -WorkingDirectory $env:SystemRoot -PassThru -Wait
        if ($process.ExitCode -ne 0) { throw "Installer returned $($process.ExitCode)" }
        if ((Get-VerifiedAbhiForgeVersion (Get-Item -LiteralPath $current.FullName)) -ne $to) {
            throw 'Installed version did not match the verified update'
        }
        Write-Output "Installed AbhiForge $to"
    }
} finally { $handle.Dispose() }
