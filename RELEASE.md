# Release validation for Windows x64

## Local artifacts

Run npm.cmd ci and npm.cmd run package -- "-c.directories.output=release/phase52" in a trusted checkout. The default package is unsigned. Check it with .\verify-release.ps1 -LocalBuild -Phase phase52. Do not publish it as a trusted release.

## Disposable installer test

Keep the 0.5.0 installer in release and the 0.7.0 installer in release/phase52. Run .\prepare-sandbox.ps1. Review the generated smoke.ps1 and .wsb file before opening the configuration on a Windows Sandbox host. The mapped folder contains only the two installers, their checksums and the test script, and is read-only. Networking and clipboard sharing are disabled. The guest checks clean install, startup, upgrade, restart, uninstall and retention of a separate test profile. Confirm the final pass message in the guest before closing it. Do not run the guest script on the host. This does not test migration of an existing production database.

## Signing and offline updates

Configure a trusted code signing identity using the Windows signing environment. Keep credentials out of the repository and command arguments. Use npm.cmd run package:signed, then .\verify-release.ps1 -SignerSha256 $pin. Obtain the 64-character SHA-256 certificate fingerprint independently of the installer. The expected signing certificate must be identical for setup and the desktop executable. Verify both in an isolated Windows environment before distribution.

For a later, signed release, use the following command from a trusted checkout to preflight the candidate. The installed application must already be signed. Unsigned development installations cannot use this path.

    .\update-windows.ps1 -InstalledExe $app -Installer $setup -SignerSha256 $pin

The command checks Authenticode, timestamp, product identity, installer filename and a strictly newer stable version. To install after a successful check, close the app, back up the full profile and source tree, then repeat with -Install. Confirm the interactive installer and preserve the existing destination. The script checks the installed version afterward. It does not download updates, handle certificate rollover or automatically restore the prior version. Keep the previous trusted installer and profile copy for manual recovery. Signed success and recovery still require isolated testing.
Run .\test-packaged.ps1 -Phase phase52 from a fresh unsigned local build with Ollama running. Add -Gateway to include the local FreeLLMAPI catalog workflow. Scripted dialogs use disposable projects. The separate local-live.test.cjs residency test is excluded because it unloads a shared model.

## Version 0.7.0 verification

Use Node 24 and PowerShell. Run .\release-inventory.ps1 -Phase phase52 after artifact validation to generate the setup SHA-256 and npm lockfile inventory under release/phase52. The inventory includes development and optional packages, so it does not assert which code is distributed. Review binary and bundled notices separately. The platform-specific opencode-windows-x64 package has no declared license field in the lockfile. Its upstream source metadata is recorded in REUSE_MATRIX.md.

For the Docker coverage set $env:ABHIFORGE_DOCKER='1' before .\test-packaged.ps1 -Phase phase52 -Gateway. See WINDOWS.md for exact required images. This tests network-disabled containers and an approved test-repair sequence. The suite also executes trusted host-side fixtures, including Python unittest when supported. It creates no cloud generations. The NSIS upgrade fixture now requires setup builds 0.5.0 and 0.7.0.
For an unpacked development build use .\test-packaged.ps1 -PortablePhase phase52. Add -Docker for offline container tests or -Corpus for the local dependency scan. The portable option skips installer validation. Build from stable sources and keep packaged inputs unchanged until packaging finishes. The script checks runtime files and the unpacked OpenCode binary before launching tests.
The inventory script also writes runtime-inventory.json beside the installer. It lists packaged dependency manifests, root notice filenames, archive and OpenCode hashes. Check missing notices, renderer bundles, Chromium notices and native executables separately before distribution.

Use -Queue on test-packaged.ps1 to include the live eight-task local queue. The Sandbox fixture now also reinstalls the older version with a separate, hash-checked pre-upgrade profile copy after uninstall. This tests manual rollback startup on a disposable profile when run in the guest.

Run .\test-unsigned.ps1 -Phase phase52 to check that unsigned artifacts fail both release and update verification. It never requests installation. Local SHA-256 checks catch accidental changes and cannot prove publisher identity.
## Disposable profile migration

Keep the unpacked 0.5.0 app under release/win-unpacked and 0.7.0 under release/phase52/win-unpacked. Set ABHIFORGE_MIGRATION=1 for node --test migration.test.cjs. This starts both versions with temporary profiles, carries notes and a pending edit through upgrade and restart, and launches the prior version with a separate pre-upgrade copy. It does not run either installer.
Release inventory also rebuilds renderer assets in memory, compares each output byte-for-byte with the archived copy, and uses esbuild input metadata to identify contributing npm packages. The output includes renderer-inventory.json, renderer-notices.txt and runtime-notices.txt. The Electron and Chromium notice file hashes appear in runtime-inventory.json. These are review aids. Packages with missing notices and native binaries need separate review before distribution.
## Regression evidence

Wait for packaging to finish before launching the desktop. From this checkout run the following in PowerShell with the pinned local models and images available.

    .\test-packaged.ps1 -Phase phase52 -Docker -Queue -Corpus -Engine -Browser -Migration

The script verifies the setup and desktop metadata, then compares packaged runtime files. Each regression run creates a uniquely named regression-*.json in the build folder. The report counts passed, failed and skipped top-level tests per file and measures time. It excludes the separate archive preflight and desktop acceptance workflow. It contains no test output, prompts or exception payloads. The migration check requires the prior 0.5.0 unpacked build in release/win-unpacked. The test script restores its environment settings when it exits.
Run AbhiForge.wsb and InterruptedUpgrade.wsb in separate fresh Sandbox sessions. The second run watches for replacement of the old executable, interrupts the installer, checks the profile database hash and retries setup. A missed interruption window is inconclusive. Never run smoke.ps1 on the host.
