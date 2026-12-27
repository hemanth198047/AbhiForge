# AbhiForge
AbhiForge

## Windows local workflow

Use Node 24, Git and running Ollama with the installed qwen2.5-coder:14b digest pinned in main.cjs. Run npm.cmd ci then npm.cmd start. Run npm.cmd run build before npm.cmd test. Tests generate isolated .evidence-* Git workspaces, profiles and screenshots.

Open a trusted folder, select a small source file in the explorer, describe a change and review the diff. Approve replacement only after review. Run tests executes node --test with account privileges. Keep backups. Prompts, selected source and replies persist locally in the Electron userData SQLite database. Avoid sensitive files and secrets. FreeLLMAPI is used only for authenticated catalog checks.

## FreeLLMAPI Desktop

Start the installed Windows app on 127.0.0.1 port 31415. Select Connect FreeLLMAPI to allow startup and manual catalog checks. Disconnect revokes that preference. The main process checks the listener path and reads only the unified key from the installed desktop settings database in read-only mode. Schema or installation changes can break this integration. No key is copied into AbhiForge storage. Only counts and connection status reach the renderer.

Run npm.cmd test -- --gateway for the live integration test with the installed gateway and local model. Available models have unknown pricing and are excluded from generation.
Select Qwen Coder 14B or Llama 3.2 1B after opening a project. The full acceptance test requires both installed digests. Generation always uses direct Ollama. Cancel keeps the draft. Discard proposal keeps the original source.

## Edit recovery

After applying a change, expand Checkpoint to review the reverse diff. Restore checkpoint requires approval and refuses changed content or a different detected Git HEAD. Snapshots persist in the local SQLite database. Recovery covers the most recent edit to that file. Git history and staging stay untouched. Run node --test checkpoints.test.cjs for the recovery suite.

## OpenCode review

On Windows x64, choose Qwen Coder and select Review with OpenCode to inspect the current file. The CLI runs in a temporary working directory with separate app data, a restricted environment, the local Ollama provider and tools denied. This is configuration isolation, not an OS sandbox. Use trusted, non-sensitive demo projects. Review does not apply edits.
