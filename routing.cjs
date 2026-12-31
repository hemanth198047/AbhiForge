const { risky } = require('./memory.cjs')

const profiles = {
 Manual: 'Only the selected local model can run.',
 Fallback: 'Try the selected model first and another verified local model on a retryable server failure.',
 Quality: 'Prefer Qwen Coder for coding work, then Llama if unavailable.',
 Fast: 'Prefer smaller Llama, then Qwen if unavailable.',
 Adaptive: 'Use the best passing local benchmark result, breaking ties by time. Without results the selected local model is used.',
 'Best Quality': 'Highest verified local coding model (Qwen 14B preferred).',
 Balanced: 'Prefer Qwen 14B for edits/architecture and Llama 1B for fast summaries or short checks.',
 'Local Only': 'Strictly local Ollama verified digests only. Never routes externally.',
 'Maximum Token Savings': 'Use exact cache, compact ranges and smaller local model for simple tasks.',
 Architecture: 'Prefer larger local reasoning model (Qwen 14B) for design and structural review.',
 Frontend: 'Prefer Qwen 14B for UI, HTML/CSS/TSX and accessibility tasks.',
 Backend: 'Prefer Qwen 14B for APIs, data logic and server code.',
 'UI Design': 'Prefer Qwen 14B with layout and accessibility checks.',
 Testing: 'Prefer Qwen 14B for test generation and defect repair.',
 Security: 'Prefer Qwen 14B with Local Only policy for sensitive security review.',
 Documentation: 'Prefer fast local Llama 1B for short summaries, or Qwen 14B for detailed docs.'
}

// Honest discovery catalog. Only locally pinned Ollama models and the single
// reviewed OpenRouter route in free-route.cjs are enabled for execution.
const providerCatalog = [
 { id: 'ollama', name: 'Ollama (Local)', status: 'Local verified', cost: 'local', url: 'https://ollama.com', docs: 'https://github.com/ollama/ollama/blob/main/docs/api.md', auth: 'None (127.0.0.1:11434)', retention: 'Local machine only', commercial: 'Per model license', confidence: 'High' },
 { id: 'freellmapi', name: 'FreeLLMAPI (Local Gateway)', status: '1 route verified', cost: 'mixed', url: 'https://github.com/tashfeenahmed/freellmapi', docs: 'https://github.com/tashfeenahmed/freellmapi', auth: 'Desktop unified key (in-memory read-only)', retention: 'Per upstream provider', commercial: 'Per upstream model', confidence: 'Medium' },
 { id: 'openrouter', name: 'OpenRouter (:free variants)', status: '1 route pinned (Q&A only)', cost: 'free-limited', url: 'https://openrouter.ai', docs: 'https://openrouter.ai/docs/guides/routing/model-variants/free', auth: 'API key via gateway', retention: 'Provider dependent', commercial: 'Per model license', confidence: 'High' },
 { id: 'gemini', name: 'Google Gemini API', status: 'Unverified / disabled', cost: 'unknown', url: 'https://aistudio.google.com', docs: 'https://ai.google.dev/gemini-api/docs', auth: 'API key', retention: 'Check tier terms', commercial: 'Check tier terms', confidence: 'Low' },
 { id: 'groq', name: 'Groq', status: 'Unverified / disabled', cost: 'unknown', url: 'https://console.groq.com', docs: 'https://console.groq.com/docs', auth: 'API key', retention: 'Check provider terms', commercial: 'Check provider terms', confidence: 'Low' },
 { id: 'cerebras', name: 'Cerebras', status: 'Unverified / disabled', cost: 'unknown', url: 'https://cloud.cerebras.ai', docs: 'https://inference-docs.cerebras.ai', auth: 'API key', retention: 'Check provider terms', commercial: 'Check provider terms', confidence: 'Low' },
 { id: 'nvidia', name: 'NVIDIA Build', status: 'Unverified / disabled', cost: 'unknown', url: 'https://build.nvidia.com', docs: 'https://docs.api.nvidia.com', auth: 'API key', retention: 'Check provider terms', commercial: 'Check provider terms', confidence: 'Low' },
 { id: 'mistral', name: 'Mistral API', status: 'Unverified / disabled', cost: 'unknown', url: 'https://console.mistral.ai', docs: 'https://docs.mistral.ai', auth: 'API key', retention: 'Check provider terms', commercial: 'Check provider terms', confidence: 'Low' },
 { id: 'github', name: 'GitHub Models', status: 'Unverified / disabled', cost: 'unknown', url: 'https://github.com/marketplace/models', docs: 'https://docs.github.com/en/github-models', auth: 'GitHub PAT', retention: 'Check provider terms', commercial: 'Check provider terms', confidence: 'Low' },
 { id: 'huggingface', name: 'Hugging Face Inference', status: 'Unverified / disabled', cost: 'unknown', url: 'https://huggingface.co', docs: 'https://huggingface.co/docs/api-inference', auth: 'API token', retention: 'Check provider terms', commercial: 'Check model license', confidence: 'Low' },
 { id: 'cloudflare', name: 'Cloudflare Workers AI', status: 'Unverified / disabled', cost: 'unknown', url: 'https://dash.cloudflare.com', docs: 'https://developers.cloudflare.com/workers-ai/', auth: 'API token + Account ID', retention: 'Check provider terms', commercial: 'Check provider terms', confidence: 'Low' },
 { id: 'cohere', name: 'Cohere', status: 'Unverified / disabled', cost: 'unknown', url: 'https://dashboard.cohere.com', docs: 'https://docs.cohere.com', auth: 'API key', retention: 'Trial terms', commercial: 'Restricted on trial', confidence: 'Low' },
 { id: 'lmstudio', name: 'LM Studio (Local)', status: 'Optional / unconfigured', cost: 'local', url: 'https://lmstudio.ai', docs: 'https://lmstudio.ai/docs', auth: 'None (local server)', retention: 'Local machine only', commercial: 'Per model license', confidence: 'Medium' },
 { id: 'llamacpp', name: 'llama.cpp server (Local)', status: 'Optional / unconfigured', cost: 'local', url: 'https://github.com/ggml-org/llama.cpp', docs: 'https://github.com/ggml-org/llama.cpp/tree/master/examples/server', auth: 'None (local server)', retention: 'Local machine only', commercial: 'Per model license', confidence: 'Medium' }
]

