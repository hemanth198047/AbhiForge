Phase 12 | Add offline Docker test isolation and Windows release verification. Local inference only. 0.4.0 unsigned setup built. Packaged regression and gateway acceptance passed. Installation and signing remain unverified. See TEST_STATUS and TASKS for scope and remaining work.
Phase 13 in progress | Local TypeScript snapshot checks added to Quality in development. Packaged release remains 0.4.0.
Phase 13 | Snapshot type checks verified in unpacked Windows app. Full tsconfig support pending.
Phase 14 | Added bounded repair retries and separately approved test reruns for local Node repairs.
Phase 15 | Added approved Java source-file assertion runner in Terminal.
Phase 16 | Live eight-file proposal and dependency corpus search regressions passed.
Phase 17 | Test inventory uses a bundled local MCP process with explicit approval.
Phase 18 | Verified packaged runtime and OpenCode binary consistency. Corrected dependency inventory alias reporting.
Phase 19 | Team can schedule two local file proposals concurrently. Sequential default preserved.
Phase 20 | Streaming SQLite scan replaces the 25,000 entry limit. Explorer lists metadata. Bounded text search and cancellation added.
Phase 21 | Added 4 MiB editor and checkpoint support, paged explorer, bounded range extraction and compact large reviews.
Phase 22 | Reuse the last completed Memory scan, bound semantic ranking and stream MCP test inventory.
Phase 23 | Team supports line ranges in each of eight files.
Phase 24 | Optional approved inline HTML interaction smoke checks at two widths.
Phase 25 | Session-local file metadata reuse and packaged regression verification through Phase 24.
Phase 26 | 0.5.0 Windows x64 unsigned local build. 26,001-file fixture passed, packaged tests and acceptance passed on rerun. Installer lifecycle and signing pending. Local inference only.
Phase 27 | Automatic selection of named JS/TS declarations for larger files in Chat and Team. Development build only.
Phase 28 | Eight-file approval and recovery verified. Unpacked Windows development build under release/phase28/win-unpacked. Existing 0.5.0 installer predates automatic selection.
Phase 29 | Added automatic Python selection in Chat and Team including decorated functions and qualified methods.
Phase 30 | JS/TS qualified method selection. Latest unsigned portable app in release/phase30/win-unpacked. Existing installer unchanged.
Phase 31 | Separate short-lived local inference workers for Team operations. Parent retains ledger and proposal controls.
Phase 32 | Added paired task execution and atomic proposal staging. Latest unsigned Windows build in release/phase32/win-unpacked. Existing 0.5.0 installer unchanged.
Phase 33 | Team supports queues of 2–8 disjoint saved tasks, two active at once, optional single retry on unchanged output and atomic staging.
Phase 34 | Root tsconfig.json snapshot filtering, local aliases and selected strictness options in Quality. No project plugins or referenced projects.
Phase 35 | Quality accepts explicitly listed local CSS and classic JS assets for approved two-width smoke tests.
Phase 36 | Added nested JS/TS selection and repeated repair failure regression. Phase 36 archive was invalid. Its executable was disabled.
Phase 37 | Docker-only node --test Test.ts added. Portable Windows build in release/phase37/win-unpacked. Unsigned, local inference only.
Phase 38 | Superseded setup still used the prior version. Disabled that installer and added manifest, lockfile and guide version preflight.
Phase 39 | 0.6.0 Windows x64 unsigned setup and portable app under release/phase39. Runtime inventory and Sandbox downgrade fixture prepared. Local-only inference. No host installation, signed release or publication.
Phase 40 | Added a disposable profile migration regression for the 0.5.0 and 0.6.0 unpacked applications. Verified the older version can reopen a pre-upgrade copy without touching the upgraded profile. No installation performed.
Phase 41 | Added offline Java source execution and multi-file javac with assertions using the pinned Alpine JDK. Host command remains available without isolation when JAVA_HOME is configured.
Phase 42 | Added opt-in transient-failure retry with one combined retry per queued task. Explicit TypeScript overload selection and nested Python definitions supported.
Phase 43 | Latest local build is release/phase43/AbhiForge-0.6.1-x64-Setup.exe. Unpacked app, SHA256 file, release metadata, dependency inventories and notices are alongside. Unsigned and not installed or published.
Phase 44 | Added scripts/check-project.mjs for read-only offline project checks beyond the Quality snapshot. Local solution references, inherited tsconfig settings, declarations and paths supported. See scripts/README.md. CLI only. Installer contents remain 0.6.1.
Phase 45 | Team replies now use an explicit parent acknowledgment before exit. The worker timeout and cancellation path still terminate a stalled request.
Phase 46 | Quality now includes a separate read-only TypeScript project checker with cancel and timeout. Version 0.6.2 targets release/phase46. Only local inference. No signing, push or host installation.
Phase 47 | Added offline Gradle check and preview CLI for filtered single-project Java sources. Uses locally pinned Gradle 8.14.3 JDK 21 and Docker Desktop. See scripts/README.md. Desktop remains 0.6.2.
0.7.0 development | Verified existing Terminal Gradle integration, standalone browser module journeys and mocked OpenCode accounting. Added competing settings rejection and a Gradle project model guard against incomplete multi-project checks. The phase50 archive predates this guard. No current installer verified.
OpenCode | Local requests share the project ledger. Exhausted budgets block startup and the relay enforces per-request reservations.
Worker reliability | Acknowledged worker replies and two-slot queues for two to eight tasks. Repeat with node scripts/worker-stress.mjs after building.
Select qualified nested declarations and explicit overload groups | Nested Python and TypeScript selections require qualified names. Adjacent overload groups require explicit selection.
Exercise discovery and explorer paging on a mixed dependency corpus | Set ABHIFORGE_CORPUS=1 and ABHIFORGE_SCALE=1 for the local memory suite.
Run approved folder and test analysis over local MCP stdio | Bundled analysis server accepts batches of 500 indexed paths, up to 100000 per request.
Add approved module browser journeys to desktop Quality | Run explicit trusted HTML module journeys in local Edge at 1100 and 390 px. Up to 32 files and 30 actions.
Resolve local dependency declarations and composite TypeScript outputs | Quality and CLI check direct package declarations and in-memory composite outputs. No installation or disk emission.
Run flat Gradle modules, Maven validation and shell tests offline | Supports literal Gradle children, root-only Maven validate and sh Test.sh in Docker. See scripts/README.md for limits.
Block host command fallback in Docker mode | Docker mode rejects host-only terminal, Git and OpenCode requests. These features still require trusted host mode.
Inventory runtime and renderer notices including Playwright third-party text | Reviewed archive and documented unresolved distribution evidence in NOTICE_REVIEW.md.
Exercise large profile recovery after interrupted SQLite writes | Added upgrade, restart and rollback coverage for 2500 checkpoints and an interrupted transaction on disposable profiles.
Read checkpoint revisions without launching host Git in Docker mode | Read bounded loose and packed branch refs or detached HEAD directly. Unsupported Git layouts block checkpoint use in Docker mode.
Phase 52 | Current unsigned setup and inventories under release/phase52. Local tests only. No host installation, public release, code signing or cloud inference. See TEST_STATUS.md for migration reruns.
Prepare normal and interrupted upgrade fixtures for disposable Sandbox guests | Generated phase52 Sandbox fixtures. Host Sandbox executable absent and Hyper-V access denied.
