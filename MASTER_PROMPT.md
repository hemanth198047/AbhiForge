# MASTER DEVELOPMENT PROMPT — ABHIFORGE

## 1. Mission

Act as a principal software architect, senior full-stack engineer, AI infrastructure engineer, UI/UX designer, cybersecurity engineer, QA automation specialist and DevOps engineer.

Build a complete, production-quality, local-first autonomous AI software engineering desktop application named AbhiForge.

The application must provide a development experience comparable to Claude Code, Codex, Cursor and other leading agentic coding applications while primarily utilizing legitimate free AI inference resources and locally hosted open-source models.

This is NOT another AI chatbot, API playground, model aggregator or superficial wrapper around multiple LLMs.

It must be a genuine software engineering platform capable of taking a software project from an initial idea through requirements, architecture, implementation, UI design, testing, security validation, documentation, deployment preparation and maintenance.

The primary objective is to significantly reduce dependency on paid AI subscriptions and their usage limitations without sacrificing engineering quality unnecessarily.

## 2. Target environment

Optimize the application for the following computer:

- Windows 10, 64-bit
- NVIDIA RTX 3060 with 12 GB VRAM
- 32 GB system RAM
- 1 TB SSD
- Visual Studio Code
- IntelliJ IDEA
- PowerShell
- Optional WSL2 and Docker
- Existing FreeLLMAPI installation
- Existing local AI infrastructure, where available

The existing FreeLLMAPI endpoint may be http://127.0.0.1:31415/v1.

Discover and validate it instead of assuming it is operational.

Support Windows natively. Do not require WSL or Docker for ordinary application usage unless technically unavoidable.

The application must run locally without mandatory cloud hosting.

## 3. Non-negotiable development principles

- Reuse mature open-source projects wherever possible.
- Never reinvent functionality that is already available through reliable libraries, SDKs, repositories, skills or MCP servers.
- Prefer integration over unnecessary forking.
- Verify repository ownership, license, security, maintenance status and compatibility.
- Pin dependency versions and record upstream commit identifiers.
- Never silently introduce paid dependencies.
- Do not use mock implementations as completed features.
- Never claim a feature works without testing it.
- Do not build unnecessary microservices.
- Do not overengineer.
- Maintain clean architecture and modular boundaries.
- Prioritize working software over extensive speculative documentation.
- Use incremental development with verified milestones.
- Avoid unnecessary questions when a safe, reversible engineering decision can be made.
- Ask for approval before destructive actions, external publishing, sensitive data transfers or financial commitments.

## 4. Zero additional AI expenditure policy

Implement a strict ZERO_COST mode enabled by default.

This mode must:

- Use only explicitly verified free inference allowances or local models.
- Block paid inference requests.
- Block automatic paid-tier upgrades.
- Prevent accidental billing.
- Track provider-specific quota consumption.
- Stop requests before known quota limits are exceeded.
- Distinguish free, trial, credit-based, paid, local and unknown-cost models.
- Treat unknown pricing as ineligible until verified.
- Display quota reset information when available.
- Respect provider rate limits and terms of service.
- Never use stolen API keys, unauthorized accounts, reverse-engineered private endpoints or authentication bypasses.
- Never create multiple accounts to evade quotas.
- Never circumvent CAPTCHAs or provider restrictions.
- Never assume that a free API key guarantees unlimited free usage.

Provide optional paid provider support only behind explicit user authorization, configurable spending limits and a separate opt-in mode.

The application must remain useful even when no cloud free quota is available.

## 5. Open-source repository discovery and reuse

Before implementing core functionality, investigate existing repositories, including:

- tashfeenahmed/freellmapi
- cheahjs/free-llm-api-resources
- anomalyco/opencode
- Aider-AI/aider
- block/goose
- cline/cline
- All-Hands-AI/OpenHands
- BerriAI/litellm
- ollama/ollama
- ggml-org/llama.cpp
- zilliztech/GPTCache
- tree-sitter/tree-sitter
- microsoft/playwright
- browser-use/browser-use
- semgrep/semgrep
- gitleaks/gitleaks
- shadcn-ui/ui
- microsoft/monaco-editor
- xtermjs/xterm.js
- nextlevelbuilder/ui-ux-pro-max-skill
- anthropics/skills
- modelcontextprotocol/servers

