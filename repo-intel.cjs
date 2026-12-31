const path = require('node:path')
const { risky } = require('./memory.cjs')

const testPattern = /\.(test|spec)\.[^.]+$|(?:^|\/)test_[^/]+\.py$|_test\.(py|go|rs)$|Tests?\.(cs|java)$/i

function extractApiEndpoints(file, source) {
 const found = []
 const patterns = [
  /(?:app|router|server)\.(get|post|put|patch|delete)\s*\(\s*['"`]([^'"`\n]{1,120})['"`]/gi,
  /@(GetMapping|PostMapping|PutMapping|DeleteMapping|PatchMapping|RequestMapping)\s*\(\s*(?:value\s*=\s*)?['"]([^'"\n]{1,120})['"]/g,
  /@(?:app|router)\.(get|post|put|patch|delete)\s*\(\s*['"]([^'"\n]{1,120})['"]/gi
 ]
 for (const re of patterns) {
  for (const m of source.matchAll(re)) {
   found.push({ file, method: m[1].replace(/Mapping$/, '').toUpperCase(), route: m[2] })
   if (found.length >= 20) return found
  }
 }
 return found
}

function extractDbEntities(file, source) {
 const found = new Set()
 for (const m of source.matchAll(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[`"'[]?([a-zA-Z_][\w.]*)[`"'[\]]?/gi)) found.add(m[1])
 for (const m of source.matchAll(/@(?:Entity|Table)\b[^\n]*?(?:name\s*=\s*['"]([^'"]+)['"])?[\s\S]{0,120}?\bclass\s+(\w+)/g)) found.add(m[1] || m[2])
 for (const m of source.matchAll(/\bmodel\s+(\w+)\s*\{/g)) if (file.endsWith('.prisma')) found.add(m[1])
 return [...found].slice(0, 20).map(name => ({ file, name }))
}

function extractDependencies(file, source) {
 const deps = []
 if (/\.[cm]?[jt]sx?$/i.test(file)) {
  for (const m of source.matchAll(/(?:from\s+|require\(\s*|import\s*)['"](\.[^'"]+)['"]/g)) {
   deps.push(path.posix.normalize(path.posix.join(path.posix.dirname(file), m[1])))
  }
 } else if (/\.py$/i.test(file)) {
  for (const m of source.matchAll(/^(?:from\s+([\w.]+)\s+import|import\s+([\w.]+))/gm)) {
   deps.push(m[1] || m[2])
  }
 }
 return [...new Set(deps)].slice(0, 25)
}

function buildRepoMap(files, read, maxFiles = 500) {
 const endpoints = [], entities = [], graph = {}, tests = [], sources = []
 let inspected = 0, skipped = 0
 for (const file of files) {
  if (testPattern.test(file)) tests.push(file)
  else if (/\.(?:[cm]?[jt]sx?|py|java|kt|go|rs|cs)$/i.test(file)) sources.push(file)
  if (inspected >= maxFiles) { skipped++; continue }
  let source
  try { source = read(file) } catch { skipped++; continue }
  if (!source || Buffer.byteLength(source) > 262144 || risky(source)) { skipped++; continue }
  inspected++
  endpoints.push(...extractApiEndpoints(file, source))
  entities.push(...extractDbEntities(file, source))
  const deps = extractDependencies(file, source)
  if (deps.length) graph[file] = deps
 }
 const testMap = sources.slice(0, 100).map(src => {
  const base = path.posix.basename(src, path.posix.extname(src)).toLowerCase()
  const matched = tests.filter(t => t.toLowerCase().includes(base))
  return { source: src, tests: matched.slice(0, 3) }
 })
 return {
  inspected, skipped,
  endpointCount: endpoints.length, endpoints: endpoints.slice(0, 60),
  entityCount: entities.length, entities: entities.slice(0, 60),
  dependencyFiles: Object.keys(graph).length,
  graphPreview: Object.entries(graph).slice(0, 30).map(([file, deps]) => ({ file, deps })),
  testsCount: tests.length,
  unpairedSources: testMap.filter(m => !m.tests.length).slice(0, 30).map(m => m.source),
  testMap: testMap.filter(m => m.tests.length).slice(0, 30)
 }
}

// Pure local deterministic BM25-like lexical scoring over path + symbols (zero external model calls).
function tokenize(text) {
 return String(text || '').replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().match(/[a-z0-9]{2,}/g) || []
}

function rankLocal(rows, query, limit = 15) {
 const qTerms = [...new Set(tokenize(query))]
 if (!qTerms.length) return []
 const docs = []
 const df = new Map()
 let totalLen = 0
 for (const row of rows) {
  const tokens = tokenize(row.file + ' ' + (row.outline || ''))
  if (!tokens.length) continue
  const tf = new Map()
  for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1)
  for (const t of tf.keys()) df.set(t, (df.get(t) || 0) + 1)
  totalLen += tokens.length
  docs.push({ file: row.file, outline: row.outline || '', tf, len: tokens.length })
 }
 if (!docs.length) return []
 const avgdl = totalLen / docs.length
 const N = docs.length
 const k1 = 1.2, b = 0.75
 const scored = []
 for (const d of docs) {
  let score = 0
  for (const t of qTerms) {
   const f = d.tf.get(t) || 0
   if (!f) continue
   const n = df.get(t) || 0
   const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5))
   score += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + b * (d.len / avgdl))))
  }
  if (score > 0) scored.push({ file: d.file, outline: d.outline, score: Math.round(score * 1000) / 1000 })
 }
 return scored.sort((a, b) => b.score - a.score).slice(0, limit)
}

module.exports = { buildRepoMap, extractApiEndpoints, extractDbEntities, extractDependencies, rankLocal }
