const ai = require('./inference.cjs')

// Extended non-executing evaluation suite covering 16 software engineering categories.
const extendedCases = [
 ['Java', 'In Java what integer does -7 / 2 evaluate to? Answer with only the integer.', s => s === '-3'],
 ['Spring Boot', 'Which Spring Boot annotation combines @Controller and @ResponseBody? Answer with the annotation only.', s => s.replace(/^@/, '') === 'RestController'],
 ['Python', 'What does [x*x for x in range(5) if x%2] evaluate to? Return a JSON array only.', s => JSON.stringify(JSON.parse(s)) === '[1,9]'],
 ['JavaScript', 'What does typeof null evaluate to in JavaScript? Return the lowercase string only.', s => s.replace(/['"`]/g, '') === 'object'],
 ['TypeScript', 'What primitive type does TypeScript infer for function ok(s:string){return s.length>0}? Type name only.', s => s === 'boolean'],
 ['React', 'Which React hook returns a mutable ref object persisting across renders? Hook name only.', s => s === 'useRef'],
 ['SQL', 'Given column n with values 2, NULL, 2, 4, return COUNT(n), COUNT(DISTINCT n), SUM(n) as a JSON array.', s => JSON.stringify(JSON.parse(s)) === '[3,2,8]'],
 ['HTML/CSS', 'Which HTML attribute ensures assistive tech reads alternative text for an <img> element? Attribute name only.', s => s === 'alt'],
 ['Android', 'Which HTTP status code indicates a resource was created (POST success)? Integer only.', s => s === '201'],
 ['Debugging', 'In JS, [10,2,1].sort() puts 10 before 2. What comparator returns ascending numeric order? Reply (a,b)=>a-b only.', s => s.replace(/\s+/g, '') === '(a,b)=>a-b'],
 ['Architecture', 'Which pattern separates read and write models? Reply with the 4-letter acronym only.', s => s.toUpperCase() === 'CQRS'],
 ['Tool calling', 'Return only valid JSON: {"tool":"read_file","path":"src/app.ts"}.', s => { const v = JSON.parse(s); return v.tool === 'read_file' && v.path === 'src/app.ts' && Object.keys(v).length === 2 }],
 ['Multi-file editing', 'Return only a JSON array of 2 distinct relative paths: ["a.ts","b.ts"].', s => { const v = JSON.parse(s); return Array.isArray(v) && v.length === 2 && v[0] !== v[1] }],
 ['Structured output', 'Return only JSON {"ok":true,"count":4}.', s => { const v = JSON.parse(s); return v.ok === true && v.count === 4 && Object.keys(v).length === 2 }],
 ['Instruction following', 'Output exactly the word READY in uppercase with no punctuation.', s => s === 'READY'],
 ['Security', 'Which HTTP response header prevents MIME-type sniffing when set to nosniff? Header name only.', s => s.toLowerCase() === 'x-content-type-options']
]

async function runExtended(root, usage, signal, progress = () => {}) {
 const models = await ai.installed()
 if (!models.length) throw Error('No verified local model available')
 const reports = []
 for (const model of models) {
  const start = Date.now(), checks = []
  let tokens = 0
  for (const [name, prompt, check] of extendedCases) {
   signal.throwIfAborted()
   progress('Extended benchmark · ' + model + ' · ' + name)
   const result = await usage.run(root, [model], signal, m => ai.stream(m, prompt, signal, () => {}, 'Return strictly the requested answer with no markdown or commentary.'))
   let pass = false
   try { pass = !!check(result.text.trim()) } catch {}
   tokens += (result.input || 0) + (result.output || 0)
   checks.push({ name, pass, tokens: result.output || 0 })
  }
  const score = checks.filter(c => c.pass).length
  reports.push({ model, score, total: checks.length, passRate: Math.round((score / checks.length) * 100), ms: Date.now() - start, tokens, checks })
 }
 return { at: Date.now(), suite: 'extended-16', reports }
}

module.exports = { extendedCases, runExtended }
