# Windows release verification

## Local package

Use Node 24 and PowerShell in a trusted checkout. Keep the existing 0.5.0 setup, checksum and unpacked application in release. Use a new phase directory for each new package. The current unsigned local build is release/phase62.

    npm.cmd ci
    node opencode-path.cjs
    node docker-tools.cjs
    npm.cmd run package -- "--config.directories.output=release/phase62"
    .\release-inventory.ps1 -Phase phase62
    .\verify-release.ps1 -Phase phase62 -LocalBuild
    .\test-unsigned.ps1 -Phase phase62
    .\verify-payload.ps1 -Phase phase62

The OpenCode setup copies a verified development dependency into the current user's local tool directory. It never overwrites an existing executable. Docker setup builds separate local images. Neither setup is required to launch the desktop. The payload check requires 7-Zip in Program Files. Use -Prior for the 0.5.0 build. It compares extracted file names and SHA-256 hashes without executing the installer. See NOTICE_REVIEW.md for the scope of the license inventory.

## Regression

Wait for packaging to exit before launching the application. Use disposable projects with both pinned Ollama models, Docker Desktop and Edge available.

    $env:ABHIFORGE_REQUIRE_GPU='1'
    .\test-packaged.ps1 -Phase phase62 -Docker -Queue -Corpus -Engine -Browser -Migration -Gateway -Extended

Extended tests include a 26,001-source fixture exceeding 1 GiB, live local model tasks and temporary Llama residency changes. Gateway checks read the local catalog and public pricing and decline the test question. For a signed build, supply -SignerSha256 with the independently obtained certificate pin. The per-run JSON contains counts and timings. Archive preflight and desktop acceptance run separately. For portable directory builds use -PortablePhase instead of -Phase.

The migration fixture launches 0.5.0, upgrades and restarts with 0.7.0, then launches 0.5.0 with a copy of the pre-upgrade data. It checks 2,500 checkpoints, SQLite recovery, notes, pending source changes and permissions. Each launch logs connection, window and close times. The fixture stores its profile in the system temp directory and leaves Chromium GPU flags at their defaults. It inspects compositing and the active adapter after rendering. Use a local SSD for TEMP when the project is on a busy external drive. The strict check recognizes NVIDIA, Intel and AMD. For separate software diagnostics remove ABHIFORGE_REQUIRE_GPU and set ABHIFORGE_SOFTWARE_GPU=1. Software rendering cannot satisfy the hardware check.

## Signing and updates

Use a valid Windows code-signing certificate with a private key. Obtain the 64-character SHA-256 certificate fingerprint independently from the issuer or your signing administrator. Keep credentials outside the checkout and command arguments. Preflight the pinned identity before building into a fresh phase.

    .\sign-release.ps1 -SignerSha256 $pin
    .\sign-release.ps1 -SignerSha256 $pin -Build -Phase phase63
    .\verify-release.ps1 -Phase phase63 -SignerSha256 $pin
    .\update-windows.ps1 -InstalledExe $app -Installer $setup -SignerSha256 $pin

The helper selects a trusted store certificate by fingerprint, requests SHA-256 and an RFC 3161 timestamp and requires both resulting signatures to verify. This project pins electron-builder 26. The update check verifies both signatures, product, version, candidate name and a strictly newer version. It never downloads a candidate. For an approved upgrade, back up the profile and source tree, close AbhiForge and repeat with -Install. Reinstalls, downgrades and certificate changes are rejected. An unsigned local build cannot be used for this signed path.

## Disposable Windows Sandbox only

Run .\prepare-sandbox.ps1 -Phase phase62 on a Windows Sandbox host with both checksum files available. For signed rehearsals specify -PriorPhase and -SignerSha256 as well as the signed candidate phase. Both versions must be signed by the pinned publisher. The guest verifies signatures independently and must already trust the signing chain. No keys are mapped into the guest.

Open each generated WSB in a separate fresh Sandbox. The inputs are mapped read-only with networking and clipboard sharing disabled. Never run smoke.ps1 on the host.

- CleanInstall.wsb installs 0.7.0, verifies startup and notices, then checks profile retention after uninstall.
- AbhiForge.wsb seeds a disposable 0.5.0 profile, upgrades to 0.7.0 and verifies a retained SQLite marker and database integrity. It uninstalls, checks the retained hash and reinstalls 0.5.0 against a verified backup.
- InterruptedUpgrade.wsb additionally interrupts setup during executable replacement and checks the database hash before retry. Missing the interruption window is inconclusive.

Rollback is a separate recovery procedure using the older verified installer and its pre-upgrade profile copy. It never bypasses normal update version checks. Record guest results before distribution. Local unpacked tests do not substitute for these exercises.
