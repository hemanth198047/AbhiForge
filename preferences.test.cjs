const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
test('project budget survives restart and declined isolation downgrade keeps Docker enabled',async()=>{
 const root=fs.mkdtempSync(path.resolve('.evidence-'))
 for(const restart of [false,true]){
  const app=await require('./launch-test.cjs').launch(root)
  try{
   const page=await app.firstWindow()
   page.setDefaultTimeout(20000)
   const click=name=>page.getByRole('button',{name,exact:true}).click()
   if(!restart){
    await app.evaluate(({dialog},root)=>{
     dialog.showOpenDialog=async()=>({filePaths:[root]})
     dialog.showMessageBox=async()=>({response:1})
    },root)
    await click('Open project')
    await page.getByRole('button',{name:'Models',exact:true,disabled:false}).waitFor()
    await assert.rejects(page.evaluate(()=>window.forge.run('isolation','on')),/permission blocks/)
    await page.getByLabel('Project permission').selectOption('Restricted autonomous')
    await page.getByLabel('Isolate tests').click()
    await page.getByText('Docker tests',{exact:true}).waitFor()
   }else{
    await page.getByText('Docker tests',{exact:true}).waitFor()
    await app.evaluate(({dialog})=>{dialog.showMessageBox=async()=>({response:0})})
    const value=await page.evaluate(async()=> (await window.forge.run('isolation','off')).isolated)
    assert.equal(value,true)
   }
   const commands=await page.evaluate(async()=>(await window.forge.run('refresh')).commands)
   assert.ok(commands.includes('gradle --offline check'))
   assert.ok(!commands.includes('git status'))
   for(const [action,value] of [['git'],['stage'],['commit'],['review'],['propose'],['terminal','git status'],['terminal','node --version']]){
    await assert.rejects(page.evaluate(([a,v])=>window.forge.run(a,v),[action,value]),/Host command blocked/)
   }
   await click('Models')
   if(!restart){
    await page.getByLabel('Daily attempt limit').fill('7')
    await click('Set limit')
   }
   await page.getByText(/7 attempts left/).waitFor()
  }finally{await app.close()}
 }
})
