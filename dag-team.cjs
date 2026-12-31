// Multi-agent task dependency DAG coordinator with automatic role selection
// and bounded concurrency (at most 2 independent tasks active at once).
function selectRoles(taskText) {
 const text = String(taskText || '').toLowerCase()
 const picked = new Set()
 if (/(requirement|spec|user story|product)/.test(text)) picked.add('Product manager')
 if (/(architect|design|schema|boundary|module)/.test(text)) picked.add('Principal architect')
 if (/(ui|ux|css|html|layout|responsive|theme)/.test(text)) picked.add('UI designer')
 if (/(accessib|aria|screen reader|contrast|keyboard)/.test(text)) picked.add('Accessibility specialist')
 if (/(react|frontend|component|browser|dom)/.test(text)) picked.add('Frontend engineer')
 if (/(api|server|backend|endpoint|route|service)/.test(text)) picked.add('Backend engineer')
 if (/(sql|database|sqlite|postgres|migration|table)/.test(text)) picked.add('Database engineer')
 if (/(android|mobile|flutter|react native)/.test(text)) picked.add('Mobile engineer')
 if (/(test|spec|coverage|assert|regression|qa)/.test(text)) picked.add('QA engineer')
 if (/(security|auth|xss|injection|secret|owasp|cors)/.test(text)) picked.add('Security engineer')
 if (/(perf|latency|memory|cache|slow|benchmark)/.test(text)) picked.add('Performance engineer')
 if (/(docker|ci|build|package|deploy|installer|release)/.test(text)) picked.add('DevOps engineer')
 if (/(doc|readme|manual|guide|comment)/.test(text)) picked.add('Documentation engineer')
 if (!picked.size) picked.add('Backend engineer')
 picked.add('Code reviewer')
 return [...picked]
}

function buildOrder(tasks) {
 const byId = new Map(tasks.map(t => [t.id, t]))
 const visiting = new Set(), visited = new Set(), layers = new Map()
 function depth(id) {
  if (visiting.has(id)) throw Error('Cyclic task dependency detected: ' + id)
  if (visited.has(id)) return layers.get(id)
  visiting.add(id)
  const task = byId.get(id)
  const deps = (task?.dependsOn || []).filter(d => byId.has(d))
  const d = deps.length ? 1 + Math.max(...deps.map(depth)) : 0
  visiting.delete(id)
  visited.add(id)
  layers.set(id, d)
  return d
 }
 for (const task of tasks) depth(task.id)
 return [...tasks].sort((a, b) => layers.get(a.id) - layers.get(b.id))
}

async function executeDag({ tasks, runTask, concurrency = 2, signal, onProgress = () => {} }) {
 if (!Array.isArray(tasks) || !tasks.length) throw Error('No tasks provided')
 const ordered = buildOrder(tasks)
 const byId = new Map(ordered.map(t => [t.id, t]))
 const completed = new Map(), failed = new Map(), running = new Set()
 const pending = new Set(ordered.map(t => t.id))
 const maxParallel = Math.max(1, Math.min(2, concurrency))

 while (pending.size || running.size) {
  signal?.throwIfAborted()
  const ready = [...pending].filter(id => {
   const deps = (byId.get(id).dependsOn || []).filter(d => byId.has(d))
   if (deps.some(d => failed.has(d))) {
    pending.delete(id)
    failed.set(id, 'Skipped due to failed dependency')
    onProgress({ id, status: 'skipped' })
    return false
   }
   return deps.every(d => completed.has(d))
  })
  if (!ready.length && !running.size && pending.size) {
   throw Error('DAG stalled due to unresolved dependencies')
  }
  const slots = ready.slice(0, maxParallel - running.size)
  if (!slots.length) {
   await Promise.race([...running])
   continue
  }
  for (const id of slots) {
   pending.delete(id)
   const task = byId.get(id)
   const roles = task.roles?.length ? task.roles : selectRoles(task.task)
   const upstream = (task.dependsOn || []).filter(d => completed.has(d)).map(d => ({ id: d, summary: completed.get(d).summary || '' }))
   onProgress({ id, status: 'running', roles })
   const job = (async () => {
    try {
     const res = await runTask({ ...task, roles, upstream }, signal)
     completed.set(id, res || { ok: true })
     onProgress({ id, status: 'done' })
    } catch (err) {
     failed.set(id, String(err.message || err))
     onProgress({ id, status: 'failed', error: String(err.message || err) })
    } finally {
     running.delete(job)
    }
   })()
   running.add(job)
  }
  if (running.size >= maxParallel || !pending.size) await Promise.race([...running])
 }
 return {
  order: ordered.map(t => t.id),
  completed: [...completed.entries()].map(([id, result]) => ({ id, result })),
  failed: [...failed.entries()].map(([id, error]) => ({ id, error }))
 }
}

module.exports = { selectRoles, buildOrder, executeDag }
