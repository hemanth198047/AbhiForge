const fs = require('node:fs')
const path = require('node:path')
const http = require('node:http')
const zlib = require('node:zlib')

const PNG_SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])

// Minimal pure-Node PNG decoder (8-bit RGB/RGBA, non-interlaced) for real
// baseline pixel-diff visual regression checks without external dependencies.
function decodePng(buf) {
 if (!Buffer.isBuffer(buf) || buf.length < 33 || !buf.subarray(0, 8).equals(PNG_SIG)) throw Error('Invalid PNG')
 let pos = 8, width = 0, height = 0, bitDepth = 0, colorType = 0
 const idat = []
 while (pos < buf.length) {
  const len = buf.readUInt32BE(pos)
  const type = buf.subarray(pos + 4, pos + 8).toString('ascii')
  const data = buf.subarray(pos + 8, pos + 8 + len)
  pos += 12 + len
  if (type === 'IHDR') {
   width = data.readUInt32BE(0)
   height = data.readUInt32BE(4)
   bitDepth = data[8]
   colorType = data[9]
   if (bitDepth !== 8 || ![2, 6].includes(colorType) || data[12] !== 0) throw Error('Unsupported PNG format')
  } else if (type === 'IDAT') idat.push(data)
  else if (type === 'IEND') break
 }
 const bpp = colorType === 6 ? 4 : 3
 const stride = width * bpp
 const raw = zlib.inflateSync(Buffer.concat(idat))
 const out = Buffer.alloc(width * height * 4)
 const prev = Buffer.alloc(stride)
 let off = 0
 const paeth = (a, b, c) => {
  const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c)
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c
 }
 for (let y = 0; y < height; y++) {
  const filter = raw[off++]
  const row = Buffer.alloc(stride)
  for (let x = 0; x < stride; x++) {
   const v = raw[off++]
   const a = x >= bpp ? row[x - bpp] : 0
   const b = prev[x]
   const c = x >= bpp ? prev[x - bpp] : 0
   if (filter === 0) row[x] = v
   else if (filter === 1) row[x] = (v + a) & 255
   else if (filter === 2) row[x] = (v + b) & 255
   else if (filter === 3) row[x] = (v + ((a + b) >> 1)) & 255
   else if (filter === 4) row[x] = (v + paeth(a, b, c)) & 255
   else throw Error('Unsupported PNG filter')
  }
  row.copy(prev)
  for (let x = 0; x < width; x++) {
   const s = x * bpp, d = (y * width + x) * 4
   out[d] = row[s]
   out[d + 1] = row[s + 1]
   out[d + 2] = row[s + 2]
   out[d + 3] = bpp === 4 ? row[s + 3] : 255
  }
 }
 return { width, height, data: out }
}

function comparePngBuffers(baselineBuf, currentBuf, threshold = 10, maxDiffPercent = 1.0) {
 const a = decodePng(baselineBuf)
 const b = decodePng(currentBuf)
 if (a.width !== b.width || a.height !== b.height) {
  return { sameSize: false, passed: false, diffPixels: Math.max(a.width * a.height, b.width * b.height), totalPixels: a.width * a.height, diffPercent: 100 }
 }
 const totalPixels = a.width * a.height
 let diffPixels = 0
 for (let i = 0; i < a.data.length; i += 4) {
  if (Math.abs(a.data[i] - b.data[i]) > threshold ||
      Math.abs(a.data[i + 1] - b.data[i + 1]) > threshold ||
      Math.abs(a.data[i + 2] - b.data[i + 2]) > threshold ||
      Math.abs(a.data[i + 3] - b.data[i + 3]) > threshold) diffPixels++
 }
 const diffPercent = Math.round((diffPixels / totalPixels) * 10000) / 100
 return { sameSize: true, width: a.width, height: a.height, diffPixels, totalPixels, diffPercent, passed: diffPercent <= maxDiffPercent }
}

function baselineStore(baseDir) {
 const dir = path.join(baseDir, 'baselines')
 const safeKey = key => String(key || '').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120)
 return {
  save(key, pngBuffer) {
   decodePng(pngBuffer)
   fs.mkdirSync(dir, { recursive: true })
   const file = path.join(dir, safeKey(key) + '.png')
   fs.writeFileSync(file, pngBuffer, { flush: true })
   return file
  },
  compare(key, pngBuffer) {
   const file = path.join(dir, safeKey(key) + '.png')
   if (!fs.existsSync(file)) return { baselineMissing: true, passed: false }
   return comparePngBuffers(fs.readFileSync(file), pngBuffer)
  }
 }
}

const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png' }

// Ephemeral loopback-only static preview server with strict path containment.
function startPreviewServer(root) {
 const realRoot = fs.realpathSync.native(path.resolve(root))
 const server = http.createServer((req, res) => {
  try {
   const reqPath = decodeURIComponent(new URL(req.url || '/', 'http://127.0.0.1').pathname)
   const rel = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '')
   if (rel.includes('..') || rel.includes('\0')) return res.writeHead(403).end()
   const full = path.join(realRoot, rel)
   if (!fs.existsSync(full) || fs.realpathSync.native(full) !== full || !fs.lstatSync(full).isFile()) return res.writeHead(404).end()
   const ext = path.extname(full).toLowerCase()
   if (!mime[ext]) return res.writeHead(403).end()
   res.writeHead(200, {
    'content-type': mime[ext],
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer'
   }).end(fs.readFileSync(full))
  } catch { res.writeHead(400).end() }
 })
 return new Promise((resolve, reject) => {
  server.on('error', reject)
  server.listen(0, '127.0.0.1', () => {
   const url = 'http://127.0.0.1:' + server.address().port + '/'
   resolve({ url, close: () => new Promise(r => { server.closeAllConnections?.(); server.close(() => r()) }) })
  })
 })
}

async function visionCritique(model, dataUrl, signal) {
 const base64 = String(dataUrl || '').replace(/^data:image\/png;base64,/, '')
 if (!base64 || base64.length > 5_000_000) throw Error('Invalid screenshot data')
 const res = await fetch('http://127.0.0.1:11434/api/generate', {
  method: 'POST', redirect: 'error', signal: signal || AbortSignal.timeout(45000),
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({
   model, stream: false, images: [base64],
   prompt: 'Critique this desktop/mobile UI screenshot for layout, spacing, hierarchy, readability and visual bugs in under 120 words.'
  })
 })
 if (!res.ok) throw Error('Vision model request failed (HTTP ' + res.status + ')')
 const data = await res.json()
 return { model, critique: String(data?.response || '').trim() }
}

module.exports = { decodePng, comparePngBuffers, baselineStore, startPreviewServer, visionCritique }
