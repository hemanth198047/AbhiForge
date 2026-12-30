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
test('worker stays alive until the parent has received the last IPC response',async()=>{
 const {fork}=require('node:child_process')
 const child=fork(require.resolve('./team-worker.cjs'),[],{
  stdio:['ignore','ignore','ignore','ipc'],windowsHide:true,execArgv:[],
  env:{SystemRoot:process.env.SystemRoot,ELECTRON_RUN_AS_NODE:'1'}
 })
 const {once}=require('node:events')
 const signal=AbortSignal.timeout(10000)
 try{
  const message=once(child,'message',{signal})
  child.send({model:'unverified',prompt:'fixture-only',system:'test'})
  const [reply]=await message
  assert.equal(reply.retryable,true)
  await new Promise(resolve=>setTimeout(resolve,250))
  assert.equal(child.exitCode,null)
  assert.equal(child.connected,true)
  const stopped=once(child,'close',{signal})
  child.send('received')
  const [code]=await stopped
  assert.equal(code,0)
 }finally{if(child.exitCode===null)child.kill()}
})
