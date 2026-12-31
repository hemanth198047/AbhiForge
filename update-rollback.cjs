const fs = require('node:fs')
const path = require('node:path')
const { createHash, randomUUID } = require('node:crypto')
const { DatabaseSync } = require('node:sqlite')

function sha256File(file) {
 return createHash('sha256').update(fs.readFileSync(file)).digest('hex')
}

function verifySqliteFile(file) {
 const check = new DatabaseSync(file, { readOnly: true })
 try {
  return check.prepare('PRAGMA integrity_check').get().integrity_check === 'ok'
 } finally {
  check.close()
 }
}

// Pre-upgrade rollback snapshots for safe, SHA-256-verified recovery.
function rollbackManager(userDataDir) {
 const dir = path.join(userDataDir, 'rollback')
 const metaFile = path.join(dir, 'index.json')

 function readIndex() {
  if (!fs.existsSync(metaFile)) return []
  try {
   const parsed = JSON.parse(fs.readFileSync(metaFile, 'utf8'))
   return Array.isArray(parsed) ? parsed : []
  } catch { return [] }
 }

 function writeIndex(rows) {
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(metaFile, JSON.stringify(rows.slice(0, 10), null, 2), { flush: true })
 }

 function createSnapshot({ currentVersion, dbPath, currentExePath, reason = 'pre-update' }) {
  if (!dbPath || !fs.existsSync(dbPath)) throw Error('Database file not found')
  if (!verifySqliteFile(dbPath)) throw Error('Refusing rollback snapshot of corrupt database')
  fs.mkdirSync(dir, { recursive: true })
  const id = Date.now() + '-' + randomUUID().slice(0, 8)
  const copyPath = path.join(dir, id + '.sqlite')
  fs.copyFileSync(dbPath, copyPath, fs.constants.COPYFILE_EXCL)
  const sha256 = sha256File(copyPath)
  let exeMeta = null
  if (currentExePath && fs.existsSync(currentExePath) && fs.lstatSync(currentExePath).isFile()) {
   const exeCopy = path.join(dir, id + '.exe.bak')
   fs.copyFileSync(currentExePath, exeCopy, fs.constants.COPYFILE_EXCL)
   exeMeta = { file: path.basename(exeCopy), sha256: sha256File(exeCopy), bytes: fs.statSync(exeCopy).size, originalPath: currentExePath }
  }
  const entry = { id, version: String(currentVersion || 'unknown'), reason, createdAt: Date.now(), sha256, bytes: fs.statSync(copyPath).size, file: path.basename(copyPath), exe: exeMeta }
  const rows = [entry, ...readIndex()]
  writeIndex(rows)
  return entry
 }

 function list() {
  return readIndex().map(entry => {
   const file = path.join(dir, path.basename(entry.file))
   const exists = fs.existsSync(file)
   const intact = exists && sha256File(file) === entry.sha256
   let exeIntact = null
   if (entry.exe?.file) {
    const exePath = path.join(dir, path.basename(entry.exe.file))
    exeIntact = fs.existsSync(exePath) && sha256File(exePath) === entry.exe.sha256
   }
   return { ...entry, exists, intact, exeIntact }
  })
 }

 async function restore({ id, dbPath, restoreExePath, approve }) {
  const entry = list().find(r => r.id === id)
  if (!entry || !entry.exists) throw Error('Rollback snapshot not found')
  if (!entry.intact) throw Error('Rollback snapshot hash mismatch (corrupted or tampered)')
  if (restoreExePath && entry.exe?.file && !entry.exeIntact) throw Error('Saved executable hash mismatch (corrupted or tampered)')
  const copyPath = path.join(dir, path.basename(entry.file))
  if (!verifySqliteFile(copyPath)) throw Error('Rollback snapshot failed SQLite integrity check')
  const scope = restoreExePath && entry.exe?.file ? 'profile database and previous executable' : 'profile database'
  if (!await approve('Roll back ' + scope + ' to ' + entry.version + '?', 'Snapshot ' + entry.id + '\nSafety copies of current files will be kept.')) {
   return { restored: false, declined: true }
  }
  const safety = dbPath + '.pre-rollback-' + Date.now()
  if (fs.existsSync(dbPath)) fs.copyFileSync(dbPath, safety)
  const temp = dbPath + '.restore-' + randomUUID().slice(0, 8)
  fs.copyFileSync(copyPath, temp)
  fs.renameSync(temp, dbPath)
  if (!verifySqliteFile(dbPath)) throw Error('Restored database failed integrity check')
  let exeRestored = false, exeSafety = null
  if (restoreExePath && entry.exe?.file) {
   const exeCopy = path.join(dir, path.basename(entry.exe.file))
   exeSafety = restoreExePath + '.pre-rollback-' + Date.now()
   if (fs.existsSync(restoreExePath)) fs.copyFileSync(restoreExePath, exeSafety)
   const exeTemp = restoreExePath + '.restore-' + randomUUID().slice(0, 8)
   fs.copyFileSync(exeCopy, exeTemp)
   fs.renameSync(exeTemp, restoreExePath)
   if (sha256File(restoreExePath) !== entry.exe.sha256) throw Error('Restored executable hash mismatch')
   exeRestored = true
  }
  return { restored: true, id: entry.id, version: entry.version, safetyCopy: safety, exeRestored, exeSafety }
 }

 return { createSnapshot, list, restore }
}

module.exports = { rollbackManager, sha256File, verifySqliteFile }
