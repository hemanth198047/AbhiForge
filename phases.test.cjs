const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { DatabaseSync } = require('node:sqlite')

test('Phase 66: provider guides and readiness report cover all 10 adapters', () => {
 const p = require('./providers.cjs')
 assert.equal(Object.keys(p.registrationGuides).length, p.adapters.length)
 const fakeVault = { listStatus: () => p.adapters.map(a => ({ ...a, configured: a.local })) }
 const report = p.readinessReport(fakeVault, ['qwen2.5-coder:14b'], 'Connected')
 assert.equal(report.localOllama.ready, true)
 assert.equal(report.freeLlmApi.status, 'Connected')
 assert.equal(report.providersConfigured.length, 2)
})

test('Phase 67: quota manager enforces ZERO_COST and performs failover handoff', async () => {
 const db = new DatabaseSync(':memory:')
 const qm = require('./quota-manager.cjs').quotaManager(db)
 qm.configure({ provider: 'openrouter', model: 'paid-model', costTier: 'paid', rpdLimit: 100 })
 qm.configure({ provider: 'openrouter', model: 'free-model', costTier: 'verified-free', rpdLimit: 1 })
 qm.configure({ provider: 'ollama', model: 'qwen2.5-coder:14b', costTier: 'local' })

 assert.equal(qm.canDispatch('openrouter:paid-model', { zeroCost: true }).ok, false)
 const seenHandoffs = []
 const res = await qm.failoverExecute({
  candidates: [
   { provider: 'openrouter', model: 'paid-model' },
   { provider: 'openrouter', model: 'free-model' },
   { provider: 'ollama', model: 'qwen2.5-coder:14b' }
  ],
  taskState: { goal: 'Fix bug', file: 'sum.js', completedSteps: ['read sum.js'] },
  zeroCost: true,
  call: async (cand, handoff) => {
   seenHandoffs.push([cand.provider, handoff])
   if (cand.model === 'free-model') throw Object.assign(Error('HTTP 429 rate limit'), { retryable: true })
   return { text: 'OK from local', input: 10, output: 5 }
  }
 })
 assert.equal(res.canonicalKey, 'ollama:qwen2.5-coder:14b')
 assert.equal(res.handoffUsed, true)
 assert.match(seenHandoffs[1][1], /Fix bug/)
 assert.equal(qm.canDispatch('openrouter:free-model', { zeroCost: true }).ok, false)
 assert.equal(qm.totals().spendUsd, 0)
 db.close()
})

test('Phase 68: MCP client discovers and executes tools over real stdio', async () => {
 const { discoverTools, callApprovedTool } = require('./mcp-client.cjs')
 const unapproved = { command: process.execPath, args: [require.resolve('./inventory-server.cjs')], enabled: true, approved: false }
 await assert.rejects(discoverTools(unapproved, process.cwd()), /approved/)
 const server = { command: process.execPath, args: [require.resolve('./inventory-server.cjs')], enabled: true, approved: true }
 const tools = await discoverTools(server, process.cwd())
 assert.ok(tools.some(t => t.name === 'test_inventory'))
 const res = await callApprovedTool(server, process.cwd(), 'test_inventory', { files: ['app.js', 'app.test.js'] })
 assert.equal(res.isError, false)
 assert.equal(res.output, 'app.test.js')
})

test('Phase 69: planning validates task dependencies and cleans up on remove', () => {
 const { update } = require('./planning.cjs')
 let tasks = update([], JSON.stringify({ task: 'Build API', role: 'Backend engineer', files: ['api.js'] }), ['Backend engineer', 'Frontend engineer'])
 tasks = update(tasks, JSON.stringify({ task: 'Build UI', role: 'Frontend engineer', files: ['ui.js'], dependsOn: [tasks[0].id] }), ['Backend engineer', 'Frontend engineer'])
 assert.deepEqual(tasks[1].dependsOn, [tasks[0].id])
 assert.throws(() => update(tasks, JSON.stringify({ id: tasks[0].id, dependsOn: [tasks[0].id] }), ['Backend engineer']), /Invalid task dependencies/)
 tasks = update(tasks, JSON.stringify({ id: tasks[0].id, status: 'Remove' }), ['Backend engineer'])
 assert.deepEqual(tasks[0].dependsOn, [])
})

