const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { createHash } = require('node:crypto')
const { DatabaseSync } = require('node:sqlite')

test('downloadAndStageUpdate verifies size and SHA-512 before writing installer', async () => {
 const { downloadAndStageUpdate, installStagedUpdate } = require('./auto-updater.cjs')
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'abhiforge-stage-'))
 try {
  const pin = 'd'.repeat(64)
  const payload = Buffer.alloc(4096, 0x41)
  const sha512 = createHash('sha512').update(payload).digest('base64')
  const makeFetch = (bodyBuf) => async url => {
   if (url.endsWith('feed.json')) {
    return { ok: true, json: async () => ({ version: '0.8.0', url: 'https://updates.example.org/AbhiForge-0.8.0-x64-Setup.exe', sha512, size: payload.length, signerSha256: pin, signed: true }) }
   }
   return { ok: true, arrayBuffer: async () => bodyBuf.buffer.slice(bodyBuf.byteOffset, bodyBuf.byteOffset + bodyBuf.byteLength) }
  }

  // Tampered download must be rejected without creating staged file.
  const tampered = Buffer.from(payload); tampered[0] ^= 1
  await assert.rejects(downloadAndStageUpdate({ feedUrl: 'https://updates.example.org/feed.json', currentVersion: '0.7.0', expectedSignerSha256: pin, stagingDir: dir, fetchImpl: makeFetch(tampered) }), /SHA-512 mismatch/)
  assert.equal(fs.readdirSync(dir).length, 0)

  // Valid download stages cleanly.
  const staged = await downloadAndStageUpdate({ feedUrl: 'https://updates.example.org/feed.json', currentVersion: '0.7.0', expectedSignerSha256: pin, stagingDir: dir, fetchImpl: makeFetch(payload) })
  assert.equal(staged.staged, true)
  assert.equal(fs.existsSync(staged.path), true)

  // Install requires explicit approval.
  const declined = await installStagedUpdate({ installedExe: 'C:\\AbhiForge.exe', stagedInstaller: staged.path, expectedSignerSha256: pin, approve: async () => false })
  assert.equal(declined.installed, false)
  assert.equal(declined.declined, true)

  let executed = false
  const ok = await installStagedUpdate({ installedExe: 'C:\\AbhiForge.exe', stagedInstaller: staged.path, expectedSignerSha256: pin, approve: async () => true, execInstall: async () => { executed = true; return { installed: true } } })
  assert.equal(ok.installed, true)
  assert.equal(executed, true)
 } finally {
  fs.rmSync(dir, { recursive: true, force: true })
 }
})

test('update rollback manager snapshots, detects tampering and restores with safety copy', async () => {
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'abhiforge-rb-'))
 const dbPath = path.join(dir, 'sessions.sqlite')
 try {
  let db = new DatabaseSync(dbPath)
  db.exec('CREATE TABLE notes(root TEXT PRIMARY KEY, text TEXT)')
  db.prepare('INSERT INTO notes VALUES(?,?)').run('demo', 'v0.7.0 clean')
  db.close()

  const rb = require('./update-rollback.cjs').rollbackManager(dir)
  const snap = rb.createSnapshot({ currentVersion: '0.7.0', dbPath, reason: 'pre-update' })
  assert.equal(rb.list()[0].intact, true)

  // Simulate post-update modification.
  db = new DatabaseSync(dbPath)
  db.prepare('UPDATE notes SET text=? WHERE root=?').run('v0.8.0 broken', 'demo')
  db.close()

  // Declining leaves current DB intact.
  const no = await rb.restore({ id: snap.id, dbPath, approve: async () => false })
  assert.equal(no.restored, false)

  // Approved restore recovers v0.7.0 state and creates a safety copy.
  const yes = await rb.restore({ id: snap.id, dbPath, approve: async () => true })
  assert.equal(yes.restored, true)
  assert.equal(fs.existsSync(yes.safetyCopy), true)
  db = new DatabaseSync(dbPath, { readOnly: true })
  assert.equal(db.prepare('SELECT text FROM notes WHERE root=?').get('demo').text, 'v0.7.0 clean')
  db.close()

  // Tampering snapshot file triggers hash rejection.
  const snapFile = path.join(dir, 'rollback', snap.file)
  fs.appendFileSync(snapFile, 'tamper')
  assert.equal(rb.list()[0].intact, false)
  await assert.rejects(rb.restore({ id: snap.id, dbPath, approve: async () => true }), /hash mismatch/)
 } finally {
  fs.rmSync(dir, { recursive: true, force: true })
 }
})

