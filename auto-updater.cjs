const { verifyManifest, verifyBufferSha512 } = require('./update-manifest.cjs')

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
 return { configured: true, ...verified }
}

async function verifyDownloadedArtifact({ bytes, expectedSha512 }) {
 return verifyBufferSha512(Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes), expectedSha512)
}

module.exports = { checkUpdateFeed, verifyDownloadedArtifact }
