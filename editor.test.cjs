const {test}=require('node:test')
const {_electron}=require('playwright')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
test('language files and dirty close guard',async()=>{
 const root=fs.mkdtempSync(path.resolve('.evidence-'))
 const files=['go','rs','cs','sh','sql','xml','md','yaml'].map(x=>'demo.'+x)
 for(const file of files)fs.writeFileSync(path.join(root,file),'sample')
 const app=await _electron.launch({args:['--user-data-dir='+path.join(root,'profile'),'.']})
 try{
  const page=await app.firstWindow()
  await app.evaluate(({dialog},root)=>{
   dialog.showOpenDialog=async()=>({filePaths:[root]})
   dialog.showMessageBox=async()=>({response:1})
   dialog.showMessageBoxSync=()=>0
  },root)
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  await click('Open project')
  await page.getByLabel('Project permission').selectOption('Workspace edit')
  for(const file of files){
   await click(file)
   await click('Editor')
   await page.locator('.monaco-editor').first().waitFor()
   await click('Chat')
  }
  await click('Editor')
  await page.locator('.monaco-editor').first().waitFor()
  await page.keyboard.insertText('changed')
  await page.getByRole('button',{name:'Chat',disabled:true}).waitFor()
  const prevented=app.evaluate(({BrowserWindow})=>new Promise(resolve=>{
   const win=BrowserWindow.getAllWindows()[0]
   win.webContents.once('will-prevent-unload',()=>resolve(true))
   win.close()
  }))
  assert.equal(await prevented,true)
  await click('Reset draft')
  await click('Chat')
 }finally{await app.close()}
})
