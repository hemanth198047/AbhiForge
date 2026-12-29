param([switch]$Gateway)
$ErrorActionPreference = 'Stop'
$previous = $env:ABHIFORGE_PACKAGED
Push-Location $PSScriptRoot
try {
    $env:ABHIFORGE_PACKAGED = '1'
    & .\verify-release.ps1 -LocalBuild
    node --test --test-concurrency=1 scheduler.test.cjs worker.test.cjs automatic.test.cjs eight-desktop.test.cjs scale-ui.test.cjs interaction.test.cjs inventory.test.cjs typecheck.test.cjs ranges.test.cjs preferences.test.cjs planning.test.cjs engineering.test.cjs isolation.test.cjs checkpoints.test.cjs controls.test.cjs inference.test.cjs memory.test.cjs recovery.test.cjs skills.test.cjs release.test.cjs editor.test.cjs discovery.test.cjs quality.test.cjs team.test.cjs
    if ($LASTEXITCODE -ne 0) { throw 'Packaged regression tests failed' }
    if ($Gateway) { node acceptance.cjs --gateway } else { node acceptance.cjs }
    if ($LASTEXITCODE -ne 0) { throw 'Desktop acceptance failed' }
} finally {
    $env:ABHIFORGE_PACKAGED = $previous
    Pop-Location
}
