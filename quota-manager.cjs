const { risky } = require('./memory.cjs')

const costTiers = ['local', 'verified-free', 'trial', 'credit', 'paid', 'unknown']

function quotaManager(db) {
 db.exec(`
  CREATE TABLE IF NOT EXISTS provider_quotas(
   canonical_key TEXT PRIMARY KEY,
   provider TEXT NOT NULL,
   model TEXT NOT NULL,
   cost_tier TEXT NOT NULL,
   rpm_limit INTEGER DEFAULT 0,
   rpd_limit INTEGER DEFAULT 0,
   tpd_limit INTEGER DEFAULT 0,
   reset_rule TEXT DEFAULT 'rolling-24h',
   verified_at INTEGER,
   enabled INTEGER DEFAULT 1
  );
  CREATE TABLE IF NOT EXISTS provider_usage_log(
   id INTEGER PRIMARY KEY,
   canonical_key TEXT NOT NULL,
   at INTEGER NOT NULL,
   tokens INTEGER DEFAULT 0,
   outcome TEXT NOT NULL,
   cost_usd REAL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS pul_key_at ON provider_usage_log(canonical_key, at);
 `)

 function canonicalKey(provider, model) {
  return String(provider || '').trim().toLowerCase() + ':' + String(model || '').trim().toLowerCase()
 }

 function configure({ provider, model, costTier = 'unknown', rpmLimit = 0, rpdLimit = 0, tpdLimit = 0, resetRule = 'rolling-24h', enabled = true }) {
  if (!provider || !model || !costTiers.includes(costTier)) throw Error('Invalid quota configuration')
  if ([rpmLimit, rpdLimit, tpdLimit].some(n => !Number.isSafeInteger(Number(n)) || Number(n) < 0)) throw Error('Limits must be non-negative integers')
  const key = canonicalKey(provider, model)
  db.prepare('INSERT OR REPLACE INTO provider_quotas VALUES(?,?,?,?,?,?,?,?,?,?)').run(
   key, provider, model, costTier, Number(rpmLimit), Number(rpdLimit), Number(tpdLimit),
   String(resetRule || 'rolling-24h').slice(0, 40), Date.now(), enabled ? 1 : 0
  )
  return status(key)
 }

 function usageSince(key, ms, now) {
  return db.prepare('SELECT COUNT(*) reqs, COALESCE(SUM(tokens),0) tokens, COALESCE(SUM(cost_usd),0) cost FROM provider_usage_log WHERE canonical_key=? AND at>?').get(key, now - ms)
 }

 function status(key, now = Date.now()) {
  const row = db.prepare('SELECT * FROM provider_quotas WHERE canonical_key=?').get(key)
  if (!row) return null
  const min = usageSince(key, 60000, now)
  const day = usageSince(key, 86400000, now)
  const oldestDay = db.prepare('SELECT MIN(at) firstAt FROM provider_usage_log WHERE canonical_key=? AND at>?').get(key, now - 86400000)?.firstAt
  return {
   canonicalKey: row.canonical_key, provider: row.provider, model: row.model,
   costTier: row.cost_tier, enabled: !!row.enabled, resetRule: row.reset_rule,
   verifiedAt: row.verified_at,
   minute: { used: min.reqs, limit: row.rpm_limit, remaining: row.rpm_limit ? Math.max(0, row.rpm_limit - min.reqs) : null },
   daily: { used: day.reqs, limit: row.rpd_limit, remaining: row.rpd_limit ? Math.max(0, row.rpd_limit - day.reqs) : null, resetAt: oldestDay ? oldestDay + 86400000 : null },
   tokensDaily: { used: day.tokens, limit: row.tpd_limit, remaining: row.tpd_limit ? Math.max(0, row.tpd_limit - day.tokens) : null },
   spendUsd: Math.round(day.cost * 10000) / 10000
  }
 }

 function listAll(now = Date.now()) {
  return db.prepare('SELECT canonical_key FROM provider_quotas ORDER BY provider, model').all().map(r => status(r.canonical_key, now))
 }

 function canDispatch(key, { zeroCost = true, now = Date.now() } = {}) {
  const s = status(key, now)
  if (!s) return { ok: !zeroCost, reason: 'Unregistered quota/cost tier (blocked in ZERO_COST mode)' }
  if (!s.enabled) return { ok: false, reason: 'Provider route disabled' }
  if (zeroCost && !['local', 'verified-free'].includes(s.costTier)) return { ok: false, reason: 'Cost tier "' + s.costTier + '" blocked in ZERO_COST mode' }
  if (s.minute.limit && s.minute.remaining <= 0) return { ok: false, reason: 'Minute rate limit reached' }
  if (s.daily.limit && s.daily.remaining <= 0) return { ok: false, reason: 'Daily request quota exhausted' }
  if (s.tokensDaily.limit && s.tokensDaily.remaining <= 0) return { ok: false, reason: 'Daily token quota exhausted' }
  return { ok: true, status: s }
 }

 function record(key, { tokens = 0, outcome = 'ok', costUsd = 0, now = Date.now() } = {}) {
  db.prepare('INSERT INTO provider_usage_log(canonical_key,at,tokens,outcome,cost_usd) VALUES(?,?,?,?,?)').run(
   key, now, Math.max(0, Number(tokens) || 0), String(outcome).slice(0, 40), Math.max(0, Number(costUsd) || 0)
  )
 }

 function totals(now = Date.now()) {
  const row = db.prepare('SELECT COUNT(*) requests, COALESCE(SUM(tokens),0) tokens, COALESCE(SUM(cost_usd),0) spend FROM provider_usage_log WHERE at>?').get(now - 86400000)
  return { requests: row.requests, tokens: row.tokens, spendUsd: Math.round(row.spend * 10000) / 10000, routes: listAll(now) }
 }

 function classifyFailure(err) {
  const msg = String(err?.message || err || '').toLowerCase()
  if (/429|rate.?limit|too many/.test(msg)) return 'rate_limit'
  if (/quota|exhausted|402|limit reached/.test(msg)) return 'quota_exhausted'
  if (/timeout|503|502|500|econn|unavailable|retryable/.test(msg) || err?.retryable) return 'transient'
  return 'permanent'
 }

 function buildHandoff(taskState) {
  if (!taskState) return ''
  const parts = []
  if (taskState.goal && !risky(taskState.goal)) parts.push('Goal: ' + String(taskState.goal).slice(0, 240))
  if (taskState.file) parts.push('File: ' + taskState.file)
  if (Array.isArray(taskState.completedSteps) && taskState.completedSteps.length) {
   parts.push('Completed: ' + taskState.completedSteps.slice(-5).join('; ').slice(0, 240))
  }
  if (taskState.lastError && !risky(taskState.lastError)) parts.push('Prior failure: ' + String(taskState.lastError).slice(0, 160))
  return parts.join('\n')
 }

 async function failoverExecute({ candidates, taskState, zeroCost = true, signal, call }) {
  const attempts = []
  const handoff = buildHandoff(taskState)
  for (const cand of candidates) {
   signal?.throwIfAborted()
   const key = canonicalKey(cand.provider, cand.model)
   const gate = canDispatch(key, { zeroCost })
   if (!gate.ok) {
    attempts.push({ key, skipped: true, reason: gate.reason })
    continue
   }
   try {
    const res = await call(cand, attempts.length ? handoff : '')
    record(key, { tokens: (res?.input || 0) + (res?.output || 0), outcome: 'ok', costUsd: res?.costUsd || 0 })
    return { ...res, selected: cand, canonicalKey: key, handoffUsed: attempts.some(a => !a.skipped), attempts }
   } catch (err) {
    const category = classifyFailure(err)
    record(key, { tokens: 0, outcome: category })
    attempts.push({ key, skipped: false, category, reason: String(err.message || err).slice(0, 160) })
    if (signal?.aborted || category === 'permanent') throw err
   }
  }
  throw Error('All eligible providers failed or are blocked by quota/cost policy')
 }

 return { canonicalKey, configure, status, listAll, canDispatch, record, totals, classifyFailure, buildHandoff, failoverExecute }
}

module.exports = { quotaManager, costTiers }
