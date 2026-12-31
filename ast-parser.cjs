const path = require('node:path')
const { parse: parseJS } = require('@babel/parser')
const { parser: pythonParser } = require('@lezer/python')

function extractSymbols(file, source) {
 const ext = path.extname(file).toLowerCase()
 const symbols = []
 if (/\.(?:[cm]?[jt]sx?)$/.test(ext)) {
  try {
   const ast = parseJS(source, { sourceType: 'unambiguous', plugins: ['typescript', 'jsx', 'decorators-legacy'] })
   const walk = (nodes, scope = '') => {
    for (const raw of nodes || []) {
     const node = raw.declaration || raw
     if (!node) continue
     if (node.type === 'FunctionDeclaration' && node.id?.name) {
      symbols.push({ name: scope + node.id.name, kind: 'function', line: node.loc?.start.line || 1 })
     } else if (node.type === 'ClassDeclaration' && node.id?.name) {
      const cls = scope + node.id.name
      symbols.push({ name: cls, kind: 'class', line: node.loc?.start.line || 1 })
      for (const m of node.body?.body || []) {
       if (m.key?.name && (m.type === 'ClassMethod' || m.type === 'TSDeclareMethod')) {
        symbols.push({ name: cls + '.' + m.key.name, kind: 'method', line: m.loc?.start.line || 1 })
       }
      }
     } else if (node.type === 'TSInterfaceDeclaration' && node.id?.name) {
      symbols.push({ name: scope + node.id.name, kind: 'interface', line: node.loc?.start.line || 1 })
     } else if (node.type === 'TSTypeAliasDeclaration' && node.id?.name) {
      symbols.push({ name: scope + node.id.name, kind: 'type', line: node.loc?.start.line || 1 })
     } else if (node.type === 'VariableDeclaration') {
      for (const d of node.declarations || []) {
       if (d.id?.name) symbols.push({ name: scope + d.id.name, kind: 'variable', line: d.loc?.start.line || 1 })
      }
     }
    }
   }
   walk(ast.program.body)
   return symbols
  } catch { return [] }
 }
 if (ext === '.py') {
  try {
   const tree = pythonParser.parse(source)
   const lineOf = pos => source.slice(0, pos).split('\n').length
   const visit = (node, scope = '') => {
    for (let child = node.firstChild; child; child = child.nextSibling) {
     const target = child.name === 'DecoratedStatement' ? child.lastChild : child
     if (!target || !['FunctionDefinition', 'ClassDefinition'].includes(target.name)) continue
     const id = target.getChild('VariableName')
     if (!id) continue
     const name = scope + source.slice(id.from, id.to)
     symbols.push({ name, kind: target.name === 'ClassDefinition' ? 'class' : 'function', line: lineOf(target.from) })
     const body = target.getChild('Body')
     if (body) visit(body, name + '.')
    }
   }
   visit(tree.topNode)
   return symbols
  } catch { return [] }
 }
 // Comment-safe structural line extractor for Java/Kotlin/Go/Rust/C#/C/C++/SQL.
 const patterns = {
  '.java': /\b(?:class|interface|enum|record)\s+(\w+)|(?:public|private|protected|static|final|\s)+[\w<>\[\]]+\s+(\w+)\s*\(/,
  '.kt': /\b(?:class|interface|object|fun)\s+(\w+)/,
  '.go': /\bfunc\s+(?:\([^)]*\)\s*)?(\w+)|\btype\s+(\w+)\s+(?:struct|interface)/,
  '.rs': /\b(?:fn|struct|enum|trait|mod|impl)\s+(\w+)/,
  '.cs': /\b(?:class|interface|struct|enum|record)\s+(\w+)/,
  '.c': /\b(?:struct|enum|typedef)\s+(\w+)/,
  '.cpp': /\b(?:class|struct|namespace|enum)\s+(\w+)/,
  '.sql': /CREATE\s+(?:TABLE|VIEW|INDEX|FUNCTION)\s+(?:IF\s+NOT\s+EXISTS\s+)?(\w+)/i
 }
 const re = patterns[ext]
 if (!re) return symbols
 const lines = source.split(/\r?\n/)
 for (let i = 0; i < lines.length; i++) {
  const line = lines[i].replace(/\/\/.*$|#.*$/, '').trim()
  if (!line || line.startsWith('*') || line.startsWith('/*')) continue
  const m = re.exec(line)
  const name = m?.[1] || m?.[2]
  if (name && !['if', 'for', 'while', 'switch', 'return', 'catch'].includes(name)) {
   symbols.push({ name, kind: 'symbol', line: i + 1 })
  }
 }
 return symbols.slice(0, 200)
}

function findDefinitions(files, read, query) {
 const needle = String(query || '').trim().toLowerCase()
 if (!needle) return []
 const hits = []
 for (const file of files) {
  let source
  try { source = read(file) } catch { continue }
  for (const sym of extractSymbols(file, source)) {
   if (sym.name.toLowerCase() === needle || sym.name.toLowerCase().endsWith('.' + needle)) {
    hits.push({ file, ...sym })
    if (hits.length >= 40) return hits
   }
  }
 }
 return hits
}

function findReferences(files, read, symbol) {
 const target = String(symbol || '').trim()
 if (!target || !/^[A-Za-z_$][\w$]*$/.test(target)) return []
 const re = new RegExp('\\b' + target + '\\b')
 const hits = []
 for (const file of files) {
  let source
  try { source = read(file) } catch { continue }
  const lines = source.split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
   if (re.test(lines[i])) {
    hits.push({ file, line: i + 1, text: lines[i].trim().slice(0, 140) })
    if (hits.length >= 60) return hits
   }
  }
 }
 return hits
}

module.exports = { extractSymbols, findDefinitions, findReferences }
