const {test}=require('node:test')
const assert=require('node:assert/strict')
const {DatabaseSync}=require('node:sqlite')
const ai=require('./inference.cjs')
const {open,metrics}=require('./opencode-budget.cjs')
const model='qwen2.5-coder:14b'
test('usage metadata accepts complete local token counts only',()=>{
 assert.deepEqual(metrics('data: {"usage":{"prompt_tokens":3,"completion_tokens":4}}\n\ndata: [DONE]\n'),{input:3,output:4})
 assert.deepEqual(metrics('{"usage":{"prompt_tokens":-1,"completion_tokens":5}}'),{})
})
test('local OpenCode handler pins the route and accounts for concurrent requests',async t=>{
 const db=new DatabaseSync(':memory:'),ledger=ai.ledger(db)
 const route=await open('fixture',ledger,new AbortController().signal)
 const fetchLocal=global.fetch
 let calls=0
 t.mock.method(ai,'installed',async()=>[model])
 t.mock.method(global,'fetch',async(url,options)=>{
  calls++
  assert.equal(url,'http://127.0.0.1:11434/v1/chat/completions')
  assert.equal(options.redirect,'error')
  assert.equal(options.headers['x-forge-session'],undefined)
  return Response.json({usage:{prompt_tokens:4,completion_tokens:6}})
 })
 try{
  ledger.configure('fixture',1)
  const send=(name=model,headers=route.options.headers,suffix='/chat/completions')=>fetchLocal(route.options.baseURL+suffix,{method:'POST',headers,body:JSON.stringify({model:name,messages:[]})}).then(r=>r.status)
  assert.equal(await send(model,{}),403)
  assert.equal(await send('unverified'),400)
  assert.equal(await send(model,undefined,'/models'),403)
  assert.equal(calls,0)
  const results=await Promise.all([send(),send()])
  assert.deepEqual(results.sort(),[200,403])
  assert.equal(ledger.budget('fixture').attempts,1)
  assert.equal(ledger.budget('fixture').tokens,10)
  assert.equal(ledger.budget('other').attempts,0)
  assert.equal(calls,1)
  assert.ok(route.limited())
 }finally{await route.close();db.close()}
})
test('live OpenCode charges local requests and refuses over-budget generation',{skip:process.env.ABHIFORGE_ENGINE!=='1'},async()=>{
 const db=new DatabaseSync(':memory:'),ledger=ai.ledger(db)
 const {review}=require('./engine.cjs')
 try{
  const source='module.exports = (a,b) => a - b'
  const run=()=>review(source,new AbortController().signal,'Replace subtraction with addition', 'demo',ledger)
  assert.match(await run(),/\+/)
  const {attempts}=ledger.budget('demo')
  assert.ok(attempts>=1)
  ledger.configure('demo',attempts)
  await assert.rejects(run(),/limit reached/)
  assert.equal(ledger.budget('demo').attempts,attempts)
 }finally{db.close()}
})
test('desktop review shares its project cap across restart',{skip:process.env.ABHIFORGE_ENGINE!=='1'},async()=>{
 const fs=require('node:fs'),path=require('node:path')
 const root=fs.mkdtempSync(path.resolve('.evidence-'))
 const file=path.join(root,'value.js')
 const source='export const add=(a,b)=>a-b'
 fs.writeFileSync(file,source)
 let attempts=0
 for(const restart of [false,true]){
  const app=await require('./launch-test.cjs').launch(root)
  try{
   await app.evaluate(({dialog},root)=>{dialog.showOpenDialog=async()=>({filePaths:[root]})},root)
   const page=await app.firstWindow()
   page.setDefaultTimeout(120000)
   const click=name=>page.getByRole('button',{name,exact:true}).click()
   if(!restart){
    await click('Open project')
    await click('value.js')
    await click('Review with OpenCode')
    await page.getByRole('status').filter({hasText:'Review complete'}).waitFor()
    await click('Models')
    const text=await page.getByText(/attempts .* reported tokens/).innerText()
    attempts=Number.parseInt(text)
    assert.ok(attempts>=1)
    await page.getByLabel('Daily attempt limit').fill(String(attempts))
    await click('Set limit')
   }else{
    await click('Review with OpenCode')
    await page.getByRole('status').filter({hasText:'limit reached'}).waitFor()
    await click('Models')
    assert.equal(Number.parseInt(await page.getByText(/attempts .* reported tokens/).innerText()),attempts)
   }
   await page.getByText(/0 attempts left/).waitFor()
   assert.equal(fs.readFileSync(file,'utf8'),source)
  }finally{await app.close()}
 }
})
