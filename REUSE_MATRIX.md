# AbhiForge / REUSE_MATRIX
GitHub metadata checked 2026-12-27. All resolved projects nonarchived with December pushes except Aider (May). License identifiers are preliminary. Review artifacts before integration. Inspected HEADs for OpenCode 51b58b1b9828d77213ecf8837f617f4088db282b, FreeLLMAPI e65ac0d63dc6708d39fee44993f2f36b0ee4d76f and Ollama fc2281e105ac9bb0f130240329bf5640bc7f934e.

Candidate | License | Decision, integration and risk
---|---|---
https://github.com/tashfeenahmed/freellmapi|MIT|Probe HTTP only until authenticated cost checks
https://github.com/cheahjs/free-llm-api-resources|unknown|Reject 404, listings cannot verify cost
https://github.com/anomalyco/opencode|MIT|Preferred Windows agent server pending permission tests
https://github.com/Aider-AI/aider|Apache-2.0|Defer Python CLI, duplicate write access
https://github.com/aaif-goose/goose|Apache-2.0|Defer agent CLI, duplicate tool permissions
https://github.com/cline/cline|Apache-2.0|Skip IDE extension host dependency
https://github.com/OpenHands/OpenHands|MIT|Skip container runtime and command exposure
https://github.com/BerriAI/litellm|mixed|Skip duplicate proxy and secret storage
https://github.com/ollama/ollama|MIT|Select local REST with pinned installed model only
https://github.com/ggml-org/llama.cpp|MIT|Use via Ollama, avoid extra server
https://github.com/zilliztech/GPTCache|MIT|Defer Python cache, stale code risk
https://github.com/tree-sitter/tree-sitter|MIT|Consider isolated parsers phase 4 for untrusted syntax
https://github.com/microsoft/playwright|Apache-2.0|Select Electron tests with temporary profiles
https://github.com/browser-use/browser-use|MIT|Skip redundant browser and page injection risk
https://github.com/semgrep/semgrep|LGPL-2.1|Evaluate CLI Windows support and telemetry phase 5
https://github.com/gitleaks/gitleaks|MIT|Consider redacted local CLI scans phase 5
https://github.com/shadcn-ui/ui|MIT|Use underlying Radix primitives to avoid copied registry code
https://github.com/microsoft/monaco-editor|MIT|Planned isolated renderer editor, restrict workers
https://github.com/xtermjs/xterm.js|MIT|Planned terminal renderer with gated commands
https://github.com/nextlevelbuilder/ui-ux-pro-max-skill|MIT|Defer skill scripts until audited
https://github.com/anthropics/skills|varies|Review individual design skill terms before import
https://github.com/modelcontextprotocol/servers|mixed|Defer server subprocesses until permissions
FreeLLMAPI integration update | Authenticated loopback catalog selected. Desktop SQLite schema dependency. Gateway inference deferred until routing and cost are verified.
OpenCode npm metadata | opencode-ai and @opencode-ai/sdk 1.19.6 MIT. Windows x64 package 213026323 bytes unpacked. Runtime isolation still pending.
Selected opencode-windows-x64 1.19.6 for read-only CLI review. Upstream tag v1.19.6 at f4e363c8295fa90a03dddc451882fffe8fbce357. Lockfile pins npm integrity. Separate CLI home and no external provider configuration. No OS sandbox guarantee.
Monaco 0.58.0 and xterm 6.0.0 with fit addon 0.11.0 selected for local editing and terminal output. DOMPurify override 3.5.2 addresses transitive advisories. Built assets stay local. No unrestricted shell or remote language services.
https://github.com/babel/babel | MIT | @babel/parser for JS and TS outlines without running project code. https://github.com/kaelzhang/node-ignore | MIT | Git ignore matching. Runtime versions pinned in package-lock.
https://github.com/eslint/eslint | MIT | local Linter API with fixed rules. https://github.com/dequelabs/axe-core | MPL-2.0 | isolated browser accessibility checks. Versions locked. No hosted audit service.
https://github.com/modelcontextprotocol/typescript-sdk | MIT | @modelcontextprotocol/sdk 1.32.3, npm gitHead 430ae35504035ccc309a7d199c74a12c20dd2962. Linked in-memory client and server, path-only project tools. Pinned zod 4.6.7. npm audit reported zero vulnerabilities after upgrade.
