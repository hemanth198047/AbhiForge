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
test('two saved tasks produce separate pending edits, preserved after restart',async()=>{
 const root=fs.mkdtempSync(path.resolve('.evidence-'))
 const files=['one.js','two.js']
 const tasks=['Set the exported value to 2. Keep module.exports.','Set the exported value to 3. Keep module.exports.']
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
    await click('Run two tasks')
   }
   await page.getByText('Pending edits (2)').waitFor({timeout:180000})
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
