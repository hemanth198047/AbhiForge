const PREFIX = 'enc:v1:'

// Transparent at-rest encryption wrapper using Electron safeStorage (Windows DPAPI).
// Legacy plaintext rows stay readable so older version rollbacks remain compatible.
function dbCrypto(safeStorage) {
 const available = () => !!safeStorage?.isEncryptionAvailable?.()
 return {
  available,
  encrypt(plain) {
   if (typeof plain !== 'string' || !plain || !available()) return plain
   if (plain.startsWith(PREFIX)) return plain
   return PREFIX + safeStorage.encryptString(plain).toString('base64')
  },
  decrypt(value) {
   if (typeof value !== 'string' || !value.startsWith(PREFIX)) return value
   if (!available()) throw Error('Windows encryption unavailable for stored data')
   return safeStorage.decryptString(Buffer.from(value.slice(PREFIX.length), 'base64'))
  },
  isEncrypted(value) {
   return typeof value === 'string' && value.startsWith(PREFIX)
  }
 }
}

function encryptTable(db, crypto, table, keyCol, valueCol) {
 if (!crypto.available()) throw Error('Encryption unavailable on this system')
 const rows = db.prepare('SELECT ' + keyCol + ' AS k, ' + valueCol + ' AS v FROM ' + table).all()
 const update = db.prepare('UPDATE ' + table + ' SET ' + valueCol + '=? WHERE ' + keyCol + '=?')
 let count = 0
 db.exec('BEGIN')
 try {
  for (const row of rows) {
   if (typeof row.v === 'string' && row.v && !crypto.isEncrypted(row.v)) {
    update.run(crypto.encrypt(row.v), row.k)
    count++
   }
  }
  db.exec('COMMIT')
 } catch (err) {
  db.exec('ROLLBACK')
  throw err
 }
 return count
}

module.exports = { dbCrypto, encryptTable, PREFIX }
