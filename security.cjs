const { execFile } = require('node:child_process')
const { promisify } = require('node:util')
const fs = require('node:fs')
const path = require('node:path')
const { risky } = require('./memory.cjs')

const policies = ['Local Only', 'Approved Cloud Providers', 'Public Code Allowed', 'Restricted Corporate Project']

const owaspRules = [
 { id: 'XSS_SINK', severity: 'high', re: /\b(?:innerHTML|outerHTML)\s*=|dangerouslySetInnerHTML|document\.write\s*\(/, message: 'Unsafe HTML injection sink' },
 { id: 'EVAL_EXEC', severity: 'high', re: /\b(?:eval|new\s+Function)\s*\(/, message: 'Dynamic code execution sink' },
 { id: 'SHELL_INTERP', severity: 'high', re: /\bexec(?:Sync)?\s*\(\s*`[^`]*\$\{/, message: 'Interpolated shell command execution' },
 { id: 'SQL_INTERP', severity: 'high', re: /\b(?:SELECT|INSERT|UPDATE|DELETE)\b[^'"`\n]{0,80}\$\{/i, message: 'Possible SQL string interpolation' },
 { id: 'TLS_DISABLED', severity: 'high', re: /rejectUnauthorized\s*:\s*false/, message: 'TLS certificate verification disabled' },
 { id: 'CORS_WILDCARD', severity: 'medium', re: /Access-Control-Allow-Origin['"]?\s*[:=]\s*['"]\*['"]/i, message: 'Wildcard CORS header' },
 { id: 'WEAK_HASH', severity: 'medium', re: /createHash\s*\(\s*['"](?:md5|sha1)['"]/i, message: 'Weak cryptographic hash (MD5/SHA-1)' },
 { id: 'PROTO_POLLUTION', severity: 'medium', re: /\[['"]__proto__['"]\]|Object\.assign\s*\([^,]+,\s*req\.(?:body|query)/, message: 'Potential prototype pollution / mass assignment' },
 { id: 'HTTP_ENDPOINT', severity: 'low', re: /['"]http:\/\/(?!127\.0\.0\.1|localhost\b|0\.0\.0\.0\b|project\.invalid\b)[^'"\s]+/i, message: 'Unencrypted HTTP endpoint URL' },
 { id: 'TODO_SEC', severity: 'low', re: /(?:TODO|FIXME)\b.*\b(?:auth|security|bypass|vuln|csrf|xss|secret)\b/i, message: 'Security-related TODO/FIXME' }
]

function scanProject(files, read, maxFiles = 1000) {
 const findings = []
 let scanned = 0, withheld = 0, skipped = 0
 for (const file of files) {
  if (scanned >= maxFiles) { skipped++; continue }
  let source
  try { source = read(file) } catch { skipped++; continue }
  if (!source || Buffer.byteLength(source) > 524288) { skipped++; continue }
  scanned++
  if (risky(source)) {
   withheld++
   findings.push({ file, line: 0, id: 'SECRET_HEURISTIC', severity: 'high', message: 'Possible credential detected (value withheld)' })
   continue
  }
  if (/\.(?:md|txt)$/i.test(file)) continue
  const lines = source.split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
   for (const rule of owaspRules) {
    if (rule.re.test(lines[i])) {
     findings.push({ file, line: i + 1, id: rule.id, severity: rule.severity, message: rule.message })
     if (findings.length >= 250) break
    }
   }
   if (findings.length >= 250) break
  }
  if (findings.length >= 250) break
 }
 const summary = {
  high: findings.filter(f => f.severity === 'high').length,
  medium: findings.filter(f => f.severity === 'medium').length,
  low: findings.filter(f => f.severity === 'low').length
 }
 return { scanned, withheld, skipped, total: findings.length, summary, findings }
}

function findBinary(name) {
 const ext = process.platform === 'win32' ? ['.exe', '.cmd', ''] : ['']
 for (const dir of (process.env.PATH || '').split(path.delimiter).filter(Boolean)) {
  for (const suffix of ext) {
   const full = path.join(dir, name + suffix)
   try { if (fs.lstatSync(full).isFile()) return full } catch {}
  }
 }
 return null
}

function detectScanners() {
 return [
  { id: 'gitleaks', name: 'Gitleaks', binary: findBinary('gitleaks'), purpose: 'Secret scanning across working tree/history' },
  { id: 'semgrep', name: 'Semgrep', binary: findBinary('semgrep'), purpose: 'Static application security analysis (SAST)' },
  { id: 'osv-scanner', name: 'OSV-Scanner', binary: findBinary('osv-scanner'), purpose: 'Dependency vulnerability scanning' },
  { id: 'npm', name: 'npm audit', binary: findBinary('npm'), purpose: 'Node.js lockfile vulnerability check' }
 ].map(s => ({ id: s.id, name: s.name, available: !!s.binary, purpose: s.purpose }))
}

async function runScanner(root, id, signal) {
 if (!root || fs.realpathSync.native(root) !== root) throw Error('Invalid project')
 const binary = findBinary(id)
 if (!binary) throw Error(id + ' is not installed on PATH')
 const specs = {
  gitleaks: ['detect', '--no-git', '--redact', '--source', root],
  semgrep: ['scan', '--quiet', '--metrics=off', '--config=auto', root],
  'osv-scanner': ['scan', '--recursive', root],
  npm: ['audit', '--json', '--audit-level=moderate']
 }
 if (!specs[id]) throw Error('Unsupported scanner')
 const exec = promisify(execFile)
 try {
  const { stdout, stderr } = await exec(binary, specs[id], { cwd: root, windowsHide: true, timeout: 60000, maxBuffer: 512 * 1024, signal })
  const raw = (stdout || '') + (stderr || '')
  return { ok: true, id, output: risky(raw) ? 'Output withheld for possible credentials' : raw.slice(-12000) }
 } catch (err) {
  const raw = (err.stdout || '') + (err.stderr || '')
  return { ok: false, id, code: String(err.code ?? 'error'), output: risky(raw) ? 'Output withheld for possible credentials' : (raw || err.message).slice(-12000) }
 }
}

function cloudAllowed(policy) {
 return policy === 'Approved Cloud Providers' || policy === 'Public Code Allowed'
}

module.exports = { policies, owaspRules, scanProject, detectScanners, runScanner, cloudAllowed }
