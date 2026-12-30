# AbhiForge 0.5.0 for Windows x64

## Local test build

The installer is unsigned. Use only a build whose origin you trust. No auto-update service is enabled. Do not bypass Windows security warnings. The portable application is the entire release/win-unpacked directory. Keep its resources together.

Use a standard Windows account, local Ollama and Git for Windows in its standard Program Files location. No WSL, Docker or cloud account is needed. Open a disposable Git folder first. Do not choose a drive root or a sensitive repository. Permissions on approved tests are those of the Windows account. This build has no OS-level sandbox for approved commands.

## Startup and diagnosis

Start Ollama and use ollama list. The tested tags are qwen2.5-coder:14b and llama3.2:1b. Only exact digests from inference.cjs are supported. No models are downloaded automatically. Verify a model's license and storage needs before choosing to install one. Models shows memory use and routing. OpenCode requires local Qwen. Leave FreeLLMAPI disconnected unless you want catalog checks.

Open System after selecting a project to check SQLite integrity, available system RAM and app memory. If a file is missing, check the extension, 256 KiB editor limit, project boundaries, ignore rules and UTF-8 encoding. Review Activity for permission failures. The app stores source snippets in the local Windows user profile. Avoid secrets. Treat preview and static checks as limited automated evidence.

## Search, skills and local tools

Under Memory, type a question and select Search by meaning. Local Qwen ranks up to 40 paths and symbol summaries in a 3 KB candidate window. Text matching still works offline. Reindex after changing files. Local MCP tools report folder counts and identify JS/TS sources without adjacent .test or .spec files. After approval, a separate bundled process receives up to 100,000 indexed paths over standard input under your Windows account. It cannot measure actual test coverage.

To import a project skill, add a file such as guides/billing/SKILL.md. Use the following plain text format with the two fields in order, a lowercase hyphenated name of at most 64 characters, a single-line description of at most 240 characters and guidance of at most 1200 characters.

```markdown
---
name: billing
description: Pricing invoices
---
Use integer cents for invoice calculations.
```

Reindex, expand Project skills and review the instructions before enabling. Matching uses words in the name and description. Only one approved matching skill is included in a direct edit. Skills cannot grant tool access. Changes invalidate approval for the changed content. Disable a skill to revoke its grant. Grants are separate from history backups.

Quality checks the first visible enabled checkbox, disclosure and editable text field when present at both widths. These are scripted DOM interactions. Page scripts remain disabled.

## Back up and recover

Back up the actual source tree separately using Git and your preferred file backup. System → Back up history protects per-project sessions, saved notes, pending proposals and edit checkpoints with Electron safeStorage on Windows. Copy the backups folder under %APPDATA%/AbhiForge to an appropriate private location. Recovery requires the original Windows account and matching project path. Keep the Windows user profile and encryption material. Backups cannot replace source control. Local history in sessions.sqlite is not encrypted at rest by the application.

System → Recover history asks for confirmation, first creates a safety backup and resets project access to Read only. It does not revert your working tree. Reindex on Memory after recovery. Before a version change, close AbhiForge and make a private copy of the entire profile and project.

## Updates

No signing identity or trusted update feed is configured. This build cannot authenticate a newer publisher automatically. For this development version, update from the locally reviewed Git checkout and rebuild using npm.cmd ci followed by npm.cmd run package. For future signed releases, verify Authenticode and the expected publisher independently before installation. Checksums only detect file changes if obtained through a trusted channel. Never run an unverified downloaded updater.

## Reproduce

After packaging, run `.\verify-release.ps1 -LocalBuild` from the checkout to compare the setup filename, size and SHA-512 with latest.yml and report both executable signatures. This local check accepts unsigned builds and cannot establish publisher identity. For distribution checks run `.\verify-release.ps1 -SignerSha256 $pin` with a separately trusted SHA-256 fingerprint of the signing certificate. Both executables must have valid timestamped signatures from that signer. This check does not install anything or authorize an update.

Use Node 24 on Windows. Run npm.cmd ci, npm.cmd run build, then npm.cmd test -- --gateway with the local services running. The acceptance suite creates disposable .evidence-* directories. npm.cmd run package builds locally without publishing. Keep setup artifacts out of Git. In PowerShell, set $env:ABHIFORGE_PACKAGED='1' before running the tests to exercise release/win-unpacked/AbhiForge.exe. Remove this variable for development runs.

Direct edits support @lines 10-15 followed by a task. The selected excerpt must fit 6 KB. Team accepts eight files of up to 6 KB each. The editor and checkpoints support 256 KiB per file.

## Project tasks, budgets and isolation

Team saves tasks with file lists, role and status. Load a task to edit the assignment before running it. The optional Llama reviewer requires the pinned local model. Under Models set a daily direct generation attempt limit (UTC midnight reset). Failed attempts and retries count. OpenCode is separate. Cloud generation stays disabled.

Host tests run with account permissions by default. At Approved commands or higher, turn on Isolate tests in the workspace header to use Docker Desktop Linux containers for Node tests, Python unittest discovery and the test-and-propose action. This setting persists per project independently of history recovery. Docker mode blocks host-only terminal commands, Git and OpenCode. Other app features such as browser journeys and MCP still run locally. Approve only trusted projects.

Before enabling this option, install and start Docker Desktop and obtain the exact local images listed below. Runtime pulls are disabled. If unavailable, tests fail without switching to host mode.

    docker --context desktop-linux pull node@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f
    docker --context desktop-linux pull python@sha256:2dafa4c95926379dcc636436837cce19e084c7c42cf65f141e011529febca06e

Only indexed JS/CJS/MJS or Python sources enter temporary container storage. No working-tree mount, third-party dependencies, package manifests or external network. Snapshots are capped at 2,000 files and 8 MiB. The result covers only this subset. Run independent full-project CI before shipping. The container uses a non-root user, read-only root filesystem and resource limits. Test and propose fix performs one local attempt and stops at review. Approve or discard, then rerun tests.
List test files launches the bundled test inventory MCP server as a separate process after approval. Only indexed paths are sent over standard input. The process runs with your Windows account permissions and exits after the request.
The packaged binary regression compares the OpenCode executable with the installed platform dependency and checks its version against the lockfile. This does not establish redistribution rights. The Windows package for 1.19.6 contains only package.json and the executable, with no license field. Resolve upstream license and embedded notices before distribution.

## Large projects

Choose the project folder. Memory indexes supported text files across folders and returns up to 100 text matches. Reindex after external changes. Each editable file can contain up to 4 MiB of UTF-8. Use src/app.ts @lines 30-65 in Team or start a Chat request with @lines 30-65. Each model excerpt must fit 6 KB. Static checks cover the first 300 indexed files and skip files over 256 KiB.
