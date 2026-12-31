const fs = require('node:fs')
const path = require('node:path')
const { risky } = require('./memory.cjs')

const adapters = [
 { id: 'openai-compatible', name: 'OpenAI-compatible API', defaultBase: 'https://api.openai.com/v1', local: false, requiresKey: true },
 { id: 'openrouter', name: 'OpenRouter', defaultBase: 'https://openrouter.ai/api/v1', local: false, requiresKey: true },
 { id: 'groq', name: 'Groq', defaultBase: 'https://api.groq.com/openai/v1', local: false, requiresKey: true },
 { id: 'cerebras', name: 'Cerebras', defaultBase: 'https://api.cerebras.ai/v1', local: false, requiresKey: true },
 { id: 'nvidia', name: 'NVIDIA Build', defaultBase: 'https://integrate.api.nvidia.com/v1', local: false, requiresKey: true },
 { id: 'mistral', name: 'Mistral API', defaultBase: 'https://api.mistral.ai/v1', local: false, requiresKey: true },
 { id: 'gemini', name: 'Google Gemini API', defaultBase: 'https://generativelanguage.googleapis.com/v1beta', local: false, requiresKey: true },
 { id: 'anthropic', name: 'Anthropic API', defaultBase: 'https://api.anthropic.com/v1', local: false, requiresKey: true },
 { id: 'lmstudio', name: 'LM Studio (Local)', defaultBase: 'http://127.0.0.1:1234/v1', local: true, requiresKey: false },
 { id: 'llamacpp', name: 'llama.cpp server (Local)', defaultBase: 'http://127.0.0.1:8080/v1', local: true, requiresKey: false }
]

const adapterMap = new Map(adapters.map(a => [a.id, a]))

function isLoopback(url) {
 try {
  const u = new URL(url)
  return u.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname)
 } catch { return false }
}

function validBaseUrl(url, allowRemote) {
 try {
  const u = new URL(url)
  if (isLoopback(url)) return true
  return !!allowRemote && u.protocol === 'https:'
 } catch { return false }
}

// Encrypted credential vault backed by Electron safeStorage (Windows DPAPI).
// Keys never touch project files, SQLite, logs, or CLI arguments.
function credentialVault(userDataDir, safeStorage) {
 const vaultFile = path.join(userDataDir, 'credentials.vault')
 function readAll() {
  if (!fs.existsSync(vaultFile) || !safeStorage?.isEncryptionAvailable?.()) return {}
  try {
   const decrypted = safeStorage.decryptString(fs.readFileSync(vaultFile))
   const parsed = JSON.parse(decrypted)
   return parsed && typeof parsed === 'object' ? parsed : {}
  } catch { return {} }
 }
 function writeAll(map) {
  if (!safeStorage?.isEncryptionAvailable?.()) throw Error('Windows credential encryption unavailable')
  fs.mkdirSync(userDataDir, { recursive: true })
  const encrypted = safeStorage.encryptString(JSON.stringify(map))
  fs.writeFileSync(vaultFile, encrypted, { mode: 0o600, flush: true })
 }
 return {
  save(providerId, key, baseUrl = '') {
   if (!adapterMap.has(providerId)) throw Error('Unknown provider')
   if (typeof key !== 'string' || key.trim().length < 6 || key.length > 512 || /[\r\n\0]/.test(key)) throw Error('Invalid credential format')
   const all = readAll()
   all[providerId] = { key: key.trim(), baseUrl: baseUrl ? String(baseUrl).trim().replace(/\/+$/, '') : '', savedAt: Date.now() }
   writeAll(all)
   return { providerId, stored: true }
  },
  get(providerId) {
   return readAll()[providerId] || null
  },
  remove(providerId) {
   const all = readAll()
   delete all[providerId]
   writeAll(all)
   return { providerId, stored: false }
  },
  listStatus() {
   const all = readAll()
   return adapters.map(a => ({
    ...a,
    configured: !!all[a.id]?.key || a.local,
    baseUrl: all[a.id]?.baseUrl || a.defaultBase,
    savedAt: all[a.id]?.savedAt || null
   }))
  }
 }
}

// Per-provider circuit breaker with exponential backoff.
const breakers = new Map()
function checkBreaker(id) {
 const b = breakers.get(id)
 if (b && b.openUntil > Date.now()) throw Error('Circuit breaker open for ' + id + ' until ' + new Date(b.openUntil).toLocaleTimeString())
}
function recordSuccess(id) { breakers.delete(id) }
function recordFailure(id) {
 const prev = breakers.get(id) || { count: 0, openUntil: 0 }
 const count = prev.count + 1
 breakers.set(id, { count, openUntil: count >= 3 ? Date.now() + Math.min(300000, 15000 * 2 ** (count - 3)) : 0 })
}

