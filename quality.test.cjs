const {test}=require('node:test')
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {_electron}=require('playwright')
const {inspect}=require('./quality.cjs')
test('static findings omit secrets, detect lint issues, security sinks and multi-node cycles',()=>{
 const data={
  'a.js':"import './b.js'; const unused=1",
  'b.js':"import './c.js'",
  'c.js':"import './a.js'",
  'd.ts':"import './e.ts'",
  'e.ts':"import './d.ts'",
  's.js':'el.innerHTML = userInput; fetch(u, {rejectUnauthorized: false})',
  'secret.js':'const password="sample-only"'
 }
 const report=inspect(Object.keys(data).map(file=>({file})),file=>data[file])
 const text=JSON.stringify(report)
 assert.match(text,/a\.js → b\.js → c\.js → a\.js/)
 assert.match(text,/Circular import with e\.ts/)
 assert.match(text,/unsafe HTML injection sink/)
 assert.match(text,/TLS certificate verification disabled/)
 assert.match(text,/no-unused-vars/)
 assert.doesNotMatch(text,/sample-only/)
})
test('live desktop preview detects then verifies an improved layout',async()=>{
 const root=fs.mkdtempSync(path.resolve('.evidence-'))
 console.log(root)
 const file=path.join(root,'page.html')
 fs.writeFileSync(file,'<html lang="en"><title>Example</title><main style="width:880px"><img><h1>Demo</h1></main><script>document.querySelector("main").remove()</script></html>')
 fs.writeFileSync(path.join(root,'bad.js'),'const unused=42')
 const app=await require('./launch-test.cjs').launch(root)
 try{
  await app.evaluate(({dialog},root)=>{dialog.showOpenDialog=async()=>({filePaths:[root]});dialog.showMessageBox=async()=>({response:1})},root)
  const page=await app.firstWindow()
  page.setDefaultTimeout(20000)
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  await click('Open project')
  await page.getByLabel('Project permission').selectOption('Workspace edit')
  await click('page.html')
  await click('Quality')
  await page.getByText('no-unused-vars').waitFor()
  await click('Check layout')
  await page.getByText(/390 px · Horizontal overflow/).waitFor()
  await page.getByText(/Images must/).first().waitFor()
  await click('Prepare design fix')
  await click('Generate edit')
  await page.getByText('Apply changes').waitFor({timeout:180000})
  await click('Apply changes')
  await page.getByText('Applied',{exact:false}).waitFor()
  assert.match(fs.readFileSync(file,'utf8'),/Demo/)
  await click('Quality')
  await click('Check layout')
  await page.getByText(/390 px · Fits width · 0 accessibility/).waitFor()
  assert.equal(await page.getByRole('img').count(),2)
  console.log('Desktop, narrow and accessibility checks passed')
 }finally{await app.close()}
})
