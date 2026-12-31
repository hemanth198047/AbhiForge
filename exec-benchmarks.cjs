const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { execFile } = require('node:child_process')
const { promisify } = require('node:util')

// Disposable executable coding/debugging benchmarks executed strictly in isolated
// temporary directories using Node's built-in test runner (no repo modifications).
const executableSuites = [
 {
  id: 'js-bugfix',
  name: 'JavaScript bug fix (executable)',
  file: 'sum.cjs',
  broken: 'module.exports = (a, b) => a - b\n',
  testFile: 'sum.test.cjs',
  testCode: "const assert=require('node:assert/strict');const sum=require('./sum.cjs');assert.equal(sum(2,3),5);assert.equal(sum(-1,4),3);",
  prompt: 'Fix sum.cjs so it returns a + b. Return only the complete CommonJS file.'
 },
 {
  id: 'js-json-filter',
  name: 'JSON transform & validation (executable)',
  file: 'filter.cjs',
  broken: 'module.exports = items => items\n',
  testFile: 'filter.test.cjs',
  testCode: "const assert=require('node:assert/strict');const f=require('./filter.cjs');assert.deepEqual(f([{id:1,active:true},{id:2,active:false}]),[{id:1,active:true}]);assert.deepEqual(f([]),[]);",
  prompt: 'Fix filter.cjs to return only items where item.active === true. Return only the complete CommonJS file.'
 },
 {
  id: 'js-safe-escape',
  name: 'HTML XSS escaping (security executable)',
  file: 'escape.cjs',
  broken: 'module.exports = s => String(s)\n',
  testFile: 'escape.test.cjs',
  testCode: "const assert=require('node:assert/strict');const esc=require('./escape.cjs');assert.equal(esc('<script>\"&'), '&lt;script&gt;&quot;&amp;');",
  prompt: 'Fix escape.cjs to escape &, <, >, and " to HTML entities. Return only the complete CommonJS file.'
 }
]

async function runExecutableCase(spec, candidateCode) {
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'abhiforge-bench-'))
 const start = Date.now()
 try {
  fs.writeFileSync(path.join(dir, spec.file), candidateCode, 'utf8')
  fs.writeFileSync(path.join(dir, spec.testFile), spec.testCode, 'utf8')
  const exec = promisify(execFile)
  try {
   await exec(process.execPath, ['--test', spec.testFile], { cwd: dir, timeout: 10000, windowsHide: true, env: { SystemRoot: process.env.SystemRoot, ELECTRON_RUN_AS_NODE: '1' } })
   return { id: spec.id, name: spec.name, passed: true, compiled: true, ms: Date.now() - start }
  } catch (err) {
   const compiled = !/SyntaxError/.test((err.stderr || '') + (err.stdout || ''))
   return { id: spec.id, name: spec.name, passed: false, compiled, ms: Date.now() - start }
  }
 } finally {
  fs.rmSync(dir, { recursive: true, force: true })
 }
}

async function runExecutableSuite({ callModel, signal, onProgress = () => {} }) {
 const results = []
 let totalTokens = 0
 const started = Date.now()
 for (const spec of executableSuites) {
  signal?.throwIfAborted()
  onProgress('Executable benchmark · ' + spec.name)
  const reply = await callModel(spec.prompt + '\nCurrent file:\n' + spec.broken, signal)
  const code = String(reply?.text || '').replace(/^\x60{3}\w*\r?\n/, '').replace(/\r?\n\x60{3}\s*$/, '').trim() + '\n'
  totalTokens += (reply?.input || 0) + (reply?.output || 0)
  const outcome = await runExecutableCase(spec, code)
  results.push({ ...outcome, tokens: reply?.output || 0 })
 }
 const passed = results.filter(r => r.passed).length
 return {
  at: Date.now(), suite: 'executable-3',
  passed, total: results.length, passRate: Math.round((passed / results.length) * 100),
  totalMs: Date.now() - started, tokens: totalTokens, results
 }
}

module.exports = { executableSuites, runExecutableCase, runExecutableSuite }
