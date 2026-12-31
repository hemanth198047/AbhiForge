const { createHash, randomUUID } = require('node:crypto')
const { risky } = require('./memory.cjs')

const builtIn = [
 { id: 'builtin-folder-summary', name: 'folder_summary', description: 'Count indexed files and tests by top-level folder (path-only stdio MCP)', builtIn: true },
 { id: 'builtin-test-candidates', name: 'test_candidates', description: 'Find JS/TS sources without adjacent test or spec files (path-only stdio MCP)', builtIn: true },
 { id: 'builtin-test-inventory', name: 'test_inventory', description: 'List likely test files from indexed paths (path-only stdio MCP)', builtIn: true }
]

function mcpRegistry(db) {
 db.exec('CREATE TABLE IF NOT EXISTS mcp_servers(id TEXT PRIMARY KEY, name TEXT, command TEXT, args TEXT, description TEXT, enabled INTEGER, approved_stamp TEXT, created INTEGER)')

 function stampOf(entry) {
  return createHash('sha256').update(JSON.stringify([entry.name, entry.command, entry.args])).digest('hex')
 }

 function list() {
  const rows = db.prepare('SELECT id,name,command,args,description,enabled,approved_stamp,created FROM mcp_servers ORDER BY name').all()
  return {
   builtIn,
   external: rows.map(r => {
    let args = []
    try { args = JSON.parse(r.args) } catch {}
    return { id: r.id, name: r.name, command: r.command, args, description: r.description, enabled: !!r.enabled, approved: !!r.approved_stamp && r.approved_stamp === stampOf({ name: r.name, command: r.command, args }), created: r.created }
   })
  }
 }

 function add(input) {
  const data = typeof input === 'string' ? JSON.parse(input) : input
  const name = String(data?.name || '').trim()
  const command = String(data?.command || '').trim()
  const description = String(data?.description || '').trim()
  const args = Array.isArray(data?.args) ? data.args.map(a => String(a)) : []
  if (!/^[a-z0-9][a-z0-9_-]{1,47}$/i.test(name)) throw Error('MCP name must be 2-48 letters, digits, hyphens or underscores')
  if (!command || command.length > 260 || /[\r\n\0;&|`$<>]/.test(command)) throw Error('Invalid MCP executable')
  if (args.length > 16 || args.some(a => a.length > 200 || /[\r\n\0]/.test(a))) throw Error('Invalid MCP arguments')
  if (description.length > 240 || risky(name + ' ' + command + ' ' + args.join(' ') + ' ' + description)) throw Error('Check description and remove possible credentials')
  const id = randomUUID()
  db.prepare('INSERT INTO mcp_servers VALUES(?,?,?,?,?,0,NULL,?)').run(id, name, command, JSON.stringify(args), description, Date.now())
  return list()
 }

 async function toggle(id, enable, approve) {
  const row = db.prepare('SELECT * FROM mcp_servers WHERE id=?').get(id)
  if (!row) throw Error('MCP server not found')
  if (!enable) {
   db.prepare('UPDATE mcp_servers SET enabled=0 WHERE id=?').run(id)
   return list()
  }
  const args = JSON.parse(row.args || '[]')
  const stamp = stampOf({ name: row.name, command: row.command, args })
  if (!await approve('Enable external MCP server ' + row.name + '?', 'Command: ' + row.command + ' ' + args.join(' ') + '\nExternal MCP servers execute with your Windows account permissions. Only enable trusted tools.')) return list()
  db.prepare('UPDATE mcp_servers SET enabled=1, approved_stamp=? WHERE id=?').run(stamp, id)
  return list()
 }

 function remove(id) {
  db.prepare('DELETE FROM mcp_servers WHERE id=?').run(id)
  return list()
 }

 return { list, add, toggle, remove, builtIn }
}

module.exports = { mcpRegistry, builtIn }