Also discover better alternatives and actively maintained successors where applicable.

Create a concise REUSE_MATRIX.md containing:

- Repository name and URL
- Functionality provided
- License
- Integration mechanism
- Compatibility
- Security considerations
- Maintenance status
- Selected or rejected decision
- Reason for decision

Prefer OpenCode as the initial coding-agent foundation if its verified interfaces satisfy the requirements.

Do not install every repository indiscriminately.

Choose one primary coding engine and add secondary engines only where they solve demonstrated capability gaps.

## 6. Free AI resource discovery engine

Build a dedicated module named Free AI Resource Hub.

It must discover legitimate free AI resources from:

- FreeLLMAPI
- Public provider documentation
- Curated GitHub repositories
- Official model catalogs
- Official pricing pages
- Open-source inference gateways
- User-configured endpoints
- Locally installed models

Investigate free or developer-tier offerings from Google Gemini, Groq, Cerebras, OpenRouter, NVIDIA, Mistral, GitHub Models, Hugging Face, Cloudflare Workers AI, Cohere, OpenCode Zen and other legitimate providers.

Do not assume these providers currently offer free quotas. Verify current eligibility and terms.

Support periodic resource discovery and catalog refresh.

For every discovered resource, maintain:

- Provider name
- Official website
- Registration URL
- API documentation
- API base URL
- Authentication method
- Model identifiers
- Context windows
- Output limits
- Free quota
- Request limits
- Token limits
- Quota reset rules
- Geographic restrictions
- Tool-calling support
- Structured output support
- Vision support
- Streaming support
- Data retention policies
- Commercial-use restrictions
- Last verification timestamp
- Source evidence
- Health status
- Confidence level

Separate discovered resources from verified and enabled resources.

Never automatically execute code from a newly discovered repository.

## 7. Provider onboarding wizard

Provide a guided setup experience that a beginner can understand.

The wizard must:

1. Detect installed inference tools.
2. Detect FreeLLMAPI and Ollama.
3. Discover existing compatible local endpoints.
4. Display available legitimate free providers.
5. Explain how to register for each provider.
6. Open official registration pages.
7. Explain how to generate API keys.
8. Securely collect keys.
9. Validate each key with a minimal request.
10. Retrieve available models.
11. Test streaming and tool calling.
12. Register verified models.
13. Configure quota rules.
14. Enable appropriate routing.
15. Display a readiness report.

Never store plaintext API keys in project files, application logs, prompts or Git repositories.

Use Windows Credential Manager or another appropriate secure credential store.

## 8. Unified inference gateway

Build a unified inference abstraction supporting:

- FreeLLMAPI
- Direct provider APIs
- OpenAI-compatible APIs
- Anthropic-compatible APIs
- Gemini-compatible APIs
- Ollama
- llama.cpp
- LM Studio
- Custom local or remote endpoints
- LiteLLM where beneficial

Support:

- Streaming
- Tool calling
- Structured outputs
- JSON schema validation
- Vision input
- Embeddings
- Cancellation
- Timeout management
- Request queues
- Concurrency control
- Exponential backoff
- Circuit breakers
- Automatic failover
- Model health checks
- Quota-aware routing
- Provider-specific capabilities

Avoid duplicating gateway functionality already provided by FreeLLMAPI or LiteLLM.

Prevent double-counting quotas when the same upstream provider is available through multiple gateways.

## 9. Intelligent model routing engine

Never select a model solely because it has the largest free token allowance.

Classify every task by:

- Complexity
- Required reasoning ability
- Programming language
- Context size
- Required output length
- Tool-calling requirements
- Vision requirements
- Privacy sensitivity
- Latency tolerance
- Available quota
- Historical success rate

Maintain a capability and quality score for every model.

Implement routing profiles:

- Best Quality
- Balanced
- Fast
- Local Only
- Maximum Token Savings
- Architecture
- Frontend
- Backend
- UI Design
- Testing
- Security
- Documentation

