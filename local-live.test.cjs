const {test}=require('node:test')
const assert=require('node:assert/strict')
const {DatabaseSync}=require('node:sqlite')
const ai=require('./inference.cjs')
test('approved temporary Llama residency and real local generation following a simulated 503',async()=>{
 const model='llama3.2:1b'
 const resident=async()=>!!(await ai.diagnostics()).find(m=>m.name===model)?.vram
 const was=await resident()
 const db=new DatabaseSync(':memory:')
 try{
  await ai.load(model,false)
  assert.equal(await resident(),false)
  await ai.load(model,true)
  assert.equal(await resident(),true)
  const abort=new AbortController()
  const result=await ai.ledger(db).run('demo',ai.routes(await ai.installed(),'qwen2.5-coder:14b','Fallback'),abort.signal,name=>{
   if(name!==model)throw Object.assign(Error('Injected 503'),{retryable:true})
   return ai.stream(name,'Return only the source for a JavaScript function double(x).',abort.signal,()=>{})
  })
  assert.equal(result.model,model)
  assert.ok(result.output>0)
  assert.ok(result.input>0)
 }finally{
  if(await resident()!==was)await ai.load(model,was)
  db.close()
 }
})
