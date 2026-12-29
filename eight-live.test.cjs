const {test}=require('node:test')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {DatabaseSync}=require('node:sqlite')
test('local Qwen proposes eight independent changes without writing source',async()=>{
 const root=fs.mkdtempSync(path.resolve('.evidence-'))
 const files=Array.from({length:8},(_,i)=>'part'+i+'.js')
 const read=(r,f)=>fs.readFileSync(path.join(r,f),'utf8')
 files.forEach((file,i)=>fs.writeFileSync(path.join(root,file),'export const part'+i+' = false;\n'))
 const db=new DatabaseSync(':memory:')
 try{
  const worker=require('./team.cjs').team(require('./inference.cjs').ledger(db))
  const result=await worker.propose(root,{files,parallel:true,role:'Frontend engineer',task:'In each file replace false with true. Preserve the existing named export and do not add any code.'},read,new AbortController().signal,console.log)
  assert.equal(result.changes.length,8)
  result.changes.forEach(({file,before,after},i)=>{
   assert.equal(file,files[i])
   assert.equal(read(root,file),before)
   assert.match(after,new RegExp('^export const part'+i+' *= *true;?\\s*$'))
  })
 }finally{db.close()}
})

test('local meaning search across real dependency sources',async()=>{
 const root=fs.mkdtempSync(path.resolve('.evidence-'))
 for(const dir of ['lodash','eslint/lib','monaco-editor/esm']){
  fs.cpSync(path.resolve('node_modules',dir),path.join(root,dir),{recursive:true,filter:f=>fs.lstatSync(f).isDirectory()||f.endsWith('.js')})
 }
 const db=new DatabaseSync(':memory:')
 try{
  const index=require('./memory.cjs').memory(db,(r,f)=>{
   const p=path.join(r,f)
   if(fs.statSync(p).size>require('./ranges.cjs').maxBytes)throw Error('oversize')
   return fs.readFileSync(p,'utf8')
  },path.join)
  const stats=await index.scan(root)
  const rows=index.rows(root)
  console.log(rows.length,'indexed in',stats.ms,'ms')
  assert.ok(rows.length>1500&&!stats.limited)
  assert.equal((await index.scan(root)).changed,0)
  const worker=require('./team.cjs').team(require('./inference.cjs').ledger(db))
  const result=await worker.related(root,rows,'eslint rule no debugger statement',new AbortController().signal)
  assert.ok(result.matches.includes('eslint/lib/rules/no-debugger.js'))
 }finally{db.close()}
})

test('local Qwen edits one selected line in a multi-megabyte source',async()=>{
 const root=fs.mkdtempSync(path.resolve('.evidence-'))
 const file='feature.js'
 const prefix='/*'+'x'.repeat(2100000)+'*/\n'
 const before=prefix+'export const enabled = false;\n// keep\n'
 fs.writeFileSync(path.join(root,file),before)
 const read=(r,f)=>fs.readFileSync(path.join(r,f),'utf8')
 const db=new DatabaseSync(':memory:')
 try{
  const worker=require('./team.cjs').team(require('./inference.cjs').ledger(db))
  const result=await worker.propose(root,{files:[file],role:'Frontend engineer',task:'Replace false with true in enabled. Preserve the named export. Return only that line.'},read,new AbortController().signal,()=>{})
  assert.equal(result.changes.length,1)
  assert.deepEqual(result.targets,['feature.js @lines 2-2'])
  const after=result.changes[0].after
  assert.ok(after.startsWith(prefix))
  assert.match(after.slice(prefix.length),/^export const enabled *= *true;?\n\/\/ keep\n$/)
  assert.ok(read(root,file)===before)
 }finally{db.close()}
})

test('local Team targets one qualified method in a large TypeScript class',async()=>{
 const root=fs.mkdtempSync(path.resolve('.evidence-'))
 const file='bill.ts'
 const prefix='// outside edit\n'.repeat(1500)+'class Bill {\n'
 const suffix='  tax(){ return 5; }\n}\n'
 const before=prefix+'  total(){ return 1; }\n'+suffix
 fs.writeFileSync(path.join(root,file),before)
 const db=new DatabaseSync(':memory:')
 try{
  const worker=require('./team.cjs').team(require('./inference.cjs').ledger(db))
  const read=(r,f)=>fs.readFileSync(path.join(r,f),'utf8')
  const result=await worker.propose(root,{files:[file],role:'Backend engineer',task:'Change Bill.total to return 2. Preserve the method name. Return only the method.'},read,new AbortController().signal,()=>{})
  assert.deepEqual(result.targets,['bill.ts @lines 1502-1502'])
  const after=result.changes[0].after
  assert.ok(after.startsWith(prefix)&&after.endsWith(suffix))
  const parsed=require('@babel/parser').parse(after,{plugins:['typescript']})
  const method=parsed.program.body[0].body.body[0]
  assert.equal(method.key.name,'total')
  assert.equal(method.body.body.length,1)
  assert.equal(method.body.body[0].type,'ReturnStatement')
  assert.equal(method.body.body[0].argument.value,2)
  assert.ok(read(root,file)===before)
 }finally{db.close()}
})