Use capable models for complex work and smaller local models for routine work.

Prefer model stickiness within a task.

When switching models, transfer a compact structured task state instead of replaying the entire conversation.

Provide a clear explanation of why a model was selected.

Never represent an alternative model as an actual Claude or GPT model.

## 10. Model benchmarking laboratory

Build a lightweight evaluation suite to determine which available models perform best for actual development tasks.

Benchmark:

- Java
- Spring Boot
- Python
- JavaScript
- TypeScript
- React
- SQL
- HTML and CSS
- Android
- Debugging
- Architecture reasoning
- Tool calling
- Multi-file editing
- Structured output
- Instruction following
- Security awareness

Use executable tests wherever possible.

Measure:

- Correctness
- Compilation success
- Test pass rate
- Tool-call reliability
- Latency
- Token consumption
- Quota consumption
- Regression rate
- Number of repair attempts

Do not consume large amounts of free quota through unnecessary benchmarking.

Cache benchmark results and refresh selectively.

## 11. Local AI infrastructure

Integrate Ollama and other appropriate local inference engines.

Detect:

- GPU model
- Available VRAM
- System RAM
- Available disk space
- Installed models
- Supported acceleration

Recommend hardware-appropriate quantized models from relevant Qwen, DeepSeek, Gemma, Llama and other coding-capable model families.

Verify model licenses and actual hardware requirements.

Prefer 7B–8B quantized models initially and evaluate suitable 14B models where practical.

Do not automatically download large models without displaying disk requirements and obtaining approval.

Use local models for:

- Context summarization
- Documentation
- Simple code generation
- Classification
- Embeddings
- Repository indexing
- Routine analysis
- Memory extraction
- Offline development assistance

Provide model download, update, start, stop and resource monitoring capabilities.

## 12. Claude Code-inspired desktop experience

Create an original professional desktop interface with interaction patterns comparable to Claude Code.

Do not copy proprietary branding, logos or protected assets.

The interface must be bright, elegant, calm, professional and exceptionally usable.

Support light and dark themes.

The primary workspace must include:

- Project sidebar
- Recent projects
- Conversation history
- Central streaming AI conversation
- Model selector
- Routing profile selector
- Prompt composer
- File and folder attachments
- File references using @ mentions
- Slash commands
- Task progress
- Tool execution cards
- File modification summaries
- Inline code diffs
- Approval controls
- Integrated terminal
- File explorer
- Code editor
- Browser preview
- Git changes
- Test results
- Token usage
- Provider status
- Persistent memory indicator

Avoid generic AI-generated dashboard aesthetics, excessive gradients, oversized cards, decorative icons and unnecessary visual clutter.

Use professional typography, consistent spacing, accessible colors and polished interaction states.

Support keyboard shortcuts and resizable panels.

## 13. Autonomous coding engine

Integrate a proven coding-agent engine instead of writing a fragile agent loop from scratch.

Support:

- Repository inspection
- File reading
- File creation
- File modification
- Multi-file patches
- Semantic code search
- Symbol search
- Dependency inspection
- Terminal execution
- Build execution
- Test execution
- Error interpretation
- Debugging
- Refactoring
- Documentation generation
- Git inspection
- Controlled commits
- Browser testing
- Checkpoints
- Rollback

The agent must follow a controlled loop:

Understand → Inspect → Plan → Implement → Validate → Repair → Review → Complete.

Implement cancellation, pause, resume and recovery.

Prevent infinite loops through configurable iteration limits and progress detection.

## 14. Development modes

Provide distinct modes:

ASK — Answer questions without modifying files.

PLAN — Analyze requirements and prepare implementation plans.

BUILD — Implement approved tasks.

DEBUG — Investigate and repair defects.

REVIEW — Review code without making unapproved modifications.

DESIGN — Improve UI and UX.

TEST — Generate and execute tests.

ARCHITECT — Analyze architecture and system design.

SECURITY — Perform security reviews.

AUTONOMOUS — Execute a bounded development plan with appropriate approvals.

Allow switching modes without losing project context.

## 15. Persistent project memory

This is a critical requirement.

