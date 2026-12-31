# Remaining work after the 0.7.0 local build

## Distribution

- [ ] Run the 0.5.0 to 0.7.0 install, upgrade, uninstall and rollback exercise in a disposable Windows guest, including interrupted installer updates. Profile recovery was tested separately.
- [ ] Verify a trusted signing identity, timestamped binaries, pinned publisher updates and rollback. Unsigned releases and updates were rejected.
- [x] Include the three missing package notices and exclude the unreviewed OpenCode binary from the Windows distribution. Review its embedded dependencies before any future redistribution.
- [x] Investigate Chromium migration stalls and verify hardware acceleration on local temporary profiles across three complete migration runs.

## Additional coverage

- [x] Verify and enable the pinned FreeLLMAPI OpenRouter free question route with pricing checks, approval and provider quotas. All other gateway routes remain blocked.
- [x] Run Git and OpenCode in pinned offline Docker containers. Unsupported commands remain blocked.
- [x] Run nested Gradle projects and Maven compile/test offline with an approved image cache.
- [x] Resolve transitive TypeScript declarations in nested and hoisted node_modules layouts.
- [x] Fix stale explorer/memory labels, align directory exclusions, expand editable source extensions, add Git PATH lookup, SQLite schema versioning/busy_timeout, persistent metadata cache, AGENTS.md/CLAUDE.md loading, bounded content search, structured project memory, Git unstage/branches, manual theme toggle with live Monaco sync, hardware diagnostics, multi-node cycle & security sink checks, and benchmark permission gating (dev build).

## Completed in Phase 63 (unsigned local build)

- [x] Development modes, slash commands, prompt templates and stack detection (`modes.cjs`).
- [x] 16 routing profiles, task classification, honest 14-provider discovery catalog, recommended local models, conversation compaction and token-savings tracking (`routing.cjs`).
- [x] Repository intelligence map (API endpoints, DB entities, deps, test mapping) and camelCase-aware local BM25 ranking (`repo-intel.cjs`).
- [x] Security studio with per-project data-sharing policies, offline OWASP scan and PATH scanner detection/runner (`security.cjs`).
- [x] SQLite-backed external MCP registry with approval gates (`mcp-registry.cjs`) and global + project `SKILL.md` support.
- [x] Extended 16-category non-executing benchmark suite (`benchmarks.cjs`).
- [x] Multi-step checkpoint history, atomic batch rollback, Git stash/pop/conflicts/worktrees/approval-gated push, PATH-detected host test runners (`npm`, `pytest`, `go`, `cargo`, `dotnet`), Projects dashboard, multi-tab Editor, Explorer filter/create/delete/rename, Activity filter, and Diagnostics JSON export.
- [x] Dedicated documentation deliverables under `docs/` (`USER_MANUAL.md`, `ARCHITECTURE.md`, `SECURITY_MODEL.md`, `TROUBLESHOOTING.md`).
- [x] Fresh unsigned package built and verified at `release/phase63` (131873519 bytes, `release.test.cjs` packaged checks 2/2, packaged `acceptance.cjs --controls` passed).

## Completed in Phase 64 (unsigned local build)

- [x] Bounded tool-enabled autonomous coding loop (`agent-loop.cjs`) with repeat detection and approval-only staged proposals, plus multi-language `repair()` in `planning.cjs`.
- [x] Direct provider adapters (`providers.cjs`: OpenAI-compatible, OpenRouter, Groq, Cerebras, NVIDIA, Mistral, Gemini, Anthropic, LM Studio, llama.cpp), circuit breakers, exponential backoff, `ZERO_COST` gating, and DPAPI `safeStorage` credential vault (`credentials.vault`).
- [x] Dynamic local Ollama model download, user digest pinning, and configurable `num_ctx`/`num_predict` (`inference.cjs`, `resources.tsx`).
- [x] Local 256-dim vector embeddings index (`embeddings.cjs`), optional Ollama loopback embeddings, multi-language AST/symbol/def/ref extraction (`ast-parser.cjs`), and transparent at-rest SQLite field encryption (`db-crypto.cjs`).
- [x] Multi-agent DAG task dependency coordinator with automatic role selection (`dag-team.cjs`).
- [x] Pure-Node PNG pixel-diff visual baselines, loopback static preview server, and optional local Ollama vision critique (`visual-studio.cjs`).
- [x] Opt-in interactive stdin-enabled PowerShell xterm.js terminal (approval-gated, blocked in Docker isolation).
- [x] Fresh unsigned package built and verified at `release/phase64` (131886197 bytes, `release.test.cjs` 2/2, packaged `acceptance.cjs --controls` passed).

## Still open / blocked externally

