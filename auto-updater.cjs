const fs = require('node:fs')
const path = require('node:path')
const { execFile } = require('node:child_process')
const { promisify } = require('node:util')
const { verifyManifest, verifyBufferSha512 } = require('./update-manifest.cjs')

const MAX_INSTALLER_BYTES = 400 * 1024 * 1024

// Client-side signed update feed checker. Never auto-downloads or executes
// unverified installers, and rejects unsigned, HTTP, downgraded, or unpinned feeds.
async function checkUpdateFeed({ feedUrl, currentVersion, expectedSignerSha256, signal, fetchImpl = fetch }) {
 if (!feedUrl || !expectedSignerSha256) {
  return { configured: false, eligible: false, reason: 'No signed update feed URL or publisher pin configured.' }
 }
 let parsed
 try { parsed = new URL(feedUrl) } catch { throw Error('Invalid update feed URL') }
 if (parsed.protocol !== 'https:') throw Error('Update feed URL must use HTTPS')
 const res = await fetchImpl(parsed.toString(), {
  method: 'GET',
  redirect: 'error',
  cache: 'no-store',
  signal: signal || AbortSignal.timeout(10000)
 })
 if (!res.ok) throw Error('Update feed returned HTTP ' + res.status)
 const manifest = await res.json()
 const verified = verifyManifest({ currentVersion, manifest, expectedSignerSha256 })
 return { configured: true, ...verified, sha512: manifest.sha512 }
}

async function verifyDownloadedArtifact({ bytes, expectedSha512 }) {
 return verifyBufferSha512(Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes), expectedSha512)
}

async function downloadAndStageUpdate({ feedUrl, currentVersion, expectedSignerSha256, stagingDir, signal, fetchImpl = fetch }) {
 const info = await checkUpdateFeed({ feedUrl, currentVersion, expectedSignerSha256, signal, fetchImpl })
 if (!info.configured || !info.eligible) return { staged: false, ...info }
 const res = await fetchImpl(info.url, {
  method: 'GET',
  redirect: 'error',
  cache: 'no-store',
  signal: signal || AbortSignal.timeout(120000)
 })
 if (!res.ok) throw Error('Update download failed (HTTP ' + res.status + ')')
 const bytes = Buffer.from(await res.arrayBuffer())
 if (bytes.length > MAX_INSTALLER_BYTES || bytes.length !== info.size) {
  throw Error('Downloaded artifact size mismatch')
 }
 verifyBufferSha512(bytes, info.sha512)
 fs.mkdirSync(stagingDir, { recursive: true })
 const fileName = 'AbhiForge-' + info.version + '-x64-Setup.exe'
 const dest = path.join(stagingDir, fileName)
 fs.writeFileSync(dest, bytes, { flag: 'w', flush: true })
 return { staged: true, version: info.version, path: dest, size: bytes.length, sha512: info.sha512, signerSha256: info.signerSha256 }
}

async function installStagedUpdate({ installedExe, stagedInstaller, expectedSignerSha256, approve, execInstall }) {
 if (!expectedSignerSha256 || !/^[a-f0-9]{64}$/i.test(expectedSignerSha256)) {
  throw Error('Missing pinned publisher SHA-256 fingerprint')
 }
 if (!stagedInstaller || !fs.existsSync(stagedInstaller)) throw Error('Staged installer not found')
 if (!await approve('Install verified AbhiForge update?', stagedInstaller + '\nPublisher SHA-256: ' + expectedSignerSha256 + '\nAuthenticode signature and timestamp will be re-verified before launching.')) {
  return { installed: false, declined: true }
 }
 if (execInstall) return execInstall({ installedExe, stagedInstaller, expectedSignerSha256 })
 const shell = path.join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
 const script = path.join(__dirname, 'update-windows.ps1')
 await promisify(execFile)(shell, ['-NoProfile', '-NonInteractive', '-File', script, '-InstalledExe', installedExe, '-Installer', stagedInstaller, '-SignerSha256', expectedSignerSha256, '-Install'], { windowsHide: true, timeout: 180000 })
 return { installed: true, installer: stagedInstaller }
}

module.exports = { checkUpdateFeed, verifyDownloadedArtifact, downloadAndStageUpdate, installStagedUpdate, MAX_INSTALLER_BYTES }