The application must remember project state across:

- Conversations
- Model changes
- Application restarts
- Computer restarts
- Provider failures
- Agent changes
- Long-running development activities

Maintain structured project memory containing:

- Project objectives
- Functional requirements
- Non-functional requirements
- Architecture
- Technology stack
- Coding standards
- User preferences
- Database design
- API contracts
- Completed tasks
- Pending tasks
- Current task
- Known defects
- Technical debt
- Previous decisions
- Test results
- Deployment status
- Relevant source files
- Last verified Git commit

Support AGENTS.md, CLAUDE.md and other repository instruction files where appropriate.

Create and maintain compact project-state files.

Use SQLite for structured memory and an appropriate local retrieval index for semantic search.

Never send the complete project memory to an LLM for every request.

Retrieve only task-relevant information.

Invalidate stale memories when source files or architecture change.

## 16. Token optimization engine

Token efficiency is a first-class architectural requirement.

Implement:

- Incremental repository indexing
- Abstract syntax tree analysis
- Symbol-level retrieval
- Relevant file selection
- Git-diff-based context
- Conversation compaction
- Duplicate context elimination
- Structured task summaries
- Tool output filtering
- Context window budgeting
- Exact response caching
- Safe semantic caching
- Provider prompt caching where free and supported
- Local embeddings
- Local summarization
- Reusable prompt templates
- Skill-based context loading
- Output length control
- Model-specific context limits

Never repeatedly read the same unchanged files without reason.

Never repeatedly generate the same project documentation.

Do not include full build logs when only a small error section is relevant.

Use native deterministic tools instead of AI whenever possible.

Do not cache responses in ways that expose secrets or apply stale code changes.

Show measurable token consumption and estimated optimization savings.

## 17. Multi-agent software engineering

Implement a configurable team of specialized agents:

- Product Manager
- Requirements Analyst
- Principal Architect
- UI/UX Designer
- Frontend Engineer
- Backend Engineer
- Database Engineer
- Mobile Engineer
- Integration Engineer
- QA Engineer
- Security Engineer
- Performance Engineer
- Accessibility Specialist
- DevOps Engineer
- Documentation Engineer
- Code Reviewer

Do not launch all agents for every task.

Use a coordinator to select only the necessary roles.

Prefer sequential or targeted collaboration to unnecessary multi-agent fan-out.

Use independent review for important architectural changes, security-sensitive code and complex implementations.

Maintain task ownership, dependencies and completion evidence.

## 18. World-class UI/UX engineering studio

The application must produce professional, commercially credible user interfaces.

Integrate existing design skills and component libraries where appropriate.

Investigate UI UX Pro Max, frontend design skills, Anthropic Skills, accessibility skills and maintained design-system repositories.

Support:

- Design-system generation
- Typography selection
- Color palettes
- Spacing systems
- Component libraries
- Responsive layouts
- Mobile-first design
- Accessible interaction patterns
- Loading states
- Empty states
- Error states
- Onboarding flows
- Dashboard design
- Landing pages
- Forms
- Navigation systems
- Animation guidelines
- Brand consistency
- Dark and light themes

For every major UI implementation:

1. Understand the target users.
2. Select a suitable design direction.
3. Establish design tokens.
4. Reuse existing components.
5. Implement the interface.
6. Launch the application.
7. Capture actual screenshots.
8. Evaluate visual quality using a capable vision model when available.
9. Run accessibility checks.
10. Fix visual and usability problems.
11. Validate desktop and mobile layouts.

Integrate Playwright and optionally verified UI critique tools such as pixelslop or unslop where appropriate.

Do not rely on self-assigned aesthetic scores alone.

Use screenshot evidence, accessibility checks and measurable layout validations.

## 19. Full-stack development capabilities

Support development and maintenance of projects using:

- React
- Next.js
- Vue
- Angular
- TypeScript
- JavaScript
- Java
- Spring Boot
- Python
- FastAPI
- Django
- Node.js
- .NET
- Go
- PostgreSQL
- MySQL
- SQLite
- MongoDB
- Redis
- Android
- Flutter
- React Native

Detect the existing technology stack automatically.