- [x] Non-Ollama packaged regression suite passed on `release/phase64` (`interaction`, `isolation`, `journey`, `migration` with GPU compositing, `browser-check`, `gradle-check`, `free-route` incl. live desktop cancellation, `Docker Git`, `controls`, `checkpoints`, `workstation`, `deep`).
- [x] Added and ran `.github/workflows/windows-test.yml` on GitHub Actions (`windows-latest` run `52913811440` passed in 3m13s).
- [x] Pulled pinned Ollama models (`llama3.2:1b`, `qwen2.5-coder:14b`) and passed live-Ollama packaged tests (`automatic`, `discovery`, `eight-desktop`, full packaged `acceptance.cjs` with `axe` `[]` at 1150/390 px).
- [x] Added `findDocker()` resolution across per-user Docker Desktop, Program Files, and `PATH` (`docker-tools.cjs`, `isolation.cjs`, `gradle.cjs`), rebuilt pinned Docker images (`abhiforge-tools:1`, `abhiforge-maven:1`), and passed `docker-tools.test.cjs` 4/4 (Docker Git, Docker OpenCode budget, missing-pin guard, isolated desktop).
- [x] Passed full packaged `node acceptance.cjs --gateway` on `release/phase64` (FreeLLMAPI catalog connect/restart/disconnect, OpenCode, Llama/Qwen, `axe` `[]` at 1150/390 px, checkpoint recovery).
- [x] Pruned 696+ stale `.evidence-*` dirs and 17 obsolete `release/*` directories (kept `0.5.0` baseline and `phase64`).
- [x] Committed working tree locally and tagged `phase-64`; pushed `main` (`f8a7132`) and tag `phase-64`.
- [x] Reviewed FreeLLMAPI `0.16.92` `app.asar` routing (`resolveRequestedIdToTieredMembers` exact `memberId` match), updated SHA-256 pin in `free-route.cjs`, and passed live `free-route.test.cjs` 5/5 (both dev and packaged `release/phase65`).
- [x] Rebuilt and verified `release/phase65` (`131886339` bytes, SHA-256 `4C763A4300E123CB7BEB4D4AC622784C0E2F1CC791FE2DC23488A84B84A2B904`) containing both `findDocker()` and the FreeLLMAPI `0.16.92` pin; pruned `release/phase64`.
- [x] Committed locally and tagged `phase-65` (pushed, CI run `52933539467` passed).
- [x] Completed Phases 66–73 implementation & tests (`providers.cjs` onboarding/capability probes/readiness, `quota-manager.cjs` ZERO_COST failover & handoff, `mcp-client.cjs` real stdio discovery/execution, `planning.cjs` task `dependsOn` UI & handoffs, `visual-loop.cjs` vision critique & bounded UI remediation, `task-recovery.cjs` persistent agent run resume/dismiss, `exec-benchmarks.cjs` executable coding benchmarks, `perf.cjs` + `scripts/perf-report.mjs`, `update-manifest.cjs` signed HTTPS validator).
- [x] Packaged and verified `release/phase66` (`131895996` bytes, SHA-256 `92547DA7F4ACD5625FCC623D01413B4AF6DC1AC9A65FEC09C10B6E8C84B22D4E`, `release.test.cjs` 2/2, packaged `acceptance.cjs --controls` passed); pruned `release/phase65`.
- [x] Committed locally and tagged `phase-66` (pushed, CI run `52941848887` passed).
- [x] Completed application-level DB + executable rollback (`update-rollback.cjs`), final `release/phase68` Windows x64 installer (`131900019` bytes, SHA-256 `6E4E4C3AF2BFEA02294E44EAF756AD4C501F1169213CF6A628BB17EBB8076148`), full 64/64 offline regression, packaged `acceptance.cjs --controls`, and `docs/RELEASE_CHECKLIST.md` (`MASTER_PROMPT.md` §34 audit).
- [x] Committed locally and tagged `phase-68` (pushed, CI run `52951321783` passed; final follow-up committed locally as `phase-68-final`).
- [ ] Production CA code signing, timestamping, and live signed HTTPS update feed deployment (external: requires purchased CA certificate + HTTPS release hosting).
- [ ] Windows Sandbox mid-NSIS interrupted-upgrade lifecycle & production release publishing (external: requires Sandbox/Hyper-V host + signed installer).
- [ ] Independent OpenRouter billing/usage check (external: confirm `$0.00` in your OpenRouter dashboard).
- [ ] Formal legal counsel sign-off only if ever reversing the decision to keep OpenCode 1.19.6 excluded.

See PROJECT_STATE.md and TEST_STATUS.md for completed work and test evidence.
