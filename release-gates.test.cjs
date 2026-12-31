const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { createHash } = require('node:crypto')
const { spawnSync } = require('node:child_process')
const { DatabaseSync } = require('node:sqlite')

test('signed update feed client enforces HTTPS, publisher pin, signature, upgrade and SHA-512', async () => {
 const { checkUpdateFeed, verifyDownloadedArtifact } = require('./auto-updater.cjs')
 const unconfigured = await checkUpdateFeed({ currentVersion: '0.7.0' })
 assert.equal(unconfigured.configured, false)
 assert.equal(unconfigured.eligible, false)

 const pin = 'b'.repeat(64)
 const payload = Buffer.from('verified-setup-bytes')
 const sha512 = createHash('sha512').update(payload).digest('base64')
 assert.equal(await verifyDownloadedArtifact({ bytes: payload, expectedSha512: sha512 }), true)
 await assert.rejects(verifyDownloadedArtifact({ bytes: Buffer.from('tampered'), expectedSha512: sha512 }), /SHA-512 mismatch/)

 await assert.rejects(checkUpdateFeed({ feedUrl: 'http://updates.example.org/feed.json', currentVersion: '0.7.0', expectedSignerSha256: pin }), /HTTPS/)
 const goodFeed = async () => ({
  ok: true,
  json: async () => ({ version: '0.8.0', url: 'https://updates.example.org/AbhiForge-0.8.0-x64-Setup.exe', sha512, size: 120000, signerSha256: pin, signed: true })
 })
 const ok = await checkUpdateFeed({ feedUrl: 'https://updates.example.org/feed.json', currentVersion: '0.7.0', expectedSignerSha256: pin, fetchImpl: goodFeed })
 assert.equal(ok.eligible, true)
 assert.equal(ok.version, '0.8.0')

 const unsignedFeed = async () => ({
  ok: true,
  json: async () => ({ version: '0.8.0', url: 'https://updates.example.org/x.exe', sha512, size: 120000, signerSha256: pin, signed: false })
 })
 await assert.rejects(checkUpdateFeed({ feedUrl: 'https://updates.example.org/feed.json', currentVersion: '0.7.0', expectedSignerSha256: pin, fetchImpl: unsignedFeed }), /Unsigned/)

 const wrongPin = async () => ({
  ok: true,
  json: async () => ({ version: '0.8.0', url: 'https://updates.example.org/x.exe', sha512, size: 120000, signerSha256: 'c'.repeat(64), signed: true })
 })
 await assert.rejects(checkUpdateFeed({ feedUrl: 'https://updates.example.org/feed.json', currentVersion: '0.7.0', expectedSignerSha256: pin, fetchImpl: wrongPin }), /fingerprint mismatch/)
})

test('interrupted SQLite write rolls back cleanly and preserves prior records', () => {
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'abhiforge-interrupt-'))
 const dbFile = path.join(dir, 'sessions.sqlite')
 const backupFile = path.join(dir, 'sessions.sqlite.bak')
 try {
  let db = new DatabaseSync(dbFile)
  db.exec('CREATE TABLE notes(root TEXT PRIMARY KEY, text TEXT); CREATE TABLE checkpoints(id INTEGER PRIMARY KEY, body TEXT);')
  db.prepare('INSERT INTO notes VALUES(?,?)').run('demo', 'Committed marker')
  const ins = db.prepare('INSERT INTO checkpoints(body) VALUES(?)')
  db.exec('BEGIN')
  for (let i = 0; i < 200; i++) ins.run('x'.repeat(2048))
  db.exec('COMMIT')
  db.close()
  fs.copyFileSync(dbFile, backupFile)

  // Kill a child process mid-transaction before COMMIT.
  const crash = spawnSync(process.execPath, ['-e', `
   const db = new (require('node:sqlite').DatabaseSync)(process.argv[1]);
   db.exec("PRAGMA cache_size=16; BEGIN IMMEDIATE; UPDATE notes SET text='CORRUPTED'; UPDATE checkpoints SET body='partial';");
   process.exit(73);
  `, dbFile], { windowsHide: true, timeout: 15000 })
  assert.equal(crash.status, 73)

  db = new DatabaseSync(dbFile)
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok')
  assert.equal(db.prepare('SELECT text FROM notes WHERE root=?').get('demo').text, 'Committed marker')
  assert.equal(db.prepare('SELECT COUNT(*) n FROM checkpoints').get().n, 200)
  db.close()
  assert.equal(fs.existsSync(backupFile), true)
 } finally {
  fs.rmSync(dir, { recursive: true, force: true })
 }
})

test('opencode-windows-x64 stays excluded from package build config and dependencies', () => {
 const pkg = require('./package.json')
 assert.equal(Object.hasOwn(pkg.dependencies || {}, 'opencode-windows-x64'), false)
 assert.equal(Object.hasOwn(pkg.build || {}, 'asarUnpack'), false)
})