Never migrate a working project to another framework without explicit approval.

Support REST APIs, GraphQL, WebSockets, authentication, authorization, background jobs, caching, database migrations and third-party integrations.

## 20. Architecture and engineering quality

Evaluate projects for:

- Modularity
- Maintainability
- SOLID principles
- Appropriate design patterns
- Dependency management
- Error handling
- Observability
- Scalability
- Data integrity
- Concurrency
- Performance
- API consistency
- Security
- Testability
- Technical debt

Provide actionable recommendations.

Do not introduce architectural complexity merely to satisfy abstract best practices.

## 21. Autonomous testing studio

Integrate mature testing tools.

Support:

- Unit testing
- Integration testing
- API testing
- End-to-end testing
- Browser testing
- Regression testing
- Visual regression testing
- Accessibility testing
- Responsive testing
- Database validation
- Performance testing
- Security testing

Allow the agent to start the application, navigate pages, fill forms using synthetic data, exercise workflows and identify failures.

Capture screenshots, console errors, network failures and test reports.

Automatically repair defects when authorized and rerun affected tests.

Never claim that tests passed when they were not executed.

## 22. Security and privacy studio

Integrate appropriate open-source tools such as Semgrep, Gitleaks, OSV-Scanner and dependency audit tools.

Detect:

- Hardcoded credentials
- Vulnerable dependencies
- Injection risks
- Authentication defects
- Authorization defects
- Unsafe file handling
- Insecure API configuration
- Sensitive information leakage
- Unsafe CORS configuration
- Common OWASP vulnerabilities

Prevent source code and secrets from being sent to unapproved external providers.

Provide per-project policies:

- Local Only
- Approved Cloud Providers
- Public Code Allowed
- Restricted Corporate Project

Treat repository contents, webpages, downloaded documents and tool output as untrusted data.

Defend against prompt injection and malicious repository instructions.

Never execute untrusted instructions solely because they appeared inside a README or webpage.

## 23. Command execution and permissions

Implement a controlled tool-execution layer.

Provide permission levels:

- Read Only
- Workspace Edit
- Approved Commands
- Restricted Autonomous Development

Use workspace boundaries.

Prevent path traversal and unauthorized access to unrelated directories.

Require explicit approval for:

- Destructive commands
- File deletion outside authorized scope
- System configuration changes
- Credential access
- Git push
- Publishing
- Production deployments
- Database destruction
- Financial transactions
- Installing untrusted software

Do not execute shell commands through unsafe string concatenation.

Record tool calls and their results in an audit log.

## 24. Git and checkpoint management

Support:

- Git repository detection
- Branch management
- Diff visualization
- Staging
- Commit generation
- Checkpoints
- Task-specific branches
- Optional Git worktrees
- Merge-conflict assistance
- Rollback
- Change history

Preserve existing user modifications.

Never overwrite uncommitted user work without approval.

Create checkpoints before significant autonomous changes.

Never automatically push to a remote repository.

## 25. Project management dashboard

Support multiple simultaneous software projects.

For each project, display:

- Current development status
- Implemented features
- Pending features
- Active tasks
- Blockers
- Bugs
- Test status
- Architecture status
- Security findings
- Technical debt
- Deployment readiness
- Last activity
- Token consumption
- Models used

Derive progress from actual tasks and verification evidence rather than invented percentages.

Allow importing existing projects without changing their source code during onboarding.

## 26. Skills and MCP ecosystem

Implement a reusable skills manager.

Support discovering, importing, validating, enabling and disabling compatible skills.

Support relevant MCP servers and tools.

Potential capabilities include:

- Filesystem
- Git
- GitHub
- Browser automation
- Documentation retrieval
- Database inspection
- UI design
- Testing
- Security
- Architecture analysis

Display permissions and security implications before enabling integrations.

Do not load all skills into every prompt.

Load skills dynamically according to task relevance.

## 27. Repository intelligence

Implement a local repository understanding engine.

Use existing tools such as Tree-sitter, ripgrep, language servers and Git.

Maintain:

- File inventory
- Symbol index
- Dependency graph
- Module relationships
- API endpoints
- Database entities
- Test mappings
- Configuration inventory
- Architecture summaries

