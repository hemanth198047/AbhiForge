const {test}=require('node:test')
const assert=require('node:assert/strict')
const {repair,update}=require('./planning.cjs')
const {allowed}=require('./controls.cjs')
const fs=require('node:fs'),path=require('node:path')
test('repair stops proposing after three attempts or if the edit grew too large',()=>{
 const {canPropose}=require('./planning.cjs')
 assert.deepEqual([1,2,3,4].map(n=>canPropose(n,'x')),[true,true,true,false])
 assert.equal(canPropose(2,'x'.repeat(6001)),false)
})
test('task and repair guardrails',()=>{
 assert.equal(allowed('Approved commands','repair'),false)
 assert.equal(repair({ok:true}),null)
 assert.equal(repair({code:'ETIMEDOUT'}),null)
 assert.throws(()=>repair({code:'1',text:'password="sample-value"'}))
 assert.throws(()=>update([],JSON.stringify({task:'password="sample-value"',role:'qa',files:[]}),['qa']))
})
test('task survives restart, failed tests produce a reviewed fix',async()=>{
 const root=fs.mkdtempSync(path.resolve('.evidence-'))
 const file=path.join(root,'add.cjs'),source='module.exports=(a,b)=>a-b\n'
 fs.writeFileSync(file,source)
 fs.writeFileSync(path.join(root,'add.test.cjs'),"require('node:assert').equal(require('./add.cjs')(2,1),3,'add must return a + b')")
 for(let step=0;step<2;step++){
  const app=await require('./launch-test.cjs').launch(root)
  try{
   await app.evaluate(({dialog},root)=>{dialog.showOpenDialog=async()=>({filePaths:[root]});dialog.showMessageBox=async()=>({response:1})},root)
   const page=await app.firstWindow()
   page.setDefaultTimeout(20000)
   const click=name=>page.getByRole('button',{name,exact:true}).click()
   if(!step){
    await click('Open project')
    await page.getByLabel('Project permission').selectOption('Restricted autonomous')
    if(process.env.ABHIFORGE_DOCKER==='1'){
     await page.getByLabel('Isolate tests').click()
     await page.getByText('Docker tests',{exact:true}).waitFor()
    }
    await click('add.cjs')
    await click('Team')
    await page.getByLabel('Task',{exact:true}).fill('Fix addition')
    await click('Save task')
    await page.getByLabel('Status of Fix addition').selectOption('Active')
    await page.getByRole('button',{name:'Load task',disabled:false}).waitFor()
   }else{
    await click('Team')
    assert.equal(await page.getByLabel('Status of Fix addition').inputValue(),'Active')
    await click('Chat')
    if(process.env.ABHIFORGE_DOCKER==='1')assert.ok(await page.getByLabel('Isolate tests').isChecked())
    await click('Test and propose fix')
    await page.getByText('Apply changes').waitFor({timeout:180000})
    assert.equal(fs.readFileSync(file,'utf8'),source)
    await click('Apply changes')
    // The approved repair offers a fresh test run.
    await page.getByRole('status').filter({hasText:'Tests passed'}).waitFor()
   }
  }finally{await app.close()}
 }
})
test('offline repair stops after three reviewed edits and a final failure',{skip:process.env.ABHIFORGE_DOCKER!=='1'},async()=>{
 const root=fs.mkdtempSync(path.resolve('.evidence-'))
 const file=path.join(root,'value.cjs')
 fs.writeFileSync(file,'module.exports = 0\n')
 function expectValue(n){
  fs.writeFileSync(path.join(root,'value.test.cjs'),"require('node:assert').equal(require('./value.cjs'),"+n+",'value.cjs must export the number "+n+"')")
 }
 expectValue(1)
 const app=await require('./launch-test.cjs').launch(root)
 try{
  await app.evaluate(({dialog},root)=>{
   dialog.showOpenDialog=async()=>({filePaths:[root]})
   dialog.showMessageBox=async()=>({response:1})
  },root)
  const page=await app.firstWindow()
  page.setDefaultTimeout(60000)
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  await click('Open project')
  await page.getByLabel('Project permission').selectOption('Restricted autonomous')
  await page.getByLabel('Isolate tests').click()
  await page.getByText('Docker tests',{exact:true}).waitFor()
  await click('value.cjs')
  await click('Test and propose fix')
  for(let i=1;i<=3;i++){
   const apply=page.getByRole('button',{name:'Apply changes',exact:true})
   await page.getByRole('status').filter({hasText:'Review required'}).waitFor()
   assert.equal(fs.readFileSync(file,'utf8').replace(/[;\s]/g,''),'module.exports='+(i-1))
   expectValue(i+1)
   await apply.click()
   await page.getByRole('status').filter({hasText:'Working'}).waitFor()
  }
  await page.getByRole('status').filter({hasText:'Tests failed'}).waitFor()
  assert.equal(fs.readFileSync(file,'utf8').replace(/[;\s]/g,''),'module.exports=3')
  assert.equal(await page.getByRole('button',{name:'Apply changes',exact:true}).count(),0)
 }finally{await app.close()}
})