async function fetchWithRetry(url, init, signal, maxRetries = 2) {
 let attempt = 0
 while (true) {
  try {
   const res = await fetch(url, { ...init, redirect: 'error', signal: AbortSignal.any([signal || new AbortController().signal, AbortSignal.timeout(20000)]) })
   if (res.status === 429 || res.status >= 500) {
    if (attempt++ < maxRetries) {
     await new Promise(r => setTimeout(r, 300 * 2 ** attempt))
     continue
    }
   }
   return res
  } catch (err) {
   if (signal?.aborted || attempt++ >= maxRetries) throw err
   await new Promise(r => setTimeout(r, 300 * 2 ** attempt))
  }
 }
}

async function probe(adapterId, { baseUrl, apiKey, signal, allowRemote = false } = {}) {
 const spec = adapterMap.get(adapterId)
 if (!spec) throw Error('Unknown provider adapter')
 const base = (baseUrl || spec.defaultBase).replace(/\/+$/, '')
 if (!validBaseUrl(base, allowRemote)) throw Error('Remote endpoint blocked in zero-cost/local mode. Explicitly authorize remote check first.')
 checkBreaker(adapterId)
 try {
  let url = base + '/models'
  const headers = { 'content-type': 'application/json' }
  if (adapterId === 'anthropic') {
   if (apiKey) headers['x-api-key'] = apiKey
   headers['anthropic-version'] = '2023-06-01'
  } else if (adapterId === 'gemini') {
   url = base + '/models' + (apiKey ? '?key=' + encodeURIComponent(apiKey) : '')
  } else if (apiKey) {
   headers.Authorization = 'Bearer ' + apiKey
  }
  const res = await fetchWithRetry(url, { method: 'GET', headers }, signal, 1)
  if (!res.ok) {
   recordFailure(adapterId)
   return { ok: false, provider: adapterId, status: res.status, models: [] }
  }
  const body = await res.json()
  const raw = Array.isArray(body?.data) ? body.data : Array.isArray(body?.models) ? body.models : []
  recordSuccess(adapterId)
  return {
   ok: true,
   provider: adapterId,
   status: res.status,
   models: raw.slice(0, 100).map(m => String(m.id || m.name || '').slice(0, 120)).filter(Boolean)
  }
 } catch (err) {
  recordFailure(adapterId)
  return { ok: false, provider: adapterId, status: 0, error: String(err.message || 'Unreachable').slice(0, 120), models: [] }
 }
}

async function complete(adapterId, { baseUrl, apiKey, model, prompt, system, maxTokens = 512, signal, allowPaid = false }) {
 const spec = adapterMap.get(adapterId)
 if (!spec) throw Error('Unknown provider adapter')
 if (risky(prompt) || risky(system || '')) throw Error('Possible credential in prompt. Blocked.')
 const base = (baseUrl || spec.defaultBase).replace(/\/+$/, '')
 if (!isLoopback(base) && !allowPaid) throw Error('Cloud inference blocked by ZERO_COST policy until explicitly authorized.')
 if (!validBaseUrl(base, allowPaid)) throw Error('Invalid provider base URL')
 if (!model || typeof prompt !== 'string' || !prompt.trim()) throw Error('Model and prompt required')
 checkBreaker(adapterId)
 try {
  let res, text = ''
  if (adapterId === 'anthropic') {
   res = await fetchWithRetry(base + '/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': apiKey || '', 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model, max_tokens: maxTokens, ...(system ? { system } : {}), messages: [{ role: 'user', content: prompt }] })
   }, signal)
   if (!res.ok) throw Error('HTTP ' + res.status)
   const data = await res.json()
   text = data?.content?.filter(c => c.type === 'text').map(c => c.text).join('') || ''
  } else if (adapterId === 'gemini') {
   const target = base + '/models/' + encodeURIComponent(model) + ':generateContent' + (apiKey ? '?key=' + encodeURIComponent(apiKey) : '')
   res = await fetchWithRetry(target, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts: [{ text: (system ? system + '\n\n' : '') + prompt }] }], generationConfig: { maxOutputTokens: maxTokens } })
   }, signal)
   if (!res.ok) throw Error('HTTP ' + res.status)
   const data = await res.json()
   text = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || ''
  } else {
   const headers = { 'content-type': 'application/json' }
   if (apiKey) headers.Authorization = 'Bearer ' + apiKey
   res = await fetchWithRetry(base + '/chat/completions', {
    method: 'POST', headers,
    body: JSON.stringify({ model, max_tokens: maxTokens, messages: [...(system ? [{ role: 'system', content: system }] : []), { role: 'user', content: prompt }] })
   }, signal)
   if (!res.ok) throw Error('HTTP ' + res.status)
   const data = await res.json()
   text = data?.choices?.[0]?.message?.content || ''
  }
  recordSuccess(adapterId)
  return { provider: adapterId, model, text }
 } catch (err) {
  recordFailure(adapterId)
  throw err
 }
}

