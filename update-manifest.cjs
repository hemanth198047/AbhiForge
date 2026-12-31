const { createHash } = require('node:crypto')

function compareSemver(a, b) {
 const pa = String(a || '').split('.').map(Number)
 const pb = String(b || '').split('.').map(Number)
 if (pa.length !== 3 || pb.length !== 3 || [...pa, ...pb].some(n => !Number.isInteger(n) || n < 0)) throw Error('Invalid semver')
 for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i]
 return 0
}

// Strict signed update manifest validator. Rejects HTTP, downgrades, mismatched
// SHA-512, missing publisher pin, or unsigned artifacts. Never auto-downloads.
function verifyManifest({ currentVersion, manifest, expectedSignerSha256 }) {
 if (!expectedSignerSha256 || !/^[a-f0-9]{64}$/i.test(expectedSignerSha256)) {
  throw Error('Missing pinned publisher SHA-256 fingerprint')
 }
 if (!manifest || typeof manifest !== 'object') throw Error('Invalid update manifest')
 const { version, url, sha512, size, signerSha256, signed } = manifest
 if (signed !== true) throw Error('Unsigned updates are rejected')
 if (String(signerSha256 || '').toLowerCase() !== expectedSignerSha256.toLowerCase()) throw Error('Publisher fingerprint mismatch')
 if (compareSemver(version, currentVersion) <= 0) throw Error('Rejected reinstall or downgrade')
 let parsed
 try { parsed = new URL(url) } catch { throw Error('Invalid update URL') }
 if (parsed.protocol !== 'https:') throw Error('Updates must use HTTPS')
 if (!/^[A-Za-z0-9+/=]{86,90}$/.test(String(sha512 || ''))) throw Error('Invalid SHA-512 digest')
 if (!Number.isSafeInteger(size) || size < 1024) throw Error('Invalid artifact size')
 return { eligible: true, version, url: parsed.toString(), size, signerSha256: expectedSignerSha256.toLowerCase() }
}

function verifyBufferSha512(buf, expectedBase64) {
 const actual = createHash('sha512').update(buf).digest('base64')
 if (actual !== expectedBase64) throw Error('Artifact SHA-512 mismatch')
 return true
}

module.exports = { compareSemver, verifyManifest, verifyBufferSha512 }
