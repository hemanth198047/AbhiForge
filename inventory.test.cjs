const {test}=require('node:test')
const fs=require('node:fs'),path=require('node:path')
test('desktop starts approved local stdio MCP inventory',async()=>{
 const root=fs.mkdtempSync(path.resolve('.evidence-'))
 fs.writeFileSync(path.join(root,'sum.test.js'),'// private source')
 const app=await require('./launch-test.cjs').launch(root)
 try{
  await app.evaluate(({dialog},root)=>{
   dialog.showOpenDialog=async()=>({filePaths:[root]})
   dialog.showMessageBox=async(_,options)=>({response:options.detail.includes('standard input')?1:0})
  },root)
  const page=await app.firstWindow()
  page.setDefaultTimeout(18000)
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  await click('Open project')
  await click('Memory')
  await click('Reindex')
  await page.getByText('Local MCP tools',{exact:true}).click()
  await click('List test files')
  await page.locator('details pre').filter({hasText:/^sum\.test\.js$/}).waitFor()
 }finally{await app.close()}
})
