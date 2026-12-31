const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const zlib = require('node:zlib')
const { DatabaseSync } = require('node:sqlite')

function makePng(width, height, rgba) {
 const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
 const crcTable = new Uint32Array(256)
 for (let i = 0; i < 256; i++) {
  let c = i
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  crcTable[i] = c >>> 0
 }
 const crc32 = buf => {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
 }
 const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const tag = Buffer.from(type, 'ascii')
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([tag, data])))
  return Buffer.concat([len, tag, data, crc])
 }
 const ihdr = Buffer.alloc(13)
 ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4)
 ihdr[8] = 8; ihdr[9] = 6
 const raw = Buffer.alloc(height * (1 + width * 4))
 for (let y = 0; y < height; y++) {
  const row = y * (1 + width * 4)
  raw[row] = 0
  for (let x = 0; x < width; x++) {
   const p = row + 1 + x * 4
   raw[p] = rgba[0]; raw[p + 1] = rgba[1]; raw[p + 2] = rgba[2]; raw[p + 3] = rgba[3]
  }
 }
 return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

test('autonomous agent loop executes bounded tools, stages proposals and stops on repeat', async () => {
 const { runLoop } = require('./agent-loop.cjs')
 const staged = []
 const replies = [
  '{"tool":"list_files"}',
  '{"tool":"read_file","path":"sum.js"}',
  '{"tool":"propose_edit","path":"sum.js","content":"export const add=(a,b)=>a+b\\n"}',
  '{"tool":"finish","summary":"Proposed fix"}'
 ]
 let i = 0
 const res = await runLoop({
  goal: 'Fix addition in sum.js', maxSteps: 5,
  callModel: async () => replies[i++],
  tools: {
   listFiles: async () => ['sum.js'],
   readFile: async () => 'export const add=(a,b)=>a-b\n',
   searchContent: async () => [],
   stageProposal: async (f, c) => staged.push([f, c]),
   runTests: async () => ({ ok: true, code: '0', text: 'ok' })
  }
 })
 assert.equal(res.status, 'completed')
 assert.deepEqual(res.proposals, ['sum.js'])
 assert.equal(staged.length, 1)

 const loopRes = await runLoop({
  goal: 'Repeat test', maxSteps: 6,
  callModel: async () => '{"tool":"list_files"}',
  tools: { listFiles: async () => ['a.js'], readFile: async () => '', searchContent: async () => [], stageProposal: async () => {}, runTests: async () => ({ ok: true }) }
 })
 assert.equal(loopRes.status, 'stopped')
})

test('providers enforce ZERO_COST, loopback safety and encrypted credential vault', async () => {
 const p = require('./providers.cjs')
 assert.equal(p.adapters.length, 10)
 assert.equal(p.isLoopback('http://127.0.0.1:1234/v1'), true)
 assert.equal(p.isLoopback('https://api.openai.com/v1'), false)
 await assert.rejects(p.complete('openai-compatible', { model: 'gpt', prompt: 'hi', allowPaid: false }), /ZERO_COST/)
 await assert.rejects(p.probe('anthropic', { allowRemote: false }), /Remote endpoint blocked/)
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'abhiforge-vault-'))
 try {
  const fakeSafe = {
   isEncryptionAvailable: () => true,
   encryptString: s => Buffer.from(Buffer.from(s).toString('base64')),
   decryptString: b => Buffer.from(b.toString(), 'base64').toString()
  }
  const vault = p.credentialVault(dir, fakeSafe)
  vault.save('groq', 'demo-test-key-12345')
  assert.equal(vault.get('groq').key, 'demo-test-key-12345')
  assert.ok(vault.listStatus().find(x => x.id === 'groq').configured)
  vault.remove('groq')
  assert.equal(vault.get('groq'), null)
 } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})

test('local vector embeddings sync and rank related code offline', () => {
 const db = new DatabaseSync(':memory:')
 const vec = require('./embeddings.cjs').vectorIndex(db)
 const stats = vec.syncLocal('demo', [
  { file: 'src/invoiceCalculator.ts', stamp: '1', outline: 'calculateInvoiceTax totalAmount' },
  { file: 'src/themeToggle.ts', stamp: '2', outline: 'applyDarkTheme colorScheme' }
 ])
 assert.equal(stats.total, 2)
 assert.equal(stats.updated, 2)
 const hits = vec.query('demo', 'invoice tax calculation')
 assert.equal(hits[0].file, 'src/invoiceCalculator.ts')
 assert.ok(hits[0].score > hits[1].score)
 db.close()
})

