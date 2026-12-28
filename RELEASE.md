# Release validation for Windows x64

## Local artifacts

Run npm.cmd ci and npm.cmd run package in a trusted checkout. The default package is unsigned. Check it with .\verify-release.ps1 -LocalBuild. Do not publish it as a trusted release.

## Disposable installer test

Keep both locally built 0.3.0 and 0.4.0 installers in release. Run .\prepare-sandbox.ps1. Review the generated smoke.ps1 and .wsb file before opening the configuration on a Windows Sandbox host. The mapped folder contains only the two installers and test script, and is read-only. Networking and clipboard sharing are disabled. The guest checks clean install, startup, upgrade, restart, uninstall and retention of a separate test profile. Confirm the final pass message in the guest before closing it. Do not run the guest script on the host. This does not test migration of an existing production database.

## Signing and offline updates

Configure a trusted code signing identity using the Windows signing environment. Keep credentials out of the repository and command arguments. Use npm.cmd run package:signed, then .\verify-release.ps1 -SignerSha256 $pin. Obtain the 64-character SHA-256 certificate fingerprint independently of the installer. The expected signing certificate must be identical for setup and the desktop executable. Verify both in an isolated Windows environment before distribution.

For a later, signed release, use the following command from a trusted checkout to preflight the candidate. The installed application must already be signed. Unsigned development installations cannot use this path.

    .\update-windows.ps1 -InstalledExe $app -Installer $setup -SignerSha256 $pin

The command checks Authenticode, timestamp, product identity, installer filename and a strictly newer stable version. To install after a successful check, close the app, back up the full profile and source tree, then repeat with -Install. Confirm the interactive installer and preserve the existing destination. The script checks the installed version afterward. It does not download updates, handle certificate rollover or automatically restore the prior version. Keep the previous trusted installer and profile copy for manual recovery. Signed success and recovery still require isolated testing.
Run .\test-packaged.ps1 from a fresh unsigned local build with Ollama running. Add -Gateway to include the local FreeLLMAPI catalog workflow. Scripted dialogs use disposable projects. The separate local-live.test.cjs residency test is excluded because it unloads a shared model.

## Version 0.4.0 verification

Use Node 24 and PowerShell. Run .\release-inventory.ps1 after artifact validation to generate the setup SHA-256 and npm lockfile inventory under release. The inventory includes development and optional packages, so it does not assert which code is distributed. Review binary and bundled notices separately. The platform-specific opencode-windows-x64 package has no declared license field in the lockfile. Its upstream source metadata is recorded in REUSE_MATRIX.md.

For the Docker coverage set $env:ABHIFORGE_DOCKER='1' before .\test-packaged.ps1 -Gateway. See WINDOWS.md for exact required images. This tests network-disabled containers and an approved test-repair sequence. The suite also executes trusted host-side fixtures, including Python unittest when supported. It creates no cloud generations. The NSIS upgrade fixture now requires setup builds 0.3.0 and 0.4.0.
