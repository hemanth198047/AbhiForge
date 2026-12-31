# AbhiForge
AbhiForge

## Windows local workflow

For Docker Git, OpenCode and offline Maven compile/test, build the optional images with `node docker-tools.cjs` and enable **Isolate tests**. See [Windows setup](WINDOWS.md#building-the-optional-offline-tools) for approved dependencies, Git mount permissions and local model routing.

Use Node 24, Git and running Ollama with the installed qwen2.5-coder:14b digest pinned in inference.cjs. Run npm.cmd ci then npm.cmd start. Run npm.cmd run build before npm.cmd test. Tests generate isolated .evidence-* Git workspaces, profiles and screenshots.

Open a trusted folder, select a small source file in the explorer, describe a change and review the diff. Approve replacement only after review. Run tests executes node --test with account privileges. Keep backups. Prompts, selected source and replies persist locally in the Electron userData SQLite database. Avoid sensitive files and secrets. Optional FreeLLMAPI questions are separate from local coding.

## FreeLLMAPI Desktop

In a non-isolated workspace, use the Check free route button in Models to fetch public OpenRouter pricing and inspect quota without inference. Review and send requires separate approval for each question. Only the entered text is included, without automatic file or history attachments. Provider retention policies apply. Replies are temporary plain text. The project budget covers local coding only.

The reviewed gateway archive is pinned in free-route.cjs. Updates require a routing review before re-enabling inference. Only openrouter:liquid/lfm-3-1.7b:free can be sent. Missing or nonzero prices, custom endpoints, multiple enabled keys, unsupported limits and cooldowns block sends. No tools, paid add-ons or alternate models are requested. [OpenRouter free variants](https://openrouter.ai/docs/guides/routing/model-variants/free) and [limits](https://openrouter.ai/docs/api_reference/limits).

The local ledger enforces rolling limits of 20 requests/minute and 50/24 hours or lower catalog limits across projects. Failed sends count. It reconciles gateway history by route and time. Other clients outside this gateway are invisible, so displayed capacity is an estimate. HTTP 402, 403 and 429 block further attempts for at least 24 hours. Use ABHIFORGE_FREE_CHECK=1 with node --test free-route.test.cjs for the desktop pricing and cancellation test. It does not send a prompt.


Start the installed Windows app on 127.0.0.1 port 31415. Select Connect FreeLLMAPI to allow startup and manual catalog checks. Disconnect revokes that preference. The main process checks the listener path and reads gateway configuration, usage and the unified key from the installed desktop database in read-only mode. No key is stored in AbhiForge.

Run npm.cmd test -- --gateway for the live integration test with the installed gateway and local model. Available models have unknown pricing and are excluded from generation.
Select Qwen Coder 14B or Llama 3.2 1B after opening a project. The full acceptance test requires both installed digests. Generation always uses direct Ollama. Cancel keeps the draft. Discard proposal keeps the original source.

## Edit recovery

After applying a change, expand Checkpoint to review the reverse diff. Restore checkpoint requires approval and refuses changed content or a different detected Git HEAD. Snapshots persist in the local SQLite database. Recovery covers the most recent edit to that file. Git history and staging stay untouched. Run node --test checkpoints.test.cjs for the recovery suite.

## OpenCode review

On Windows x64, choose Qwen Coder and select Review with OpenCode to inspect the current file. The CLI runs in a temporary working directory with separate app data, a restricted environment, the local Ollama provider and tools denied. This is configuration isolation, not an OS sandbox. Use trusted, non-sensitive demo projects. Review does not apply edits.

## Workspace tools

Each project starts in Read only. Select a permission in the workspace toolbar. Increasing access opens a confirmation. The choice persists for this project.

* Read only permits browsing, local review and draft generation.
* Workspace edit adds Monaco editing, approved replacement and checkpoint restore. Choose Editor, change the file and select Review draft. Inspect the diff before applying. Reset draft abandons unsaved edits. Closing the window loses unsubmitted drafts.
* Approved commands adds the xterm console and Run tests. Choose node --version, node --test, git status or git diff --stat. The app uses fixed arguments, no shell, a 30 second timeout and bounded output. Git uses the standard Windows installation. Node uses Electron's embedded runtime. Commands run with your account permissions. Only use trusted projects.
* Restricted autonomous adds OpenCode edit with Qwen selected. Enter an instruction and review the one-file proposal. OpenCode has a two-step cap and cannot apply proposals directly. Each write requires separate confirmation.

Activity shows the latest 100 recorded actions for this project. The local audit table stores timestamps, action names and outcomes without command output, prompts or file contents. This log is not tamper-proof. It is separate from session and checkpoint storage.

Use npm.cmd test -- --controls for the shorter desktop controls suite. Use node --test controls.test.cjs checkpoints.test.cjs for focused tests.

## Git and pending edits

Open the repository root with Approved commands permission. Git shows recent commits and the selected file�s staged and unstaged changes. Staging and local commits require approval. A commit is refused when another file is staged or the selected file has further changes. Git hooks and filters can run, so use trusted projects. There is no automatic push. Reviewed drafts remain in Pending edits across file switches and restarts. Approval applies to one file at a time.

Terminal output streams during commands. Activity displays 100 events and retains 1,000 per project. Closing a modified editor asks before discarding unsaved text.

## Models and usage

Open Models to scan local Ollama and inspect the most recent FreeLLMAPI catalog. Load and Unload require approval and affect shared Ollama residency. Only the two pinned local digests are eligible for coding. Manual stays on one model. Fallback can try a second verified local model once after a retryable error. Quality prefers Qwen and Fast prefers Llama. The usage summary covers direct generation only. Unknown provider quotas are ineligible. No cloud keys or external inference are required.

## Memory

See [Windows guide](WINDOWS.md) for local search by meaning, project skills, read-only MCP tools and encrypted history recovery.

Memory streams directory entries without a project byte or entry cap. SQLite stores paths, hashes and outlines. A cancelled scan preserves the previous index. Files above 256 KiB are indexed by name without symbol extraction. Reindex after external changes. Text search queries the full index and returns at most 100 matches. JavaScript and TypeScript symbols come from Babel. Other languages use partial declaration matching. Git ignore rules, common generated directories and a credential heuristic filter the index. No scanner guarantees secret detection.

Direct edits can include the first 500 characters of project notes and up to four matching file outlines. File hashes are rechecked before use. Exact replies can be reused for one hour with matching project, model, prompt, source and supplied context. At most 50 replies remain in local storage. Cached edits require the same review and approval.

## Quality studio

Open Quality for local lint, file and test counts, credential warnings and simple two-way import checks. It examines the first 300 eligible indexed files. ESLint uses built-in rules without loading repository plugins. The credential detector is heuristic. This is a starting point for human review.

For a static HTML file, select Check layout to capture Chromium views at 390 and 1100 pixels and run axe. Use Prepare design fix to populate an editable local instruction. Review and approve the proposed diff and rerun Check layout. Scripts and external assets are intentionally blocked. This preview does not exercise interactive sites.

## Team and benchmark

In Team, choose Restricted autonomous for a bounded local run. Enter a task, select a role and specify up to eight existing eligible project files on separate lines. Qwen plans, proposes each edit, and reviews the results in separate calls. These roles share one model, so use human review before applying changes. No proposal writes files automatically. Run tests after approval.

Run benchmark measures nine short tasks per eligible model. It parses answers without executing generated code. The Adaptive profile ranks eligible results by passed checks and then time. These checks measure a narrow sample, not general coding ability.

Direct edits support @lines 10-15 followed by a task. The selected excerpt must fit 6 KB. Team accepts up to eight distinct files. For large files put a range after the path, such as src/main.ts @lines 40-75. Each selected excerpt must fit 6 KB. Unselected lines stay local and unchanged. The editor and checkpoints support 4 MiB per UTF-8 source file. Explorer pages contain 100 entries. Large reviews show the changed region with surrounding context. Static analysis skips files above 256 KiB.

Quality checks up to 100 syntax-valid TS and TSX files totaling at most 1 MiB from the first 300 indexed files. The in-memory TypeScript 5.9 checker uses bundled standard libraries and local imports. It reads selected root settings and skips external dependencies. Results may differ from a full project build.
Restricted autonomous mode offers up to three reviewed Node repair proposals per run. Applying a repair prompts for separate approval to rerun tests. The last rerun only verifies the result. Decline to stop. Restarting clears automatic follow-up, preserving saved edits and proposals.
On Windows with JAVA_HOME set to a JDK supporting source-file mode, Terminal offers java -ea Test.java. Use a standalone Test.java at the project root. With Docker isolation enabled this runs in the pinned JDK instead. The isolated command javac + java -ea Test compiles indexed Java sources before running the root Test class. Approve only trusted code.
Run node eight-live.test.cjs with local Qwen available to verify eight proposals and meaning search over a disposable copy of JavaScript dependencies.
In Team, enable Request two file edits at once for independent files. The planner and final review still run separately. Ollama may queue requests. Each request counts toward the configured local limit. Failed batches stop before proposals are saved.
Memory uses the most recent successful scan in this session for notes, skills, MCP and meaning search. Reindex after file changes. Test inventory streams paths in groups of 500. Semantic ranking retains up to 80 preliminary candidates before the local model input limit.
Quality > Test inline interaction requires Approved commands or higher and separate confirmation. Use trusted standalone HTML up to 1 MiB. Two temporary sandboxed Chromium views allow inline scripts, block external assets and check whether clicking a visible non-submit button changes text or control state within 350 ms. This is a smoke check. Check layout still blocks scripts.
Within one session, reindexing can reuse a file when device, file ID, size, change time and modification time match. Restart for a cold scan. Context selection rechecks source hashes. The optional stress fixture uses more than 1 GiB of temporary disk space. Set ABHIFORGE_LARGE=1 and run node large.test.cjs.
For a JS or TS file above 6 KB, name one top-level declaration exactly in Chat or Team. For example, ask to update calculateTotal. Selection is case-sensitive. The selected lines appear in the conversation. If ambiguous, use an explicit @lines range. Each excerpt must fit 6000 bytes.
The packaged test suite includes automatic.test.cjs and eight-desktop.test.cjs. They use the verified local Qwen model, scripted dialogs and disposable projects.
Python files above 6 KB support exact function names, class names and qualified methods such as Basket.cost. Decorators are included. The local syntax parser does not import or execute project code. Use @lines for ambiguous or oversized targets.
JavaScript and TypeScript support qualified methods on named top-level classes, for example Bill.total. Use the word overloads with a qualified name to select adjacent signatures and their implementation. Ambiguous names and shared lines require explicit ranges.
Team runs planning, each file edit and review in separate short-lived processes. The desktop reserves each request against the project limit before launch. Workers receive prompts over IPC, run under the current account and use the pinned local Ollama models. Process separation is not OS confinement.
With Restricted autonomous permission, select Include in queue for two to eight unfinished Team tasks with distinct files (eight files total). Two tasks run concurrently. Retry each unchanged task once repeats planning, edits and review for tasks that produced no changes. This consumes additional local requests. Errors and cancellations stop the queue. All source snapshots must still match before proposals are saved together. Review each file separately and mark tasks Done manually.

Quality reads a root tsconfig.json for snapshot file selection, strictness, unused checks and path aliases. The snapshot covers up to 100 TS/TSX files and 1 MiB within the first 300 indexed files. Compiler target and bundled libraries stay fixed. Inherited settings, project references, plugins and dependency types are excluded.

For multi-file previews, supply project-relative CSS and classic JS paths on separate lines. Styles precede the HTML and scripts follow it in list order. The combined limit is 1 MiB. Linked resources and module imports remain blocked.

In large JS/TS files use qualified names such as Shop.Cart.total.compute for nested functions or factory.value for local variables inside a named arrow function. Use qualified names for nested Python definitions too. Use explicit ranges for ambiguous names.
With Isolate tests enabled in Chat, Terminal offers node --test Test.ts. It uses the pinned offline Node image and requires a root Test.ts with erasable TypeScript syntax. Local .ts and JS sources are copied into the filtered snapshot. No packages are installed and the command has no host fallback.

Team can optionally retry temporary local inference failures. Each task can retry at most once across both options. Limits, cancellation and approval still apply.

For larger TypeScript workspaces, open Quality and select Check TypeScript project. The worker follows local project references, configuration inheritance and aliases without installing dependencies or running project scripts. See WINDOWS.md for limits. From a source checkout you can also use node scripts/check-project.mjs with the project folder as the argument.

OpenCode proposal and review generations count against the local daily project limit. Models shows attempt and reported token totals. OpenCode remains local.

Terminal can run gradle --offline check with test isolation enabled. See WINDOWS.md for the pinned Gradle image, supported snapshot and limitations. Source tools for previewing Gradle inputs and testing browser module journeys are documented in scripts/README.md.
