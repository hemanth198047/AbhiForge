param([ValidatePattern('^phase[0-9]+$')][string]$Phase)
$ErrorActionPreference = 'Stop'
$manifest = Get-Content -Raw -LiteralPath "$PSScriptRoot/package.json" | ConvertFrom-Json
$packages = node -e "console.log(JSON.stringify(Object.entries(require(process.argv[1]).packages).filter(([key])=>key).map(([key,p])=>({key,name:p.name,version:p.version,license:p.license,dev:p.dev,integrity:p.integrity}))))" "$PSScriptRoot/package-lock.json" | ConvertFrom-Json
if ($LASTEXITCODE -or !$packages) { throw 'Unable to read the dependency lockfile' }
$entries = foreach ($package in $packages) {
    $key = $package.key
    [pscustomobject]@{
        Name = if ($package.name) { $package.name } else { $key -replace '^.*node_modules/', '' }
        Version = $package.version
        License = if ($package.license) { $package.license } else { 'Review required' }
        Dependency = if ($package.dev) { 'Development or bundle input' } else { 'Runtime' }
        Integrity = $package.integrity
    }
}
$filename = "AbhiForge-$($manifest.version)-x64-Setup.exe"
$folder = Join-Path $PSScriptRoot release
if ($Phase) { $folder = Join-Path $folder $Phase }
$installer = Join-Path $folder $filename
$checksum = (Get-FileHash -LiteralPath $installer -Algorithm SHA256).Hash
Set-Content -Encoding ASCII -LiteralPath "$installer.sha256" -Value "$checksum  $filename"
$entries | Sort-Object Name,Version -Unique | Export-Csv -LiteralPath "$installer.dependencies.csv" -NoTypeInformation -Encoding UTF8
$entries | Where-Object License -eq 'Review required' | Select-Object Name,Version
node "$PSScriptRoot/runtime-inventory.mjs" $folder
if ($LASTEXITCODE -ne 0) { throw 'Failed to read the packaged runtime inventory' }
Push-Location $PSScriptRoot
try {
    node "$PSScriptRoot/renderer-inventory.mjs" $folder
    if ($LASTEXITCODE -ne 0) { throw 'Renderer inventory failed. Check the packaged bundles against this checkout.' }
} finally { Pop-Location }