const recommendedLocalModels = [
 { name: 'qwen2.5-coder:14b', sizeGB: 9.0, vramGB: 10.0, role: 'Primary coding, review & refactoring', license: 'Apache-2.0 (verify tag)', verified: true },
 { name: 'llama3.2:1b', sizeGB: 1.3, vramGB: 2.0, role: 'Fast checks, short summaries & secondary review', license: 'Llama 3.2 Community', verified: true },
 { name: 'qwen2.5-coder:7b', sizeGB: 4.7, vramGB: 6.0, role: 'Candidate 7B coding model (requires digest pin before use)', license: 'Apache-2.0 (verify tag)', verified: false },
 { name: 'deepseek-coder-v2:lite', sizeGB: 8.9, vramGB: 10.0, role: 'Candidate coding model (requires digest pin before use)', license: 'DeepSeek Model License', verified: false },
 { name: 'gemma3:4b', sizeGB: 3.3, vramGB: 4.5, role: 'Candidate light reasoning model (requires digest pin before use)', license: 'Gemma Terms', verified: false }
]

function classifyTask(prompt, file = '', mode = 'BUILD') {
 const text = String(prompt || '').toLowerCase()
 const len = text.length
 const complex = len > 260 || /(architect|refactor|security|migration|multi.?file|concurren|race|deadlock|optimiz|redesign|audit)/i.test(text) || ['ARCHITECT', 'SECURITY'].includes(mode)
 const simple = !complex && (len < 90 && /(rename|comment|typo|summary|explain|format|docstring)/i.test(text) || ['Documentation'].includes(mode))
 const ext = (file.split('.').pop() || '').toLowerCase()
 const privacySensitive = risky(prompt) || mode === 'SECURITY'
 return {
  complexity: complex ? 'high' : simple ? 'low' : 'medium',
  language: ext || 'text',
  mode,
  privacySensitive,
  requiresTools: ['AUTONOMOUS', 'TEST', 'DEBUG'].includes(mode),
  requiresVision: /(screenshot|visual|pixel|layout image)/i.test(text),
  latencyTolerance: simple ? 'low' : 'normal'
 }
}

