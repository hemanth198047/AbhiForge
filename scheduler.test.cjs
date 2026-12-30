const {test}=require('node:test')
const assert=require('node:assert/strict')
const {schedule}=require('./scheduler.cjs')
const fs=require('node:fs'),path=require('node:path')
function fixture(){
 const tasks=['one','two'].map(id=>({id,task:id,role:'Backend engineer',status:'Planned',files:[id+'.ts']}))
 return {tasks,input:{taskIds:['one','two']},root:'demo',signal:new AbortController().signal,
  pending:[],progress:()=>{},read:()=> 'original',propose:()=>assert.fail('unexpected dispatch')}
}
test('pair rejects overlapping, pending, completed and excessive targets before dispatch',async()=>{
 const job=fixture()
 job.tasks[1].files=['ONE.ts @lines 1-1']
 await assert.rejects(schedule(job),/distinct/)
 job.tasks[1].files=['two.ts']
 job.pending=['Two.ts']
 await assert.rejects(schedule(job),/existing proposals/)
 job.pending=[]
 job.tasks[1].status='Done'
 await assert.rejects(schedule(job),/unfinished/)
 job.tasks[1].status='Active'
 job.tasks[1].files=Array.from({length:8},(_,i)=>i+'.ts')
 await assert.rejects(schedule(job),/eight/)
})
test('one failed task cancels its sibling and waits for cleanup',async()=>{
 const job=fixture()
 let stopped=false
 job.propose=async(root,task,read,signal)=>{
  assert.equal(task.parallel,false)
  if(task.id==='two')throw Error('fixture failure')
  await new Promise(resolve=>signal.addEventListener('abort',resolve,{once:true}))
  stopped=true
  signal.throwIfAborted()
 }
 await assert.rejects(schedule(job),/fixture failure/)
 assert.equal(stopped,true)
})
test('stale sources invalidate both tasks even after the first finishes',async()=>{
 const job=fixture()
 let stale=false
 job.read=(_,file)=>stale&&file==='one.ts'?'changed':'original'
 job.propose=async(_,task)=>{
  if(task.id==='two')stale=true
  return {changes:[{}]}
 }
 await assert.rejects(schedule(job),/Source changed/)
})
for(const count of [2,8])test(count+' saved tasks produce separate pending edits, preserved after restart',{skip:count===8&&process.env.ABHIFORGE_QUEUE!=='1'},async()=>{
 const root=fs.mkdtempSync(path.resolve('.evidence-'))
 const files=Array.from({length:count},(_,i)=>'value'+i+'.js')
 const tasks=files.map((_,i)=>'Set the exported value to '+(i+2)+'. Keep module.exports.')
 for(const file of files)fs.writeFileSync(path.join(root,file),'module.exports = 1\n')
 for(const restart of [false,true]){
  const app=await require('./launch-test.cjs').launch(root)
  try{
   await app.evaluate(({dialog},root)=>{
    dialog.showOpenDialog=async()=>({filePaths:[root]})
    dialog.showMessageBox=async()=>({response:1})
   },root)
   const page=await app.firstWindow()
   page.setDefaultTimeout(25000)
   const click=name=>page.getByRole('button',{name,exact:true}).click()
   if(!restart){
    await click('Open project')
    await page.getByLabel('Project permission').selectOption('Restricted autonomous')
    await click('Team')
    for(const [i,task] of tasks.entries()){
     await page.getByLabel('Task',{exact:true}).fill(task)
     await page.getByLabel('Target files').fill(files[i])
     await click('Save task')
     await page.getByLabel('Queue '+task).waitFor()
    }
    for(const task of tasks)await page.getByLabel('Queue '+task).check()
    if(process.env.ABHIFORGE_RETRY==='1')await page.getByLabel('Retry a temporary local model failure',{exact:false}).check()
    await click(count===2?'Run two tasks':'Run 8 tasks')
   }
   const pending=page.getByText('Pending edits ('+count+')')
   const failed=page.locator('.notice').filter({hasText:/Error|failed|No changes proposed/i})
   await pending.or(failed).first().waitFor({timeout:count*90000})
   if(!await pending.isVisible()){
    const reason=(await failed.innerText()).match(/Local Team worker stopped unexpectedly|Local Team generation failed|No local route available|Proposal rejected|No changes proposed|Local Team worker timed out/)
    throw Error(reason?.[0]||'Team did not stage the requested edits. Inspect the disposable project audit.')
   }

   for(const file of files)assert.equal(fs.readFileSync(path.join(root,file),'utf8'),'module.exports = 1\n')
   if(!restart)continue
   await click('Team')
   for(const task of tasks)assert.equal(await page.getByLabel('Status of '+task).inputValue(),'Active')
   for(const [i,file] of files.entries()){
    await page.locator('nav').getByRole('button',{name:file,exact:true}).click()
    await click('Apply changes')
    await page.getByRole('status').filter({hasText:'Applied'}).waitFor()
    assert.equal(fs.readFileSync(path.join(root,file),'utf8').replace(/[;\s]/g,''),'module.exports='+(i+2))
   }
  }finally{await app.close()}
 }
})
test('eight jobs stay within two slots and preserve order after retry',async()=>{
 const job=fixture()
 const ids=job.input.taskIds=Array.from({length:8},(_,i)=>String(i))
 job.tasks=ids.map(id=>({...job.tasks[0],id,files:[id+'.ts']}))
 job.input.retryUnchanged=true
 let active=0,peak=0,calls=0
 job.propose=async(_,{id})=>{
  const attempt=++calls
  peak=Math.max(peak,++active)
  await new Promise(resolve=>setImmediate(resolve))
  active--
  return {changes:attempt===1?[]:[id],targets:[id]}
 }
 assert.deepEqual((await schedule(job)).changes,ids)
 assert.equal(peak,2)
 assert.equal(calls,9)
})
test('unchanged retry is optional and bounded',async()=>{
 for(const retryUnchanged of [false,true]){
  const job=fixture()
  job.input.retryUnchanged=retryUnchanged
  let calls=0
  job.propose=async(_,task)=>{
   if(task.id==='one')calls++
   return {changes:task.id==='one'?[]:[{}]}
  }
  await assert.rejects(schedule(job),/No changes/)
  assert.equal(calls,retryUnchanged?2:1)
 }
})
test('temporary retry is opt-in, counts requests, and cannot bypass a cap',async()=>{
 const {DatabaseSync}=require('node:sqlite')
 for(const [retryTransient,cap,expected] of [[false,4,1],[true,1,1],[true,2,2]]){
  const db=new DatabaseSync(':memory:')
  try{
   const stats=require('./inference.cjs').ledger(db)
   stats.configure('demo',cap)
   const job=fixture()
   job.input.retryTransient=retryTransient
   let calls=0
   job.propose=async(root,task,read,signal)=>{
    if(task.id==='one')await stats.run(root,['qwen2.5-coder:14b'],signal,async()=>{
     if(++calls===1)throw Object.assign(Error('offline'),{retryable:true})
     return {input:2,output:1}
    })
    return {targets:task.files,changes:[task.id]}
   }
   if(expected===2)assert.deepEqual((await schedule(job)).changes,['one','two'])
   else await assert.rejects(schedule(job),retryTransient?/limit/:/route/)
   assert.equal(calls,expected)
   assert.equal(stats.budget('demo').attempts,expected)
  }finally{db.close()}
 }
})
test('cancellation interrupts retry delay and permanent failures never retry',async()=>{
 const job=fixture(),stop=new AbortController()
 job.signal=stop.signal
 job.input.retryTransient=true
 let calls=0
 job.propose=async(_,task)=>{
  if(task.id==='two')return {changes:[{}]}
  calls++
  throw Object.assign(Error('temporary'),{retryable:true})
 }
 job.progress=()=>stop.abort()
 await assert.rejects(schedule(job),/abort/i)
 assert.equal(calls,1)
 const permanent=fixture()
 permanent.input.retryTransient=true
 permanent.propose=async()=>{calls++;throw Error('Blocked route')}
 await assert.rejects(schedule(permanent),/Blocked route/)
 assert.equal(calls,3)
})
test('combined retry options never grant a second retry to the same job',async()=>{
 const job=fixture()
 Object.assign(job.input,{retryTransient:true,retryUnchanged:true})
 let attempts=0
 job.propose=async(_,task)=>{
  if(task.id==='two')return {changes:[{}]}
  if(++attempts===1)throw Object.assign(Error('try later'),{retryable:true})
  return {changes:[]}
 }
 await assert.rejects(schedule(job),/after retry/)
 assert.equal(attempts,2)
})
