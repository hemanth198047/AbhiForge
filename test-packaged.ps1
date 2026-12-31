param(
    [switch]$Gateway,
    [switch]$Docker,
    [switch]$Corpus,
    [switch]$Queue,
    [switch]$Engine,
    [switch]$Browser,
    [switch]$Migration,
    [switch]$Extended,
    [ValidatePattern('^[a-fA-F0-9]{64}$')][string]$SignerSha256,
    [ValidatePattern('^phase[0-9]+$')][string]$Phase,
    [ValidatePattern('^phase[0-9]+$')][string]$PortablePhase
)
$ErrorActionPreference = 'Stop'
$previous = $env:ABHIFORGE_PACKAGED
$previousRelease = $env:ABHIFORGE_TEST_RELEASE
$previousDocker = $env:ABHIFORGE_DOCKER
$previousQueue = $env:ABHIFORGE_QUEUE
$previousDockerAI = $env:ABHIFORGE_DOCKER_AI
$previousEngine = $env:ABHIFORGE_ENGINE
$previousMigration = $env:ABHIFORGE_MIGRATION
$previousCorpus = $env:ABHIFORGE_CORPUS
$previousLarge = $env:ABHIFORGE_LARGE
$previousScale = $env:ABHIFORGE_SCALE
$previousFree = $env:ABHIFORGE_FREE_CHECK
Push-Location $PSScriptRoot
try {
    $env:ABHIFORGE_PACKAGED = '1'
    $env:ABHIFORGE_TEST_RELEASE = Join-Path $PSScriptRoot release
    if ($Phase -and $PortablePhase) { throw 'Choose one release directory' }
    if ($SignerSha256 -and $PortablePhase) { throw 'Publisher verification requires an installer phase' }
    $verification = if ($SignerSha256) { @{SignerSha256=$SignerSha256} } else { @{LocalBuild=$true} }
    if ($PortablePhase) {
        $env:ABHIFORGE_TEST_RELEASE = Join-Path $env:ABHIFORGE_TEST_RELEASE $PortablePhase
    } elseif ($Phase) {
        $env:ABHIFORGE_TEST_RELEASE = Join-Path $env:ABHIFORGE_TEST_RELEASE $Phase
        & .\verify-release.ps1 @verification -Phase $Phase
    } else {
        & .\verify-release.ps1 @verification
    }
    if ($Docker) { $env:ABHIFORGE_DOCKER = '1' }
    if ($Engine) { $env:ABHIFORGE_ENGINE = '1' }
    if ($Docker -and $Engine) { $env:ABHIFORGE_DOCKER_AI = '1' }
    $extraTests = @()
    if ($Extended) {
        $env:ABHIFORGE_LARGE = '1'
        $env:ABHIFORGE_SCALE = '1'
        $extraTests += @('eight-live.test.cjs','local-live.test.cjs','large.test.cjs')
    }
    if ($Gateway) { $env:ABHIFORGE_FREE_CHECK = '1' }
    $extraTests += 'free-route.test.cjs'
    if ($Browser) { $extraTests += 'scripts/browser-check.test.mjs' }
    if ($Queue) { $env:ABHIFORGE_QUEUE = '1' }
    if ($Migration) { $env:ABHIFORGE_MIGRATION = '1' }
    if ($Corpus) { $env:ABHIFORGE_CORPUS = '1' }
    # Check archive contents and the unpacked binary before launching Electron.
    node --test --test-name-pattern="^packaged " release.test.cjs
    if ($LASTEXITCODE -ne 0) { throw 'Package does not match the workspace. Rebuild before launching.' }
    $report = Join-Path $env:ABHIFORGE_TEST_RELEASE ("regression-" + [Guid]::NewGuid() + ".json")
    Write-Output "Writing regression counts to $report"
    node --test --test-reporter=spec --test-reporter-destination=stdout "--test-reporter=./scripts/regression-report.mjs" "--test-reporter-destination=$report" --test-concurrency=1 phase68.test.cjs release-gates.test.cjs phases.test.cjs workstation.test.cjs deep.test.cjs docker-tools.test.cjs scheduler.test.cjs scripts/check-project.test.mjs scripts/gradle-check.test.mjs opencode-budget.test.cjs migration.test.cjs worker.test.cjs automatic.test.cjs eight-desktop.test.cjs scale-ui.test.cjs interaction.test.cjs journey.test.cjs inventory.test.cjs typecheck.test.cjs ranges.test.cjs preferences.test.cjs planning.test.cjs engineering.test.cjs isolation.test.cjs checkpoints.test.cjs controls.test.cjs inference.test.cjs memory.test.cjs recovery.test.cjs skills.test.cjs release.test.cjs editor.test.cjs discovery.test.cjs quality.test.cjs team.test.cjs @extraTests
    if ($LASTEXITCODE -ne 0) { throw 'Packaged regression tests failed' }
    if ($Gateway) { node acceptance.cjs --gateway } else { node acceptance.cjs }
    if ($LASTEXITCODE -ne 0) { throw 'Desktop acceptance failed' }
} finally {
    $env:ABHIFORGE_PACKAGED = $previous
    $env:ABHIFORGE_TEST_RELEASE = $previousRelease
    $env:ABHIFORGE_DOCKER = $previousDocker
    $env:ABHIFORGE_CORPUS = $previousCorpus
    $env:ABHIFORGE_LARGE = $previousLarge
    $env:ABHIFORGE_SCALE = $previousScale
    $env:ABHIFORGE_FREE_CHECK = $previousFree
    $env:ABHIFORGE_QUEUE = $previousQueue
    $env:ABHIFORGE_MIGRATION = $previousMigration
    $env:ABHIFORGE_DOCKER_AI = $previousDockerAI
    $env:ABHIFORGE_ENGINE = $previousEngine
    Pop-Location
}
