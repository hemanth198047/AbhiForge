# AbhiForge 0.7.0 — Release Checklist & MASTER_PROMPT §34 Audit

## MASTER_PROMPT.md §34 Acceptance Criteria Audit

| Criterion | Status | Evidence / Module |
| --- | --- | --- |
| Open an existing software repository | Verified | `main.cjs`, `acceptance.cjs` (packaged) |
| Understand relevant project architecture | Verified | `memory.cjs`, `repo-intel.cjs`, `ast-parser.cjs`, `modes.cjs` (`detectStack`) |
| Connect to a verified free inference provider | Verified (1 route) | `gateway.cjs`, `free-route.cjs` (FreeLLMAPI `0.16.92` pinned `openrouter:liquid/lfm-3-1.7b:free`, `free-route.test.cjs` 5/5) |
| Connect to a suitable local model | Verified | `inference.cjs` (`qwen2.5-coder:14b`, `llama3.2:1b` exact SHA-256 digests) |
| Develop a multi-file feature | Verified | `team.cjs`, `scheduler.cjs`, `dag-team.cjs`, `eight-desktop.test.cjs` |
| Show changes before approval | Verified | `ui.tsx` inline diff review + approval dialog on every write |
| Run compilation and tests | Verified | `controls.cjs`, `isolation.cjs`, `gradle.cjs`, `project-check.cjs`, `exec-benchmarks.cjs` |
| Detect and repair a genuine defect | Verified | `planning.cjs` (multi-language `repair()`), `acceptance.cjs`, `agent-loop.cjs` |
| Preserve existing user changes | Verified | `checkpoints.cjs`, `acceptance.cjs` stale-file & HEAD refusal |
| Recover from a provider failure | Verified | `quota-manager.cjs` (`failoverExecute` with task-state handoff), `inference.test.cjs` |
| Switch models without losing task state | Verified | `routing.cjs`, `main.cjs`, `quota-manager.cjs` handoff |
| Resume after an application restart | Verified | `sessions.sqlite`, `task-recovery.cjs`, `acceptance.cjs`, `eight-desktop.test.cjs` |
| Prevent paid requests in `ZERO_COST` mode | Verified | `inference.cjs`, `providers.cjs`, `quota-manager.cjs`, `free-route.cjs` |
| Track verified provider quotas | Verified | `quota-manager.cjs`, `free-route.cjs`, `resources.tsx` Free Token Control Center |
| Prevent unauthorized filesystem access | Verified | `main.cjs` `directory()` / `sourcePath()`, `controls.cjs`, `acceptance.cjs` traversal refusal |
| Improve a real application UI | Verified | `quality.cjs`, `visual-loop.cjs`, `quality.test.cjs` |
| Run browser-based validation | Verified | `quality.cjs`, `journey.cjs`, `visual-studio.cjs`, `interaction.test.cjs`, `journey.test.cjs` |
| Perform security checks | Verified | `security.cjs`, `quality.cjs`, `memory.cjs` (`risky()`) |
| Maintain persistent project memory | Verified | `memory.cjs` (persistent `metadata`, `notes`, `project_meta`, `AGENTS.md`/`CLAUDE.md`, vectors) |
| Package a usable Windows desktop installer | Verified (unsigned) | `release/phase68/AbhiForge-0.7.0-x64-Setup.exe`, GitHub Actions `windows-latest` CI |

## Release Gates Status

| Gate | Status | Notes |
| --- | --- | --- |
| Offline & unit regression suite | Verified | `phase68`, `release-gates`, `phases`, `workstation`, `deep`, `controls`, `inference`, `memory`, `ranges`, `skills`, `checkpoints` |
| GitHub Actions `windows-latest` CI | Verified | 4 consecutive green runs (`phase-64`, `phase-65`, `phase-66`, `phase-67`) |
| Application-level DB + executable rollback | Verified (unit) | `update-rollback.cjs` with SHA-256 tamper checks & safety copies |
| Production CA code signing & timestamping | External | Requires purchased CA code-signing certificate (`sign-release.ps1`) |
| Deploy signed HTTPS update feed | External | Requires HTTPS release host + signed build (`scripts/generate-update-feed.ps1`) |
| Windows Sandbox mid-NSIS interrupted-upgrade test | External | Requires Windows Sandbox / Hyper-V enabled host (`prepare-sandbox.ps1`) |
| Independent OpenRouter billing check | Manual | Verify `$0.00` usage/charges directly in OpenRouter dashboard |
| OpenCode 1.19.6 redistribution | Closed (excluded) | Permanently excluded from Windows installer (`NOTICE_REVIEW.md`) |
| Publish production release | Blocked by signing | Never publish an unsigned installer as a production release |