function chooseModel(availableModels, requested, profile, taskInfo) {
 const pool = ['qwen2.5-coder:14b', 'llama3.2:1b'].filter(m => availableModels.includes(m))
 if (!pool.length) return { model: '', reason: 'No verified local model available.', candidates: [] }
 const qwen = pool.includes('qwen2.5-coder:14b') ? 'qwen2.5-coder:14b' : pool[0]
 const llama = pool.includes('llama3.2:1b') ? 'llama3.2:1b' : pool[0]
 if (profile === 'Manual' || profile === 'Local Only') {
  const chosen = pool.includes(requested) ? requested : pool[0]
  return { model: chosen, reason: profile + ': pinned local model ' + chosen, candidates: [chosen] }
 }
 if (profile === 'Fast' || profile === 'Documentation') {
  return { model: llama, reason: profile + ': favors smaller fast local model.', candidates: [llama, ...pool.filter(m => m !== llama)] }
 }
 if (profile === 'Balanced' || profile === 'Maximum Token Savings') {
  const chosen = taskInfo?.complexity === 'low' ? llama : qwen
  return { model: chosen, reason: profile + ': ' + (taskInfo?.complexity === 'low' ? 'simple task -> fast model.' : 'code/complex task -> Qwen 14B.'), candidates: [chosen, ...pool.filter(m => m !== chosen)] }
 }
 if (['Quality', 'Best Quality', 'Architecture', 'Frontend', 'Backend', 'UI Design', 'Testing', 'Security'].includes(profile)) {
  return { model: qwen, reason: profile + ': favors highest verified local coding model.', candidates: [qwen, ...pool.filter(m => m !== qwen)] }
 }
 if (profile === 'Fallback') {
  const first = pool.includes(requested) ? requested : qwen
  return { model: first, reason: 'Fallback: primary ' + first + ' with retryable local failover.', candidates: [first, ...pool.filter(m => m !== first)] }
 }
 const chosen = pool.includes(requested) ? requested : qwen
 return { model: chosen, reason: profile + ': selected ' + chosen, candidates: [chosen, ...pool.filter(m => m !== chosen)] }
}

function compactMessages(messages, keepRecent = 6) {
 if (!Array.isArray(messages) || messages.length <= keepRecent) return { messages: messages || [], savedChars: 0, compacted: false }
 const older = messages.slice(0, messages.length - keepRecent)
 const recent = messages.slice(messages.length - keepRecent)
 const beforeChars = older.reduce((n, m) => n + String(m.text || '').length, 0)
 const bullets = older
  .filter(m => m && !risky(String(m.text || '')))
  .slice(-12)
  .map(m => '- ' + String(m.role || 'Msg').slice(0, 40) + ': ' + String(m.text || '').replace(/\s+/g, ' ').trim().slice(0, 120))
 const summary = { role: 'Compacted context', text: 'Summary of ' + older.length + ' earlier entries:\n' + (bullets.join('\n') || '(omitted)') }
 const savedChars = Math.max(0, beforeChars - summary.text.length)
 return { messages: [summary, ...recent], savedChars, compacted: true }
}

function estimateTokensSaved({ cachedTokens = 0, excludedBytes = 0, compactedChars = 0 }) {
 const fromExcluded = Math.round(excludedBytes / 4)
 const fromCompacted = Math.round(compactedChars / 4)
 return { cachedTokens, fromExcluded, fromCompacted, totalEstimated: cachedTokens + fromExcluded + fromCompacted }
}

function simulateRouting({ prompt, file = '', mode = 'BUILD', profile = 'Balanced', availableModels = [], zeroCost = true, quotaRoutes = [] }) {
 const task = classifyTask(prompt, file, mode)
 const picked = chooseModel(availableModels, availableModels[0] || '', profile, task)
 const trace = []
 for (const cand of picked.candidates) {
  trace.push({ route: 'ollama:' + cand, costTier: 'local', decision: cand === picked.model ? 'selected' : 'fallback', reason: cand === picked.model ? picked.reason : 'Backup local route on retryable error.' })
 }
 for (const q of quotaRoutes) {
  if (zeroCost && !['local', 'verified-free'].includes(q.costTier)) {
   trace.push({ route: q.canonicalKey, costTier: q.costTier, decision: 'blocked', reason: 'Blocked under ZERO_COST policy.' })
  } else if (q.daily?.limit && q.daily.remaining <= 0) {
   trace.push({ route: q.canonicalKey, costTier: q.costTier, decision: 'skipped', reason: 'Daily quota exhausted.' })
  } else if (!q.enabled) {
   trace.push({ route: q.canonicalKey, costTier: q.costTier, decision: 'skipped', reason: 'Route disabled.' })
  } else if (!trace.some(t => t.route === q.canonicalKey)) {
   trace.push({ route: q.canonicalKey, costTier: q.costTier, decision: 'eligible', reason: 'Eligible under current quota & cost policy.' })
  }
 }
 return { task, profile, selectedModel: picked.model || null, reason: picked.reason, trace }
}

module.exports = { profiles, providerCatalog, recommendedLocalModels, classifyTask, chooseModel, simulateRouting, compactMessages, estimateTokensSaved }
