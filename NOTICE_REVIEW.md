# Windows 0.7.0 notice review

The phase51 unpacked archive contains 174 dependency manifests. The renderer inventory matched both bundled outputs and found notices for all 12 contributing packages. Runtime inventory includes the Electron and Chromium notice hashes and Playwright's LICENSE, NOTICE and ThirdPartyNotices.txt.

| Package | Local evidence | Open issue before distribution |
| --- | --- | --- |
| @humanfs/types 0.15.0 | Apache-2.0 metadata and README identifier | Confirm the full notice accompanies distribution. |
| imurmurhash 0.1.4 | MIT grant and copyright in README | Retain the collected README section with the distribution. |
| natural-compare 1.4.0 | README copyright and MIT link | Verify and include the full applicable text. |
| opencode-windows-x64 1.19.6 | No license field or notice in the platform package | Verify provenance, binary redistribution terms and embedded dependencies before publication. |

The reviewed OpenCode executable has SHA-256 `9a735720499bfaed8fc62db6f45123aebff929f33af885038068e8068da51cf5`. A matching hash establishes identity only. The inventory does not grant redistribution rights.

Run both inventory scripts against the final release folder after packaging. Review changed hashes, versions and missing notices before any distribution. The generated notice files are local release evidence. They are not embedded automatically by the installer.
