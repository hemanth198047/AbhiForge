const { randomUUID } = require('node:crypto')

function taskRecovery(db) {
 db.exec(`
  CREATE TABLE IF NOT EXISTS agent_runs(
   id TEXT PRIMARY KEY,
   root TEXT NOT NULL,
   goal TEXT NOT NULL,
   status TEXT NOT NULL,
   step INTEGER DEFAULT 0,
   max_steps INTEGER DEFAULT 5,
   history TEXT DEFAULT '[]',
   proposals TEXT DEFAULT '[]',
   updated_at INTEGER NOT NULL
  )
 `)

 function create(root, goal, maxSteps = 5) {
  const id = randomUUID()
  const now = Date.now()
  db.prepare('INSERT INTO agent_runs VALUES(?,?,?,?,0,?,?,?,?)').run(id, root, String(goal).slice(0, 1000), 'running', Math.max(1, Math.min(8, Number(maxSteps) || 5)), '[]', '[]', now)
  return get(id)
 }

 function checkpoint(id, { status = 'running', step = 0, history = [], proposals = [] }) {
  db.prepare('UPDATE agent_runs SET status=?, step=?, history=?, proposals=?, updated_at=? WHERE id=?').run(
   String(status), Number(step) || 0, JSON.stringify(history.slice(-20)), JSON.stringify(proposals.slice(-20)), Date.now(), id
  )
  return get(id)
 }

 function get(id) {
  const row = db.prepare('SELECT * FROM agent_runs WHERE id=?').get(id)
  if (!row) return null
  return {
   id: row.id, root: row.root, goal: row.goal, status: row.status,
   step: row.step, maxSteps: row.max_steps,
   history: JSON.parse(row.history || '[]'),
   proposals: JSON.parse(row.proposals || '[]'),
   updatedAt: row.updated_at
  }
 }

 function latestInterrupted(root) {
  if (!root) return null
  const row = db.prepare("SELECT id FROM agent_runs WHERE root=? AND status='running' ORDER BY updated_at DESC LIMIT 1").get(root)
  return row ? get(row.id) : null
 }

 function dismiss(id) {
  db.prepare("UPDATE agent_runs SET status='dismissed', updated_at=? WHERE id=?").run(Date.now(), id)
 }

 return { create, checkpoint, get, latestInterrupted, dismiss }
}

module.exports = { taskRecovery }
