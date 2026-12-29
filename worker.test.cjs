const {test}=require('node:test')
const assert=require('node:assert/strict')
const {request}=require('./team-worker.cjs')
const {DatabaseSync}=require('node:sqlite')
const {ledger}=require('./inference.cjs')
test('worker refuses unverified model without repeating input',async()=>{
 await assert.rejects(request('unverified','fixture-only',new AbortController().signal,'test'),error=>
  error.retryable===true&&!error.message.includes('fixture-only'))
})
test('worker cancellation is accounted for and blocks subsequent dispatch at the cap',async()=>{
 const db=new DatabaseSync(':memory:')
 try{
  const usage=ledger(db)
  usage.configure('fixture',1)
  const stop=new AbortController()
  const models=['qwen2.5-coder:14b']
  const pending=usage.run('fixture',models,stop.signal,name=>request(name,'fixture',stop.signal,'test'))
  stop.abort()
  await assert.rejects(pending,{name:'AbortError'})
  assert.equal(db.prepare('SELECT result FROM usage').get().result,'cancelled')
  await assert.rejects(usage.run('fixture',models,new AbortController().signal,()=>assert.fail('unexpected dispatch')),/limit reached/)
 }finally{db.close()}
})
