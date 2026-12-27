# AbhiForge
AbhiForge

## Windows local workflow

Use Node 24, Git and running Ollama with the installed qwen2.5-coder:14b digest pinned in main.cjs. Run npm.cmd ci then npm.cmd start. Run npm.cmd run build before npm.cmd test. Tests generate isolated .evidence-* Git workspaces, profiles and screenshots.

Open a trusted folder, select a small top-level source file, describe a change and review the diff. Approve replacement only after review. Run tests executes node --test with account privileges. Keep backups. Prompts, selected source and replies persist locally in the Electron userData SQLite database. Avoid sensitive files and secrets. FreeLLMAPI is probed without credentials and cannot receive prompts.
