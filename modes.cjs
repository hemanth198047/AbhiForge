const modes = [
 { id: 'ASK', label: 'ASK', writes: false, prompt: 'Answer the question clearly and concisely based only on supplied context. Do not propose file edits.' },
 { id: 'PLAN', label: 'PLAN', writes: false, prompt: 'Analyze requirements and produce a concrete, minimal implementation plan with affected files and verification steps. Do not modify files.' },
 { id: 'BUILD', label: 'BUILD', writes: true, prompt: 'Return only the complete updated source implementing the requested change cleanly and minimally. Preserve existing style and unrelated code.' },
 { id: 'DEBUG', label: 'DEBUG', writes: true, prompt: 'Identify the root cause of the defect and return the minimal corrected source without weakening tests or hiding errors.' },
 { id: 'REVIEW', label: 'REVIEW', writes: false, prompt: 'Review the supplied code for correctness, edge cases, maintainability and security. List concrete findings without modifying files.' },
 { id: 'DESIGN', label: 'DESIGN', writes: true, prompt: 'Improve visual hierarchy, responsive layout, spacing and accessibility while preserving visible behavior and semantic HTML.' },
 { id: 'TEST', label: 'TEST', writes: true, prompt: 'Write focused, deterministic tests covering the happy path and key edge cases. Do not weaken assertions.' },
 { id: 'ARCHITECT', label: 'ARCHITECT', writes: false, prompt: 'Evaluate modularity, boundaries, data flow, failure modes and trade-offs. Recommend practical, non-overengineered improvements.' },
 { id: 'SECURITY', label: 'SECURITY', writes: false, prompt: 'Audit the supplied code for injection, auth, secret exposure, unsafe file/command handling and OWASP risks. Do not modify files.' },
 { id: 'AUTONOMOUS', label: 'AUTONOMOUS', writes: true, prompt: 'Follow Understand -> Inspect -> Plan -> Implement -> Validate -> Repair -> Review within approved boundaries. Return only the requested updated source.' }
]

const modeMap = new Map(modes.map(m => [m.id, m]))

function getMode(id) {
 return modeMap.get(id) || modeMap.get('BUILD')
}

const templates = [
 { id: 'fix-bug', name: 'Fix failing test', mode: 'DEBUG', text: 'Find and fix the root cause of the failing test without weakening assertions.' },
 { id: 'refactor', name: 'Safe refactor', mode: 'BUILD', text: 'Simplify and clarify this function while preserving its exact external behavior and exports.' },
 { id: 'add-tests', name: 'Add edge-case tests', mode: 'TEST', text: 'Add focused unit tests covering normal input, boundary values and invalid input.' },
 { id: 'security-audit', name: 'Security review', mode: 'SECURITY', text: 'Check this file for injection risks, unsafe parsing, credential leaks and missing validation.' },
 { id: 'a11y-check', name: 'Accessibility polish', mode: 'DESIGN', text: 'Improve keyboard navigation, ARIA labels, contrast and responsive wrapping without altering functionality.' },
 { id: 'arch-review', name: 'Architecture review', mode: 'ARCHITECT', text: 'Summarize responsibilities, coupling and the smallest worthwhile structural improvement.' }
]

function parseSlash(input) {
 if (typeof input !== 'string' || !input.startsWith('/')) return null
 const match = /^\/([a-z]+)(?:\s+([\s\S]*))?$/i.exec(input.trim())
 if (!match) return null
 const cmd = match[1].toLowerCase(), rest = (match[2] || '').trim()
 const map = {
  ask: 'ASK', plan: 'PLAN', build: 'BUILD', debug: 'DEBUG',
  review: 'REVIEW', design: 'DESIGN', test: 'TEST',
  architect: 'ARCHITECT', security: 'SECURITY', auto: 'AUTONOMOUS', autonomous: 'AUTONOMOUS'
 }
 if (map[cmd]) return { type: 'mode', mode: map[cmd], prompt: rest }
 if (cmd === 'compact') return { type: 'compact' }
 if (cmd === 'help') return { type: 'help', text: 'Commands: /ask /plan /build /debug /review /design /test /architect /security /autonomous /compact /help' }
 return null
}

