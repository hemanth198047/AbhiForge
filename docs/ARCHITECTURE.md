# AbhiForge Architecture Overview

## Process Model

AbhiForge is a modular Electron + React/TypeScript monolith with strict process isolation:

- **Renderer (`ui.tsx`, `panels.tsx`, `resources.tsx`):** Sandboxed Chromium renderer (`sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`) communicating strictly through `preload.cjs` IPC bindings.
- **Main Process (`main.cjs`):** Owns SQLite (`sessions.sqlite`), filesystem boundaries, approval dialogs, Git/terminal execution, local inference dispatch, and audit logging.
- **Worker Processes:**
  - `team-worker.cjs`: Short-lived per-request inference worker with parent acknowledgment.
  - `project-worker.cjs`: Isolated in-memory TypeScript project checker (`--max-old-space-size=1024`, 2-minute timeout).
  - `analysis-server.cjs` / `inventory-server.cjs`: Bundled path-only stdio MCP servers.

## Core Modules

| Module | Responsibility |
| --- | --- |
| `inference.cjs` | Local Ollama pinned-digest verification, ledger budgets, streaming, and host hardware detection |
| `routing.cjs` | 16 routing profiles, task classification, provider discovery catalog, conversation compaction, token savings |
| `modes.cjs` | 10 development modes, prompt templates, slash commands, stack detection |
| `gateway.cjs` / `free-route.cjs` | Read-only FreeLLMAPI listener verification and single pinned OpenRouter free Q&A route |
| `engine.cjs` / `opencode-budget.cjs` | Local OpenCode CLI wrapper with loopback budget relay (host or Docker) |
| `memory.cjs` / `repo-intel.cjs` | Streaming SQLite indexer, persistent stat metadata, `AGENTS.md`/`CLAUDE.md` loader, content search, BM25 ranking, API/DB/dependency extraction |
| `controls.cjs` / `git-bin.cjs` | Four-tier permission model, audit log retention, fixed-argv commands, Git executable resolver |
| `checkpoints.cjs` / `repository.cjs` | Atomic file replacement, multi-step checkpoint history, batch rollback, Git operations |
| `isolation.cjs` / `docker-tools.cjs` / `docker-git.cjs` / `gradle.cjs` | Offline `--network=none` Docker Desktop runners with pinned images |
| `quality.cjs` / `typecheck.cjs` / `project-check.cjs` / `journey.cjs` | ESLint, multi-node cycle detection, TypeScript checking, Chromium previews, Edge journeys |
| `security.cjs` | Per-project data-sharing policies, offline OWASP heuristic scan, external scanner runner |
| `skills.cjs` / `mcp-registry.cjs` | Project + global `SKILL.md` grants and SQLite-backed external MCP registry |
| `team.cjs` / `scheduler.cjs` / `benchmarks.cjs` | Multi-file proposals, 2-slot queues, 9-case & 16-category benchmarks |
| `recovery.cjs` | Electron `safeStorage` encrypted project history backups |

## Persistence

`sessions.sqlite` stores `schema_meta`, `sessions`, `proposals`, `checkpoints`, `inventory`, `metadata`, `notes`, `project_meta`, `responses`, `usage`, `budgets`, `audit`, `isolated_projects`, `preferences`, `project_policies`, `skill_grants`, `mcp_servers`, and `openrouter_attempts`. Journal mode stays `DELETE` for backwards compatibility with `0.5.0` rollback copies.
