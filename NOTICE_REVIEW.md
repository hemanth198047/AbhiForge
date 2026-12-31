# Phase 62 Windows notice review

The archive contains 173 runtime package manifests. The renderer rebuild matches the archived output and identifies 12 contributing packages. The installer includes resources/runtime-notices.txt and resources/renderer-notices.txt. Electron and Chromium notices remain at the application root. The inventory also includes Playwright third-party text.

| Dependency | Evidence and treatment |
| --- | --- |
| @humanfs/types 0.15.0 | The package declares Apache-2.0. Its README identifies Apache 2.0 and the manifest credits Nicholas C. Zakas. The runtime bundle includes that attribution and the complete Apache 2.0 license from the same project's @humanfs/core 0.19.2 package. |
| imurmurhash 0.1.4 | Included the installed README's complete MIT grant, disclaimer and Gary Court and Jens Taylor copyright. |
| natural-compare 1.4.0 | The package declares MIT. Included the Lauri Rooden copyright line from its README and the standard MIT grant and disclaimer. See [upstream](https://github.com/litejs/natural-compare-lite) and [MIT text](https://opensource.org/license/mit). |
| opencode-windows-x64 1.19.6 | Excluded from the desktop archive and installer. The npm archive matched the lockfile SHA-512. Its executable matched the SHA-256 below. The archive contained only package.json and bin/opencode.exe. The [tagged source license](https://github.com/anomalyco/opencode/blob/v1.19.6/LICENSE) is MIT. The available package did not document every embedded component. Binary redistribution remains unapproved. |

OpenCode SHA-256 is 9a735720499bfaed8fc62db6f45123aebff929f33af885038068e8068da51cf5. Host OpenCode is an optional, locally provisioned tool. Docker images are built separately and are outside the Windows installer inventory. Do not distribute them based on this review.

The build hook in scripts/bundle-notices.cjs checks the archive and embeds notices before NSIS packaging. The three supplements are version-specific. An unrecognized package missing a notice stops packaging. The development lockfile inventory still lists OpenCode. It is distinct from the shipped runtime inventory. Automated checks establish notice presence and byte equality. They do not certify legal compliance for every component.

## Distribution Decision (Phase 67)

- **Decision:** Keep `opencode-windows-x64` 1.19.6 **permanently excluded** from the Windows installer and `app.asar` (enforced by `release.test.cjs` and `release-gates.test.cjs`).
- **Basis:** The npm tarball contains only `package.json` and `bin/opencode.exe` without embedded third-party component notices. Until upstream distributes complete embedded notices and formal legal counsel approves redistribution, OpenCode remains an optional user-provisioned local tool (`node opencode-path.cjs`).
- **Disclaimer:** This document records technical verification evidence and is not a legal opinion.
