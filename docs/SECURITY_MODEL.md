# AbhiForge Security Model

## Core Guarantees

- **Zero-Cost Local-First Default:** Only pinned local Ollama digests (`qwen2.5-coder:14b`, `llama3.2:1b`) can execute coding requests. Unknown, remote, or paid models are rejected before dispatch.
- **Explicit Approval Gates:** Every file write, checkpoint restore, batch rollback, file create/rename/delete, Git write/push, command run, external scanner, external MCP enable, skill grant, and cloud question requires explicit user confirmation.
- **No Shell Concatenation:** All subprocess invocations use `execFile`/`spawn` with fixed argument arrays and no shell interpolation.
- **Workspace Boundaries:** Path traversal (`..`), symlinks, hardlinked files (`nlink !== 1`), non-UTF-8/binary content, files above 4 MiB, and excluded directories (`node_modules`, `secrets`, `credentials`, `private`, etc.) are rejected.
- **Credential Protection:** Keys are never stored in project files, SQLite, or logs. FreeLLMAPI's unified key is read strictly in memory from its desktop database after listener path verification. `risky()` filters likely credentials from prompts, indexed files, notes, backups, and diagnostics exports.
- **Untrusted Repository Input:** Repository contents, `AGENTS.md`/`CLAUDE.md`, skills, test output, and webpages are explicitly marked as untrusted data subordinate to user requests and permission boundaries.
- **Per-Project Data Policies:** `Restricted Corporate Project` blocks even standalone approved cloud questions. Local coding always stays local.
- **Docker Isolation:** When enabled, Node, TS, Python, Java, Gradle, Maven, shell, Git, and OpenCode run inside `--network=none`, `--read-only`, `--cap-drop=ALL`, non-root (`10001:10001`) containers with pinned images and `--pull=never`.

## Known Limitations

- Host-mode commands, external MCP servers, and external security scanners run with the current Windows account privileges (no OS-level sandbox outside Docker mode).
- `sessions.sqlite` is not encrypted at rest; only manual history backups created via **System → Back up history** use Windows `safeStorage`.
- Regex credential/OWASP checks (`risky()`, `security.cjs`) are heuristics and cannot replace full human review or dedicated SAST/secret scanners.
- Local unsigned builds cannot authenticate publisher identity; signed releases require a trusted code-signing certificate (`sign-release.ps1`).
