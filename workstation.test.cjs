const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const { DatabaseSync } = require('node:sqlite')

test('modes, slash commands, templates and stack detection', () => {
 const m = require('./modes.cjs')
 assert.equal(m.modes.length, 10)
 assert.equal(m.getMode('SECURITY').writes, false)
 assert.equal(m.getMode('UNKNOWN').id, 'BUILD')
 assert.deepEqual(m.parseSlash('/debug fix off by one'), { type: 'mode', mode: 'DEBUG', prompt: 'fix off by one' })
 assert.equal(m.parseSlash('/compact').type, 'compact')
 assert.equal(m.parseSlash('plain prompt'), null)
 assert.ok(m.templates.length >= 6)
 const stack = m.detectStack(
  ['package.json', 'src/App.tsx', 'pom.xml', 'Dockerfile'],
  f => f === 'package.json' ? JSON.stringify({ dependencies: { react: '19.0.0', express: '5.0.0' } }) : '<artifactId>spring-boot-starter</artifactId>'
 )
 for (const expected of ['Node.js', 'TypeScript', 'React', 'Node HTTP API', 'Java', 'Maven', 'Spring Boot', 'Docker']) {
  assert.ok(stack.includes(expected), 'missing ' + expected)
 }
})

test('routing classification, profiles, compaction and savings', () => {
 const r = require('./routing.cjs')
 assert.ok(Object.keys(r.profiles).length >= 16)
 assert.ok(r.providerCatalog.some(p => p.id === 'ollama' && p.cost === 'local'))
 assert.equal(r.classifyTask('Audit auth security race condition', 'auth.ts', 'SECURITY').complexity, 'high')
 assert.equal(r.classifyTask('add comment', 'a.js', 'BUILD').complexity, 'low')
 const pick = r.chooseModel(['qwen2.5-coder:14b', 'llama3.2:1b'], 'qwen2.5-coder:14b', 'Balanced', { complexity: 'low' })
 assert.equal(pick.model, 'llama3.2:1b')
 const msgs = Array.from({ length: 10 }, (_, i) => ({ role: 'You', text: 'Message ' + i + ' '.repeat(100) }))
 const compacted = r.compactMessages(msgs, 4)
 assert.equal(compacted.compacted, true)
 assert.equal(compacted.messages.length, 5)
 assert.ok(compacted.savedChars > 0)
 assert.ok(r.estimateTokensSaved({ cachedTokens: 100, excludedBytes: 400, compactedChars: 200 }).totalEstimated === 250)
})

test('repo intelligence extracts routes, entities, deps and ranks locally', () => {
 const intel = require('./repo-intel.cjs')
 const data = {
  'api.js': "import './db.js'\napp.get('/users', handler)",
  'db.sql': 'CREATE TABLE users (id INT);',
  'api.test.js': 'test()'
 }
 const map = intel.buildRepoMap(Object.keys(data), f => data[f])
 assert.equal(map.endpointCount, 1)
 assert.equal(map.entityCount, 1)
 assert.equal(map.dependencyFiles, 1)
 assert.equal(map.testsCount, 1)
 const ranked = intel.rankLocal([
  { file: 'billing.ts', outline: 'calculateInvoiceTotal tax' },
  { file: 'theme.ts', outline: 'setDarkMode color' }
 ], 'invoice total')
 assert.equal(ranked[0].file, 'billing.ts')
})

test('security scan catches OWASP sinks, redacts secrets and lists scanners', () => {
 const sec = require('./security.cjs')
 const data = {
  'app.js': "el.innerHTML = x\nfetch('http://example.org')",
  'cred.js': 'const api_key="not-a-real-secret-value"'
 }
 const report = sec.scanProject(Object.keys(data), f => data[f])
 assert.ok(report.summary.high >= 2)
 assert.equal(report.withheld, 1)
 assert.doesNotMatch(JSON.stringify(report), /not-a-real-secret-value/)
 assert.equal(sec.detectScanners().length, 4)
 assert.equal(sec.cloudAllowed('Restricted Corporate Project'), false)
})

test('MCP registry validates entries and requires approval before enabling', async () => {
 const db = new DatabaseSync(':memory:')
 const reg = require('./mcp-registry.cjs').mcpRegistry(db)
 assert.equal(reg.list().builtIn.length, 3)
 assert.throws(() => reg.add({ name: 'bad;name', command: 'node', args: [] }), /name/)
 assert.throws(() => reg.add({ name: 'good', command: 'node & calc', args: [] }), /executable/)
 const added = reg.add({ name: 'demo', command: 'node', args: ['server.cjs'], description: 'test' })
 const id = added.external[0].id
 assert.equal(added.external[0].enabled, false)
 await reg.toggle(id, true, async () => false)
 assert.equal(reg.list().external[0].enabled, false)
 await reg.toggle(id, true, async () => true)
 assert.equal(reg.list().external[0].enabled, true)
 assert.equal(reg.list().external[0].approved, true)
 reg.remove(id)
 assert.equal(reg.list().external.length, 0)
 db.close()
})

test('extended benchmarks define 16 deterministic categories', () => {
 const { extendedCases } = require('./benchmarks.cjs')
 assert.equal(extendedCases.length, 16)
 assert.ok(extendedCases.every(([n, p, fn]) => typeof n === 'string' && typeof p === 'string' && typeof fn === 'function'))
})

test('checkpoints support multi-step history and atomic batch rollback', () => {
 const root = fs.mkdtempSync(path.join(os.tmpdir(), 'abhiforge-cp-'))
 const db = new DatabaseSync(':memory:')
 try {
  fs.writeFileSync(path.join(root, 'a.js'), 'const a = 1\n')
  fs.writeFileSync(path.join(root, 'b.js'), 'const b = 1\n')
  const read = (r, f) => fs.readFileSync(path.join(r, f), 'utf8')
  const cp = require('./checkpoints.cjs').checkpoints(db, read, () => false)
  cp.apply({ root, file: 'a.js', before: 'const a = 1\n', after: 'const a = 2\n' }, 'batch-1')
  cp.apply({ root, file: 'b.js', before: 'const b = 1\n', after: 'const b = 2\n' }, 'batch-1')
  assert.equal(cp.list({ root, file: 'a.js' }).length, 1)
  assert.equal(cp.restoreBatch(root, 'batch-1'), 2)
  assert.equal(read(root, 'a.js'), 'const a = 1\n')
  assert.equal(read(root, 'b.js'), 'const b = 1\n')
 } finally {
  db.close()
  fs.rmSync(root, { recursive: true, force: true })
 }
})
