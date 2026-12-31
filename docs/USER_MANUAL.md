# AbhiForge User Manual

## Getting Started

1. Install Node.js 24, Git for Windows, and Ollama locally.
2. Pull the verified local models (`qwen2.5-coder:14b` and optionally `llama3.2:1b`) matching the digests pinned in `inference.cjs`.
3. Run `npm.cmd ci` and `npm.cmd start` (or launch a packaged Windows build from `release/`).
4. Click **Open project** and select a disposable or trusted local repository folder.

## Workspace Panels

- **Chat:** Streaming local edit generation with diff review, checkpoint restore, development mode selector (`ASK`, `PLAN`, `BUILD`, `DEBUG`, `REVIEW`, `DESIGN`, `TEST`, `ARCHITECT`, `SECURITY`, `AUTONOMOUS`), slash commands (`/plan`, `/debug`, `/review`, `/compact`, `/help`), prompt templates, and conversation compaction.
- **Editor:** Monaco code editor with multi-file tabs (up to 8 recent files), live system/light/dark theme sync, dirty-close protection, and reviewed save (`Review draft`).
- **Terminal:** Fixed-argv command runner (`node`, `git`, `python`, `java`, and PATH-detected `npm test`, `pytest`, `go test`, `cargo test`, `dotnet test`), plus Docker offline runners when **Isolate tests** is enabled.
- **Git:** Status, diff, stage/unstage, local single-file commits, branch list/switch/create, stash/pop, merge-conflict alerts, worktree list, and approval-gated `Push`.
- **Memory:** Streaming SQLite index with persistent metadata cache, `AGENTS.md`/`CLAUDE.md` instruction loading, project notes, structured project memory, literal content search, local BM25 ranking, local Qwen meaning search, repository intelligence map (API routes, DB entities, dependencies, tests), project/global `SKILL.md` grants, and local/external MCP registry.
- **Team:** Up to 8-file local planning/edit/review proposals, 2-slot saved-task queue, optional Llama review, 9-case benchmark, and extended 16-category benchmark.
- **Quality:** ESLint checks, multi-node JS/TS circular import detection, TypeScript snapshot and full-project checker, static HTML preview, inline interaction checks, and Edge browser journeys.
- **Security:** Per-project data-sharing policy selector, offline OWASP static audit, and external scanner detection/execution (`gitleaks`, `semgrep`, `osv-scanner`, `npm audit`).
- **Models:** Hardware diagnostics (GPU/VRAM, RAM, CPU, disk), 16 routing profiles, daily attempt budget, token-savings breakdown, recommended local model catalog, provider discovery catalog, and optional pinned FreeLLMAPI Q&A route.
- **Projects:** Multi-project overview of permission, mode, tasks, pending edits, and usage across opened repositories.
- **Activity & System:** Filterable audit log, SQLite health check, encrypted history backup/recovery (`safeStorage`), and JSON diagnostics export.

## Permission Levels

- **Read only (default):** Browse, inspect, generate unapplied proposals.
- **Workspace edit:** Apply reviewed edits, restore checkpoints/batches, create/rename/delete files.
- **Approved commands:** Run tests, terminal commands, Git operations, benchmarks, external scanners, model load/unload, browser journeys, and Docker toggle.
- **Restricted autonomous:** Bounded Team proposals, OpenCode edits, and 3-attempt Node repair loop (every write still requires approval).

## Backups & Upgrades

Use **System → Back up history** to create an encrypted per-project snapshot of notes, sessions, proposals, and checkpoints via Electron `safeStorage`. Always back up source trees separately with Git.
