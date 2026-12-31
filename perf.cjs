const os = require('node:os')

function measure({ db, vectors, root, indexStats } = {}) {
 const start = process.hrtime.bigint()
 const mem = process.memoryUsage()
 let sqliteMs = null, vectorQueryMs = null
 if (db) {
  const t0 = process.hrtime.bigint()
  db.prepare('PRAGMA quick_check').get()
  sqliteMs = Math.round(Number(process.hrtime.bigint() - t0) / 1e4) / 100
 }
 if (vectors && root) {
  const t0 = process.hrtime.bigint()
  vectors.query(root, 'performance benchmark test', 10)
  vectorQueryMs = Math.round(Number(process.hrtime.bigint() - t0) / 1e4) / 100
 }
 return {
  at: Date.now(),
  uptimeSec: Math.round(process.uptime()),
  rssMiB: Math.round(mem.rss / 1048576),
  heapUsedMiB: Math.round(mem.heapUsed / 1048576),
  heapTotalMiB: Math.round(mem.heapTotal / 1048576),
  freeRamMiB: Math.round(os.freemem() / 1048576),
  sqliteCheckMs: sqliteMs,
  vectorQueryMs,
  indexFiles: indexStats?.total ?? null,
  indexMs: indexStats?.ms ?? null,
  indexFilesPerSec: indexStats?.ms > 0 ? Math.round((indexStats.total / indexStats.ms) * 1000) : null,
  measureOverheadMs: Math.round(Number(process.hrtime.bigint() - start) / 1e4) / 100
 }
}

module.exports = { measure }