function detectStack(files, read) {
 const set = new Set(files)
 const stack = new Set()
 const hasExt = re => files.some(f => re.test(f))
 const readJson = name => {
  if (!set.has(name) || !read) return null
  try { return JSON.parse(read(name)) } catch { return null }
 }
 const pkg = readJson('package.json')
 const deps = { ...(pkg?.dependencies || {}), ...(pkg?.devDependencies || {}) }
 if (pkg) stack.add('Node.js')
 if (hasExt(/\.tsx?$/i) || deps.typescript || set.has('tsconfig.json')) stack.add('TypeScript')
 if (hasExt(/\.[cm]?js$/i)) stack.add('JavaScript')
 if (deps.react) stack.add('React')
 if (deps.next) stack.add('Next.js')
 if (deps.vue || hasExt(/\.vue$/i)) stack.add('Vue')
 if (deps['@angular/core']) stack.add('Angular')
 if (deps.svelte || hasExt(/\.svelte$/i)) stack.add('Svelte')
 if (deps.electron) stack.add('Electron')
 if (deps.express || deps.fastify || deps.koa) stack.add('Node HTTP API')
 if (deps.pg || deps['@types/pg']) stack.add('PostgreSQL')
 if (deps.mysql2 || deps.mysql) stack.add('MySQL')
 if (deps.mongodb || deps.mongoose) stack.add('MongoDB')
 if (deps.redis || deps.ioredis) stack.add('Redis')
 if (deps.sqlite3 || deps['better-sqlite3']) stack.add('SQLite')
 if (hasExt(/\.py$/i) || set.has('pyproject.toml') || set.has('requirements.txt')) {
  stack.add('Python')
  const py = ['pyproject.toml', 'requirements.txt'].filter(n => set.has(n)).map(n => { try { return read(n) } catch { return '' } }).join('\n').toLowerCase()
  if (py.includes('fastapi')) stack.add('FastAPI')
  if (py.includes('django')) stack.add('Django')
  if (py.includes('pytest')) stack.add('pytest')
 }
 if (hasExt(/\.java$/i) || set.has('pom.xml') || set.has('build.gradle') || set.has('build.gradle.kts')) {
  stack.add('Java')
  if (set.has('pom.xml')) stack.add('Maven')
  if (set.has('build.gradle') || set.has('build.gradle.kts')) stack.add('Gradle')
  const jvm = ['pom.xml', 'build.gradle', 'build.gradle.kts'].filter(n => set.has(n)).map(n => { try { return read(n) } catch { return '' } }).join('\n').toLowerCase()
  if (jvm.includes('spring-boot')) stack.add('Spring Boot')
  if (jvm.includes('android')) stack.add('Android')
 }
 if (hasExt(/\.kt$/i)) stack.add('Kotlin')
 if (hasExt(/\.go$/i) || set.has('go.mod')) stack.add('Go')
 if (hasExt(/\.rs$/i) || set.has('Cargo.toml')) stack.add('Rust')
 if (hasExt(/\.cs$/i) || hasExt(/\.csproj$/i)) stack.add('.NET')
 if (hasExt(/\.dart$/i) || set.has('pubspec.yaml')) stack.add('Dart/Flutter')
 if (hasExt(/\.sql$/i)) stack.add('SQL')
 if (hasExt(/\.graphql$|\.gql$/i)) stack.add('GraphQL')
 if (set.has('Dockerfile') || hasExt(/docker-compose\.ya?ml$/i)) stack.add('Docker')
 return [...stack]
}

module.exports = { modes, getMode, templates, parseSlash, detectStack }
