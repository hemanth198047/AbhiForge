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

test('approved CSS and JS snapshots drive both layouts',async()=>{
 const root=fs.mkdtempSync(path.resolve('.evidence-'))
 fs.writeFileSync(path.join(root,'app.html'),`<html lang="en"><title>Fixture</title><main style="width:970px"><h1>Demo</h1><button>Before</button></main></html>`)
 fs.writeFileSync(path.join(root,'theme.css'),'main {width:auto!important}')
 fs.writeFileSync(path.join(root,'events.js'),'document.querySelector("button").onclick=e=>e.target.textContent="Done"')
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
  await page.getByLabel('Optional project assets').fill('theme.css\nevents.js')
  await click('Test inline interaction')
  await page.getByText(/390 px .*Fits width/).waitFor()
  assert.equal(await page.getByText(/Button changed text or control state .*Passed/).count(),2)
 }finally{await app.close()}
})
test('preview asset list rejects traversal, excessive inputs, secrets and raw closing tags',()=>{
 const {assetList,attach}=require('./quality.cjs')
 for(const input of ['../outside.js','https://example.org/x.js','x.html','a.js\n'.repeat(9)])assert.throws(()=>assetList(input))
 for(const source of ['</script>', 'password="sample-value"', 'x'.repeat(1048576)])assert.throws(()=>attach('x',['a.js'],()=>source))
})
