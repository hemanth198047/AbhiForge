# AbhiForge Troubleshooting Guide

## Ollama or Local Models Unavailable

- Confirm Ollama is running on `http://127.0.0.1:11434` (`ollama list`).
- Only the exact pinned digests in `inference.cjs` (`qwen2.5-coder:14b`, `llama3.2:1b`) are eligible for coding. Other installed models appear as **Disabled** in **Models**.
- Use **Models → Scan Ollama** after starting Ollama or freeing VRAM.

## FreeLLMAPI Shows "Listener unverified" or "Blocked"

- Confirm the installed FreeLLMAPI desktop app is running on `127.0.0.1:31415`.
- FreeLLMAPI cloud questions require a non-isolated workspace and a policy other than `Restricted Corporate Project`.
- Only `openrouter:liquid/lfm-3-1.7b:free` is enabled when the gateway archive hash, public zero pricing, and rolling quota checks all pass.

## Docker Isolation Fails

- Start Docker Desktop (Linux engine) and verify the required pinned images are pulled locally (`--pull=never`).
- For Docker Git, OpenCode, and offline Maven compile/test, run `node docker-tools.cjs` from the trusted checkout to build the pinned images.
- Missing images or unsupported Git layouts fail closed without falling back to host execution.

## Missing Files in Explorer or Index

- Confirm the file is UTF-8, ≤ 4 MiB, not a symlink/hardlink, not matched by `.gitignore`, and not in an excluded directory (`node_modules`, `dist`, `build`, `out`, `secrets`, etc.).
- Files flagged by the heuristic credential scanner are withheld from indexing and inference.
- Click **Memory → Reindex** after external changes.

## Git Errors

- Ensure Git for Windows is installed (or `git.exe` is on `PATH`).
- Commit requires **exactly** the selected file to be staged with no further unstaged edits.
- Checkpoint restore refuses to overwrite if the file changed on disk or Git `HEAD` moved since the edit.

## Release & Signing Errors

- `verify-release.ps1` without `-LocalBuild` intentionally rejects unsigned builds.
- Windows Sandbox guest tests require Windows Sandbox / Hyper-V enabled on the host.
- Signed builds require a valid trusted code-signing certificate with private key matching `-SignerSha256`.
