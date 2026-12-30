const {test}=require('node:test')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
test('eight automatic Team edits survive restart, apply individually and restore',async()=>{
 const root=fs.mkdtempSync(path.resolve('.evidence-'))
 const files=Array.from({length:8},(_,i)=>'part'+i+'.ts')
 const source=file=>'// '+file+'\n'+'// unrelated\n'.repeat(700)+'export const enabled = false;\n// end\n'
 const read=file=>fs.readFileSync(path.join(root,file),'utf8')
 for(const file of files)fs.writeFileSync(path.join(root,file),source(file))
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
    await page.getByLabel('Task',{exact:true}).fill('In each file set enabled to true. Preserve the named export and semicolon. Return only the updated line.')
    await page.getByLabel('Target files').fill(files.join('\n'))
    await page.getByLabel(/Request two file edits/).check()
    await click('Plan and propose')
   }
   const pending=page.getByText('Pending edits (8)',{exact:true})
   const warning=page.locator('.notice').filter({hasText:/Error|failed|No changes proposed/i})
   await pending.or(warning).first().waitFor({timeout:180000})
   if(!await pending.isVisible()){
    const reason=(await warning.innerText()).match(/Local Team worker stopped unexpectedly|Local Team generation failed|No local route available|Proposal rejected|No changes proposed|Local Team worker timed out/)
    throw Error(reason?.[0]||'Eight-file batch stopped before staging')
   }
   for(const file of files)assert.ok(read(file)===source(file))
   if(!restart)continue
   for(const [i,file] of files.entries()){
    await page.locator('nav').getByRole('button',{name:file,exact:true}).click()
    await click('Apply changes')
    await page.getByRole('status').filter({hasText:'Applied'}).waitFor()
    for(const [j,other] of files.entries()){
     const original=source(other)
     assert.ok(read(other)===(j<=i?original.replace('false','true'):original),other+' after '+file)
    }
   }
   for(const file of files){
    await page.locator('nav').getByRole('button',{name:file,exact:true}).click()
    await page.getByText(/Checkpoint .*Local/).click()
    await click('Restore checkpoint')
    await page.getByRole('status').filter({hasText:'Checkpoint restored'}).waitFor()
    assert.ok(read(file)===source(file))
   }
  }finally{await app.close()}
 }
})
