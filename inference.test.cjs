const {test}=require('node:test')
const assert=require('node:assert/strict')
const {DatabaseSync}=require('node:sqlite')
const {eligible,routes,ledger,installed,load}=require('./inference.cjs')
const models=['qwen2.5-coder:14b','llama3.2:1b']
test('daily caps survive ledger restart, isolate projects and count retry attempts',async()=>{
 const db=new DatabaseSync(':memory:'),first=ledger(db),signal=new AbortController().signal
 first.configure('demo',1)
 let attempts=0
 await assert.rejects(first.run('demo',models,signal,async()=>{
  attempts++
  throw Object.assign(Error('offline'),{retryable:true})
 }),/Daily direct/)
 assert.equal(attempts,1)
 const next=ledger(db)
 assert.equal(next.budget('demo').limit,1)
 assert.equal(next.budget('demo',next.budget('demo').reset).attempts,0)
 assert.throws(()=>next.configure('demo',-1))
 await next.run('other',models,signal,async()=>({input:10,output:2}))
 assert.equal(next.budget('other').tokens,12)
 next.configure('demo',0)
 await next.run('demo',models,signal,async()=>({}))
 assert.equal(next.budget('demo').attempts,2)
 db.close()
})
test('unknown, remote, unpinned and paid routes never dispatch',async t=>{
 for(const name of ['auto','paid','unknown','free-router'])assert.throws(()=>routes(models,name,'Quality'))
 assert.equal(eligible({name:models[0],digest:'wrong'}),false)
 assert.equal(eligible({name:models[1],digest:'baf6a787fdffd633537aa2eb51cfd54cb93ff08e28040095462bb63daf552878',remote_host:'remote'}),false)
 assert.deepEqual(routes([...models,'unknown'],models[0],'Fast'),models.slice().reverse())
 assert.deepEqual(routes([models[1]],models[0],'Manual'),[])
 assert.deepEqual(routes([models[1]],models[0],'Fallback'),[models[1]])
 const calls=[]
 t.mock.method(globalThis,'fetch',async url=>{
  calls.push(url)
  return Response.json({models:[{name:models[0],digest:'wrong'}]})
 })
 for(const name of ['auto',models[0]])await assert.rejects(load(name,true),/Ineligible/)
 assert.ok(calls.every(url=>url==='http://127.0.0.1:11434/api/tags'))
})
test('bounded retry and cancellation with injected first route failure',async()=>{
 const db=new DatabaseSync(':memory:'),stats=ledger(db),abort=new AbortController()
 const result=await stats.run('demo',models,abort.signal,async m=>{
  if(m===models[0])throw Object.assign(Error('offline'),{retryable:true})
  return {input:7,output:5}
 })
 assert.equal(result.model,models[1])
 assert.equal(stats.summary('demo').length,2)
 assert.equal(stats.summary('other').length,0)
 abort.abort()
 await assert.rejects(stats.run('demo',models,abort.signal,()=>assert.fail()),/abort/i)
 db.close()
})
test('hardware diagnostics return valid host metrics without failing',async()=>{
 const info=await require('./inference.cjs').hardware()
 assert.ok(info.totalRamMiB>0)
 assert.ok(info.cpuCount>=1)
 assert.equal(typeof info.recommendation,'string')
})
