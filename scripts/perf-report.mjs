import { DatabaseSync } from 'node:sqlite'
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'

const require = createRequire(import.meta.url)
const { measure } = require('../perf.cjs')
const { memory } = require('../memory.cjs')
const { vectorIndex } = require('../embeddings.cjs')

const root = path.resolve(process.argv[2] || '.')
const db = new DatabaseSync(':memory:')
const read = (r, f) => fs.readFileSync(path.join(r, f), 'utf8')
const index = memory(db, read, (r, d) => path.join(r, d))
const stats = await index.scan(root)
const vectors = vectorIndex(db)
vectors.syncLocal(root, [...index.iterate(root)])
const report = measure({ db, vectors, root, indexStats: stats })
console.log(JSON.stringify(report, null, 2))
db.close()
