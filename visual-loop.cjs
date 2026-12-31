const { risky } = require('./memory.cjs')

function summarizeFindings(views, critique) {
 const parts = []
 for (const v of views || []) {
  const issues = []
  if (v.overflow) issues.push('horizontal overflow')
  for (const a of v.violations || []) issues.push(a.help + ' (' + a.count + ')')
  for (const c of v.checks || []) if (!c.pass) issues.push('failed control check: ' + c.name)
  parts.push(v.width + 'px: ' + (issues.length ? issues.join(', ') : 'no measured issues'))
 }
 if (critique?.critique && !risky(critique.critique)) {
  parts.push('Vision critique: ' + critique.critique.slice(0, 400))
 }
 return parts.join('\n')
}

function hasDefects(views) {
 return (views || []).some(v => v.overflow || (v.violations || []).length > 0 || (v.checks || []).some(c => !c.pass))
}

function buildRemediationPrompt(findingsText) {
 return (
  'Improve this HTML to fix all measured layout, responsive and accessibility issues. ' +
  'Preserve visible text and core behavior. Use semantic landmarks, accessible contrast, flexible widths and a viewport meta tag. ' +
  'Keep CSS inline. No external scripts or resources.\n' +
  findingsText
 ).slice(0, 1000)
}

// Bounded visual remediation loop. Never writes directly to disk; stages proposals for approval.
async function runVisualLoop({ html, maxIterations = 2, inspect, generateFix, runVision, signal, onProgress = () => {} }) {
 if (typeof html !== 'string' || !html.trim() || risky(html)) throw Error('Invalid or sensitive HTML')
 const limit = Math.max(1, Math.min(3, Number(maxIterations) || 2))
 let current = html
 const history = []
 for (let i = 1; i <= limit; i++) {
  signal?.throwIfAborted()
  onProgress('Visual check ' + i + ' of ' + limit)
  const views = await inspect(current)
  let critique = null
  if (runVision && views[0]?.image) {
   try { critique = await runVision(views[0].image) } catch {}
  }
  const summary = summarizeFindings(views, critique)
  const defective = hasDefects(views)
  history.push({ iteration: i, defective, summary, violations: views.reduce((n, v) => n + (v.violations?.length || 0), 0), overflow: views.some(v => v.overflow) })
  if (!defective) return { status: 'passed', iterations: i, history, proposedHtml: current === html ? null : current, views }
  if (i === limit || !generateFix) return { status: 'needs_review', iterations: i, history, proposedHtml: current === html ? null : current, views }
  onProgress('Generating UI fix ' + i)
  const prompt = buildRemediationPrompt(summary)
  const next = await generateFix(current, prompt, signal)
  if (!next || risky(next) || next === current) {
   return { status: 'stopped', iterations: i, history, proposedHtml: current === html ? null : current, views }
  }
  current = next
 }
 return { status: 'complete', iterations: limit, history, proposedHtml: current === html ? null : current }
}

module.exports = { summarizeFindings, hasDefects, buildRemediationPrompt, runVisualLoop }