const registrationGuides = {
 'openai-compatible': { signupUrl: 'https://platform.openai.com/api-keys', keyHint: 'sk-...', note: 'Paid unless pointing at a verified free or local OpenAI-compatible server.' },
 openrouter: { signupUrl: 'https://openrouter.ai/keys', keyHint: 'sk-or-...', note: 'Only :free models with zero prompt/completion pricing qualify for zero-cost mode.' },
 groq: { signupUrl: 'https://console.groq.com/keys', keyHint: 'gsk_...', note: 'Check current developer rate limits and terms before enabling.' },
 cerebras: { signupUrl: 'https://cloud.cerebras.ai', keyHint: 'csk-...', note: 'Verify free tier limits and retention policy before use.' },
 nvidia: { signupUrl: 'https://build.nvidia.com', keyHint: 'nvapi-...', note: 'Verify developer credits vs free allowance.' },
 mistral: { signupUrl: 'https://console.mistral.ai/api-keys', keyHint: 'API key', note: 'Check workspace tier before sending requests.' },
 gemini: { signupUrl: 'https://aistudio.google.com/apikey', keyHint: 'AIza...', note: 'Check free-tier data retention and RPM/RPD limits.' },
 anthropic: { signupUrl: 'https://console.anthropic.com/settings/keys', keyHint: 'sk-ant-...', note: 'Paid API — explicit authorization required.' },
 lmstudio: { signupUrl: 'https://lmstudio.ai', keyHint: 'None required', note: 'Start local server on http://127.0.0.1:1234/v1.' },
 llamacpp: { signupUrl: 'https://github.com/ggml-org/llama.cpp', keyHint: 'None required', note: 'Start local llama-server on http://127.0.0.1:8080/v1.' }
}

async function testCapabilities(adapterId, { baseUrl, apiKey, model, allowRemote = false, signal } = {}) {
 const basic = await probe(adapterId, { baseUrl, apiKey, allowRemote, signal })
 if (!basic.ok) return { ...basic, streaming: false, toolCalling: false }
 const chosen = model || basic.models[0]
 if (!chosen) return { ...basic, streaming: false, toolCalling: false }
 const spec = adapterMap.get(adapterId)
 const base = (baseUrl || spec.defaultBase).replace(/\/+$/, '')
 let streaming = false, toolCalling = false
 if (adapterId !== 'anthropic' && adapterId !== 'gemini') {
  const headers = { 'content-type': 'application/json', ...(apiKey ? { Authorization: 'Bearer ' + apiKey } : {}) }
  try {
   const sRes = await fetchWithRetry(base + '/chat/completions', {
    method: 'POST', headers,
    body: JSON.stringify({ model: chosen, max_tokens: 8, stream: true, messages: [{ role: 'user', content: 'Say OK' }] })
   }, signal, 0)
   streaming = sRes.ok && /event-stream|text\/plain/.test(sRes.headers.get('content-type') || '')
   await sRes.body?.cancel()
  } catch {}
  try {
   const tRes = await fetchWithRetry(base + '/chat/completions', {
    method: 'POST', headers,
    body: JSON.stringify({
     model: chosen, max_tokens: 32,
     tools: [{ type: 'function', function: { name: 'ping', description: 'Return pong', parameters: { type: 'object', properties: {} } } }],
     messages: [{ role: 'user', content: 'Call ping tool' }]
    })
   }, signal, 0)
   if (tRes.ok) {
    const data = await tRes.json()
    toolCalling = Array.isArray(data?.choices?.[0]?.message?.tool_calls) && data.choices[0].message.tool_calls.length > 0
   }
  } catch {}
 }
 return { ...basic, testedModel: chosen, streaming, toolCalling }
}

function readinessReport(vault, ollamaModels = [], gatewayStatus = 'Disconnected') {
 const configured = vault.listStatus()
 return {
  at: Date.now(),
  localOllama: { ready: ollamaModels.length > 0, verifiedModels: ollamaModels },
  freeLlmApi: { status: gatewayStatus },
  providersConfigured: configured.filter(p => p.configured).map(p => ({ id: p.id, name: p.name, local: p.local, guide: registrationGuides[p.id] || null })),
  totalAdapters: configured.length
 }
}

module.exports = { adapters, registrationGuides, isLoopback, validBaseUrl, credentialVault, probe, testCapabilities, complete, readinessReport, checkBreaker, recordFailure, recordSuccess }
