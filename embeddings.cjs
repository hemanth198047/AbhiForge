const DIMS = 256

function tokenize(text) {
 const normalized = String(text || '').replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase()
 const words = normalized.match(/[a-z0-9]{2,}/g) || []
 const features = [...words]
 for (const w of words) {
  if (w.length >= 4) {
   for (let i = 0; i <= w.length - 3; i++) features.push('~' + w.slice(i, i + 3))
  }
 }
 return features
}

function hashToken(token) {
 let h = 2166136261
 for (let i = 0; i < token.length; i++) {
  h ^= token.charCodeAt(i)
  h = Math.imul(h, 16777619)
 }
 return h >>> 0
}

// Deterministic local dense embedding (256-dim signed feature hashing, L2-normalized).
function embedLocal(text) {
 const vec = new Float32Array(DIMS)
 const tokens = tokenize(text)
 for (const tok of tokens) {
  const h = hashToken(tok)
  const idx = h % DIMS
  const sign = (h & 0x80000000) ? -1 : 1
  vec[idx] += sign * (tok.startsWith('~') ? 0.5 : 1.0)
 }
 let norm = 0
 for (let i = 0; i < DIMS; i++) norm += vec[i] * vec[i]
 norm = Math.sqrt(norm) || 1
 for (let i = 0; i < DIMS; i++) vec[i] /= norm
 return vec
}

function cosine(a, b) {
 const len = Math.min(a.length, b.length)
 let dot = 0
 for (let i = 0; i < len; i++) dot += a[i] * b[i]
 return dot
}

function toBlob(vec) {
 return Buffer.from(vec.buffer, vec.byteOffset, vec.byteLength)
}

function fromBlob(buf) {
 if (!buf) return null
 return new Float32Array(buf.buffer, buf.byteOffset, Math.floor(buf.byteLength / 4))
}

async function embedOllama(model, text, signal) {
 const res = await fetch('http://127.0.0.1:11434/api/embeddings', {
  method: 'POST', redirect: 'error', signal: signal || AbortSignal.timeout(10000),
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ model, prompt: String(text || '').slice(0, 4000) })
 })
 if (!res.ok) throw Error('Ollama embeddings unavailable')
 const data = await res.json()
 if (!Array.isArray(data?.embedding) || !data.embedding.length) throw Error('Empty embedding')
 const vec = new Float32Array(data.embedding)
 let norm = 0
 for (let i = 0; i < vec.length; i++) norm += vec[i] * vec[i]
 norm = Math.sqrt(norm) || 1
 for (let i = 0; i < vec.length; i++) vec[i] /= norm
 return vec
}

function vectorIndex(db) {
 db.exec('CREATE TABLE IF NOT EXISTS embeddings(root TEXT, file TEXT, stamp TEXT, engine TEXT, vec BLOB, PRIMARY KEY(root, file))')
 const upsert = db.prepare('INSERT OR REPLACE INTO embeddings VALUES(?,?,?,?,?)')
 const getExisting = db.prepare('SELECT file, stamp, engine FROM embeddings WHERE root=?')
 const selectAll = db.prepare('SELECT file, vec, engine FROM embeddings WHERE root=?')

 function syncLocal(root, rows) {
  const existing = new Map(getExisting.all(root).map(r => [r.file, r]))
  const keep = new Set()
  let updated = 0
  db.exec('BEGIN')
  try {
   for (const row of rows) {
    keep.add(row.file)
    const old = existing.get(row.file)
    if (old && old.stamp === row.stamp && old.engine === 'local-hash-256') continue
    const vec = embedLocal(row.file + ' ' + (row.outline || ''))
    upsert.run(root, row.file, row.stamp, 'local-hash-256', toBlob(vec))
    updated++
   }
   for (const file of existing.keys()) {
    if (!keep.has(file)) db.prepare('DELETE FROM embeddings WHERE root=? AND file=?').run(root, file)
   }
   db.exec('COMMIT')
  } catch (err) {
   db.exec('ROLLBACK')
   throw err
  }
  return { total: keep.size, updated, engine: 'local-hash-256' }
 }

 function query(root, text, topK = 15) {
  const qVec = embedLocal(text)
  const results = []
  for (const row of selectAll.iterate(root)) {
   if (row.engine !== 'local-hash-256') continue
   const vec = fromBlob(row.vec)
   if (!vec) continue
   const score = cosine(qVec, vec)
   if (score > 0.01) results.push({ file: row.file, score: Math.round(score * 1000) / 1000 })
  }
  return results.sort((a, b) => b.score - a.score).slice(0, topK)
 }

 return { syncLocal, query }
}

module.exports = { DIMS, embedLocal, embedOllama, cosine, vectorIndex }
