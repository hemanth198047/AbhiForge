const {test}=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
test('static preview blocks scripts, approved sandbox exercises inline app at both widths',async()=>{
 const root=fs.mkdtempSync(path.resolve('.evidence-'))
 fs.writeFileSync(path.join(root,'app.html'),`<html lang="en"><title>Fixture</title><main style="width:970px"><h1>Demo</h1><button>Before</button></main><script>
 if(typeof require==='undefined'&&typeof process==='undefined'){
 document.querySelector("main").style.width='auto'
 document.querySelector("button").onclick=e=>{e.target.textContent="After"}
 }</script></html>`)
 const app=await require('./launch-test.cjs').launch(root)
 try{
  await app.evaluate(({dialog},root)=>{
   dialog.showOpenDialog=async()=>({filePaths:[root]})
   dialog.showMessageBox=async()=>({response:1})
  },root)
  const page=await app.firstWindow()
  page.setDefaultTimeout(40000)
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  await click('Open project')
  await page.getByLabel('Project permission').selectOption('Approved commands')
  await click('app.html')
  await click('Quality')
  await click('Check layout')
  await page.getByText(/390 px .*Horizontal overflow/).waitFor()
  await click('Test inline interaction')
  await page.getByText(/390 px .*Fits width/).waitFor()
  assert.equal(await page.getByText(/Button changed text or control state .*Passed/).count(),2)
 }finally{await app.close()}
})