test('update rollback restores previous executable alongside database with hash checks', async () => {
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'abhiforge-rb-exe-'))
 const dbPath = path.join(dir, 'sessions.sqlite')
 const exePath = path.join(dir, 'AbhiForge.exe')
 try {
  let db = new DatabaseSync(dbPath)
  db.exec('CREATE TABLE notes(root TEXT PRIMARY KEY, text TEXT)')
  db.prepare('INSERT INTO notes VALUES(?,?)').run('demo', 'v0.7.0')
  db.close()
  fs.writeFileSync(exePath, 'OLD-EXE-BYTES-v0.7.0')
  const rb = require('./update-rollback.cjs').rollbackManager(dir)
  const snap = rb.createSnapshot({ currentVersion: '0.7.0', dbPath, currentExePath: exePath, reason: 'pre-upgrade' })
  assert.equal(rb.list()[0].exeIntact, true)

  fs.writeFileSync(exePath, 'BROKEN-EXE-BYTES-v0.8.0')
  db = new DatabaseSync(dbPath)
  db.prepare('UPDATE notes SET text=? WHERE root=?').run('v0.8.0', 'demo')
  db.close()

  const res = await rb.restore({ id: snap.id, dbPath, restoreExePath: exePath, approve: async () => true })
  assert.equal(res.restored, true)
  assert.equal(res.exeRestored, true)
  assert.equal(fs.readFileSync(exePath, 'utf8'), 'OLD-EXE-BYTES-v0.7.0')
  assert.equal(fs.readFileSync(res.exeSafety, 'utf8'), 'BROKEN-EXE-BYTES-v0.8.0')

  // Tampered executable backup must fail closed.
  fs.writeFileSync(path.join(dir, 'rollback', snap.exe.file), 'TAMPERED')
  assert.equal(rb.list()[0].exeIntact, false)
  await assert.rejects(rb.restore({ id: snap.id, dbPath, restoreExePath: exePath, approve: async () => true }), /executable hash mismatch/)
 } finally {
  fs.rmSync(dir, { recursive: true, force: true })
 }
})

test('simulateRouting traces local selection, ZERO_COST blocks and exhausted quotas', () => {
 const { simulateRouting } = require('./routing.cjs')
 const res = simulateRouting({
  prompt: 'Audit authentication security and SQL injection risks',
  file: 'auth.ts',
  mode: 'SECURITY',
  profile: 'Balanced',
  availableModels: ['qwen2.5-coder:14b', 'llama3.2:1b'],
  zeroCost: true,
  quotaRoutes: [
   { canonicalKey: 'anthropic:claude', costTier: 'paid', enabled: true, daily: { limit: 100, remaining: 100 } },
   { canonicalKey: 'openrouter:free-demo', costTier: 'verified-free', enabled: true, daily: { limit: 50, remaining: 0 } },
   { canonicalKey: 'groq:free-demo', costTier: 'verified-free', enabled: true, daily: { limit: 50, remaining: 12 } }
  ]
 })
 assert.equal(res.task.complexity, 'high')
 assert.equal(res.selectedModel, 'qwen2.5-coder:14b')
 assert.equal(res.trace.find(t => t.route === 'anthropic:claude').decision, 'blocked')
 assert.equal(res.trace.find(t => t.route === 'openrouter:free-demo').decision, 'skipped')
 assert.equal(res.trace.find(t => t.route === 'groq:free-demo').decision, 'eligible')
})