test('AST parser extracts symbols, definitions and references across languages', () => {
 const ast = require('./ast-parser.cjs')
 const data = {
  'app.ts': 'export class BillingService { chargeCard(amount: number) { return amount } }\n',
  'worker.py': 'def calculate_total(items):\n    return sum(items)\n',
  'Main.java': 'public class OrderService {\n    public int countOrders() { return 1; }\n}\n',
  'use.ts': 'import { BillingService } from "./app"\nconst s = new BillingService()\n'
 }
 const read = f => data[f]
 assert.ok(ast.extractSymbols('app.ts', data['app.ts']).some(s => s.name === 'BillingService.chargeCard'))
 assert.ok(ast.extractSymbols('worker.py', data['worker.py']).some(s => s.name === 'calculate_total'))
 assert.ok(ast.extractSymbols('Main.java', data['Main.java']).some(s => s.name === 'OrderService'))
 assert.equal(ast.findDefinitions(Object.keys(data), read, 'calculate_total')[0].file, 'worker.py')
 assert.ok(ast.findReferences(Object.keys(data), read, 'BillingService').length >= 2)
})

test('at-rest encryption protects SQLite fields while preserving plaintext compatibility', () => {
 const db = new DatabaseSync(':memory:')
 db.exec('CREATE TABLE notes(root TEXT PRIMARY KEY, text TEXT)')
 db.prepare('INSERT INTO notes VALUES(?,?)').run('demo', 'Sensitive architecture notes')
 const mod = require('./db-crypto.cjs')
 const cipher = mod.dbCrypto({
  isEncryptionAvailable: () => true,
  encryptString: s => Buffer.from(Buffer.from(s).toString('base64')),
  decryptString: b => Buffer.from(b.toString(), 'base64').toString()
 })
 assert.equal(mod.encryptTable(db, cipher, 'notes', 'root', 'text'), 1)
 const raw = db.prepare('SELECT text FROM notes WHERE root=?').get('demo').text
 assert.ok(raw.startsWith(mod.PREFIX))
 assert.ok(!raw.includes('Sensitive'))
 assert.equal(cipher.decrypt(raw), 'Sensitive architecture notes')
 assert.equal(cipher.decrypt('legacy plaintext'), 'legacy plaintext')
 db.close()
})

test('DAG coordinator orders dependencies, picks roles and halts dependents on failure', async () => {
 const dag = require('./dag-team.cjs')
 assert.ok(dag.selectRoles('Fix SQL injection in auth API').includes('Security engineer'))
 assert.ok(dag.selectRoles('Fix SQL injection in auth API').includes('Database engineer'))
 const ran = []
 const result = await dag.executeDag({
  tasks: [
   { id: 't2', task: 'Add React UI', dependsOn: ['t1'] },
   { id: 't1', task: 'Build backend API', dependsOn: [] },
   { id: 't3', task: 'Fail task', dependsOn: [] },
   { id: 't4', task: 'Blocked downstream', dependsOn: ['t3'] }
  ],
  runTask: async t => {
   ran.push(t.id)
   if (t.id === 't3') throw Error('boom')
   return { summary: 'done ' + t.id }
  }
 })
 assert.ok(ran.indexOf('t1') < ran.indexOf('t2'))
 assert.ok(result.completed.some(c => c.id === 't2'))
 assert.ok(result.failed.some(f => f.id === 't3'))
 assert.ok(result.failed.some(f => f.id === 't4' && /dependency/.test(f.error)))
})

test('visual studio diffs PNG baselines accurately and serves loopback preview', async () => {
 const v = require('./visual-studio.cjs')
 const blue = makePng(8, 8, [0, 0, 255, 255])
 const red = makePng(8, 8, [255, 0, 0, 255])
 const same = v.comparePngBuffers(blue, blue)
 assert.equal(same.passed, true)
 assert.equal(same.diffPercent, 0)
 const diff = v.comparePngBuffers(blue, red)
 assert.equal(diff.passed, false)
 assert.equal(diff.diffPercent, 100)
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'abhiforge-vis-'))
 try {
  const store = v.baselineStore(dir)
  assert.equal(store.compare('home-1100', blue).baselineMissing, true)
  store.save('home-1100', blue)
  assert.equal(store.compare('home-1100', blue).passed, true)
 } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})

test('planning repair handles multi-language test failures while keeping guardrails', () => {
 const p = require('./planning.cjs')
 assert.match(p.repair({ ok: false, code: '1', command: 'python -m unittest discover', text: 'FAIL: test_add' }), /Python test/)
 assert.match(p.repair({ ok: false, code: '1', command: 'gradle --offline check', text: 'AssertionError' }), /Java test/)
 assert.match(p.repair({ ok: false, code: '1', command: 'go test ./...', text: 'FAIL' }), /Go test/)
 assert.equal(p.repair({ ok: true, code: '0' }), null)
 assert.equal(p.repair({ ok: false, code: 'ETIMEDOUT' }), null)
})