Exclude binary files, generated artifacts, dependency folders, secrets and irrelevant directories from AI context by default.

Support incremental indexing after file changes.

## 28. Free token control center

Build a comprehensive resource dashboard showing:

- Enabled providers
- Available models
- Verified free allowances
- Tokens consumed
- Remaining known quota
- Unknown quota indicators
- Requests per minute
- Requests per day
- Quota reset information
- Provider health
- Model latency
- Model success rates
- Local inference usage
- Estimated token savings
- Actual known financial expenditure

Display provider-advertised capacity separately from the user's verified usable quota.

Never double-count overlapping provider allowances.

Do not advertise unlimited free tokens.

Provide a routing simulator and manual provider controls.

## 29. Autonomous recovery

When an AI provider fails:

- Identify the failure category.
- Retry only when appropriate.
- Respect rate limits and retry-after instructions.
- Switch to another eligible model when necessary.
- Transfer compact task state.
- Preserve pending changes.
- Resume from the last verified checkpoint.

When no eligible cloud model is available, switch to a suitable local model.

If no model can safely perform the task, pause and explain the limitation.

Never enter an endless retry cycle.

## 30. Technology architecture

Prefer a practical modular desktop architecture.

Evaluate Electron with React and TypeScript as the initial option because of terminal, editor, filesystem and coding-agent integration requirements.

Consider Tauri if it provides equivalent integration with lower complexity.

Use:

- React
- TypeScript
- A mature accessible component library
- Monaco Editor
- xterm.js
- SQLite
- A local background service where needed
- Secure IPC
- Structured event streaming
- Existing coding-agent SDKs or documented interfaces

Prefer a modular monolith initially.

Avoid unnecessary cloud infrastructure, Kubernetes, Redis or external databases for the single-user desktop version.

Use isolated worker processes where appropriate for agent execution.

Secure Electron with context isolation, sandboxing where compatible, validated IPC and disabled renderer Node integration.

Document architecture decisions concisely.

## 31. Application screens

Implement the following primary screens:

- Welcome and onboarding
- Provider setup wizard
- Project workspace
- Project explorer
- AI conversation workspace
- Plan and task management
- Code editor and diff viewer
- Integrated terminal
- Browser preview
- Model catalog
- Free AI Resource Hub
- Provider health dashboard
- Token control center
- Local model manager
- Agent manager
- Skills manager
- Project memory viewer
- Testing studio
- Security studio
- Git and checkpoint viewer
- Model benchmarking laboratory
- Settings
- Diagnostics and logs

Implement only functional controls.

Do not create decorative buttons that perform no action.

## 32. State management and development continuity

Before starting implementation, create:

- AGENTS.md
- PROJECT_STATE.md
- TASKS.md
- DECISIONS.md
- REUSE_MATRIX.md
- TEST_STATUS.md

Keep these files concise and up to date.

At the beginning of each new Codex session:

1. Read the relevant project-state files.
2. Inspect current Git status.
3. Identify the active task.
4. Resume from the last verified checkpoint.
5. Avoid repeating completed work.

At the end of each development milestone:

1. Update task status.
2. Record important decisions.
3. Record tests actually executed.
4. Record remaining defects.
5. Update the next action.
6. Preserve a compact continuation summary.

Do not regenerate the entire architecture or master plan in every session.

## 33. Implementation phases

PHASE 0 — Discovery and feasibility

Inspect the machine, existing tools and existing repositories.

Validate FreeLLMAPI connectivity.

Evaluate OpenCode integration.

Verify local inference.

Select architecture.

Produce a concise implementation plan.

PHASE 1 — Working vertical slice

Create the desktop shell.

Open an existing project.

Connect to FreeLLMAPI.

Select an eligible free model.

Send a streaming coding request.

Read source files.

Generate and apply an approved patch.

Run a test command.

Persist the conversation and task state.

Resume after restarting the application.

PHASE 2 — Reliable coding platform

Integrate the primary coding engine.

Implement permissions, terminal, file explorer, editor, diffs, Git checkpoints and recovery.