test('Phase 70: visual remediation loop iterates and stages fix without writing disk', async () => {
 const { runVisualLoop } = require('./visual-loop.cjs')
 let step = 0
 const res = await runVisualLoop({
  html: '<main style="width:900px">Hi</main>',
  maxIterations: 2,
  inspect: async h => [{ width: 390, overflow: h.includes('900px'), violations: h.includes('900px') ? [{ help: 'Missing title', count: 1 }] : [], checks: [], image: '' }],
  generateFix: async () => { step++; return '<html lang="en"><title>Demo</title><main>Hi</main></html>\n' }
 })
 assert.equal(step, 1)
 assert.equal(res.status, 'passed')
 assert.equal(res.iterations, 2)
 assert.match(res.proposedHtml, /<title>Demo<\/title>/)
})

test('Phase 71: long-running task recovery persists across SQLite reopen', () => {
 const fs = require('node:fs'), os = require('node:os')
 const file = path.join(os.tmpdir(), 'abhiforge-run-' + Date.now() + '.sqlite')
 try {
  let db = new DatabaseSync(file)
  let store = require('./task-recovery.cjs').taskRecovery(db)
  const rec = store.create('D:\\demo', 'Refactor billing', 5)
  store.checkpoint(rec.id, { status: 'running', step: 2, history: [{ step: 1 }, { step: 2 }], proposals: ['bill.js'] })
  db.close()

  db = new DatabaseSync(file)
  store = require('./task-recovery.cjs').taskRecovery(db)
  const resumed = store.latestInterrupted('D:\\demo')
  assert.equal(resumed.step, 2)
  assert.deepEqual(resumed.proposals, ['bill.js'])
  store.dismiss(resumed.id)
  assert.equal(store.latestInterrupted('D:\\demo'), null)
  db.close()
 } finally {
  fs.rmSync(file, { force: true })
 }
})

test('Phase 72: executable coding benchmarks and perf profiler run cleanly', async () => {
 const { runExecutableSuite } = require('./exec-benchmarks.cjs')
 const solutions = [
  'module.exports = (a, b) => a + b\n',
  'module.exports = items => items.filter(i => i.active === true)\n',
  "module.exports = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\"/g,'&quot;')\n"
 ]
 let idx = 0
 const report = await runExecutableSuite({ callModel: async () => ({ text: solutions[idx++], input: 10, output: 12 }) })
 assert.equal(report.passed, 3)
 assert.equal(report.passRate, 100)
 assert.ok(report.results.every(r => r.compiled))

 const db = new DatabaseSync(':memory:')
 const perf = require('./perf.cjs').measure({ db, indexStats: { total: 100, ms: 50 } })
 assert.ok(perf.rssMiB > 0)
 assert.equal(perf.indexFilesPerSec, 2000)
 db.close()
})

test('Phase 73: signed update manifest validator enforces HTTPS, pin, hash and upgrade', () => {
 const { verifyManifest, verifyBufferSha512 } = require('./update-manifest.cjs')
 const { createHash } = require('node:crypto')
 const pin = 'a'.repeat(64)
 const buf = Buffer.from('signed-installer-payload')
 const sha512 = createHash('sha512').update(buf).digest('base64')
 assert.equal(verifyBufferSha512(buf, sha512), true)
 const ok = verifyManifest({ currentVersion: '0.7.0', expectedSignerSha256: pin, manifest: { version: '0.8.0', url: 'https://example.org/AbhiForge-0.8.0.exe', sha512, size: 100000, signerSha256: pin, signed: true } })
 assert.equal(ok.eligible, true)
 assert.throws(() => verifyManifest({ currentVersion: '0.7.0', expectedSignerSha256: pin, manifest: { version: '0.8.0', url: 'http://example.org/x.exe', sha512, size: 100000, signerSha256: pin, signed: true } }), /HTTPS/)
 assert.throws(() => verifyManifest({ currentVersion: '0.7.0', expectedSignerSha256: pin, manifest: { version: '0.6.0', url: 'https://example.org/x.exe', sha512, size: 100000, signerSha256: pin, signed: true } }), /downgrade/)
 assert.throws(() => verifyManifest({ currentVersion: '0.7.0', expectedSignerSha256: pin, manifest: { version: '0.8.0', url: 'https://example.org/x.exe', sha512, size: 100000, signerSha256: pin, signed: false } }), /Unsigned/)
})