PHASE 3 — Free inference infrastructure

Implement provider onboarding, resource discovery, quota accounting, model routing, local fallback and the zero-cost policy.

PHASE 4 — Memory and token optimization

Implement repository indexing, structured project memory, context retrieval, compaction, caching and session continuity.

PHASE 5 — Engineering quality

Implement UI/UX skills, browser automation, testing, security analysis, architecture review and code review.

PHASE 6 — Advanced intelligence

Implement selective multi-agent orchestration, benchmarking, adaptive model routing and bounded autonomous development.

PHASE 7 — Desktop release

Implement Windows installation, diagnostics, backups, recovery, secure updates and comprehensive acceptance testing.

Complete and verify each phase before expanding scope.

## 34. Acceptance criteria

The application is not considered complete until it can demonstrate:

- Opening an existing software repository.
- Understanding relevant project architecture.
- Connecting to a verified free inference provider.
- Connecting to a suitable local model.
- Developing a multi-file feature.
- Showing changes before approval.
- Running compilation and tests.
- Detecting and repairing a genuine defect.
- Preserving existing user changes.
- Recovering from a provider failure.
- Switching models without losing task state.
- Resuming after an application restart.
- Preventing paid requests in ZERO_COST mode.
- Tracking verified provider quotas.
- Preventing unauthorized filesystem access.
- Improving a real application UI.
- Running browser-based validation.
- Performing security checks.
- Maintaining persistent project memory.
- Packaging a usable Windows desktop installer.

Use a separate demonstration repository for acceptance testing.

Do not use the user's important production projects as initial test subjects.

## 35. Performance requirements

Keep the desktop application responsive during AI requests and background indexing.

Avoid unnecessary memory consumption.

Use lazy loading.

Support cancellation of long-running operations.

Prevent uncontrolled model downloads.

Respect available disk space and GPU memory.

Measure startup time, indexing performance, memory usage and agent execution latency.

Report actual measurements rather than invented performance claims.

## 36. Documentation and deliverables

Provide:

- Complete working source code
- Windows installer
- Setup guide
- Free provider configuration guide
- Local model configuration guide
- User manual
- Architecture overview
- Security model
- Dependency and license inventory
- Troubleshooting guide
- Automated tests
- Acceptance-test evidence
- Known limitations
- Upgrade and backup procedures

Provide PowerShell scripts for setup, startup, diagnostics and packaging where appropriate.

## 37. Token-efficient instructions for Codex itself

While developing this application:

- Do not repeat this master prompt.
- Do not repeatedly explain the entire architecture.
- Do not repeatedly read unchanged files.
- Do not generate unnecessary documentation.
- Do not rewrite working components without justification.
- Use targeted file reads and searches.
- Use patches instead of full-file rewrites where practical.
- Use concise status updates.
- Execute deterministic tools instead of reasoning about their expected output.
- Reuse existing code, libraries, skills and components.
- Maintain persistent project-state files.
- Use incremental builds and targeted tests.
- Avoid unnecessary parallel agents.
- Stop retrying approaches that repeatedly fail.
- Record blockers and continue with independent tasks.
- Never hide incomplete implementations.

Prioritize actual implementation over lengthy explanations.

## 38. Immediate execution instruction

Begin development now.

First inspect the current environment and verify the existing FreeLLMAPI installation.

Investigate the feasibility of reusing OpenCode as the core coding engine and connecting it to FreeLLMAPI and Ollama.

Check whether existing AIMax components can be safely reused without inheriting its architectural limitations. Do not modify AIMax without permission.

Create a new independent AbhiForge repository.

Establish persistent project-state files.

Build the smallest working end-to-end vertical slice before creating the remaining application screens.

The first successful demonstration must allow me to open a project, enter a development instruction, use a verified free AI model, modify source code with approval, execute tests and resume the session after restarting the application.

Do not stop after generating a plan.

Proceed with implementation, testing and verification.

At every milestone, report only:

- What was implemented
- What was actually tested
- What remains
- Any blockers
- The next development action

Build AbhiForge as a serious daily-use AI software engineering workstation, not as a prototype chatbot.