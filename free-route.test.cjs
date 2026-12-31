const {test}=require('node:test')
const assert=require('node:assert/strict')
const {DatabaseSync}=require('node:sqlite')
const {id,model,verifyPrice,quota,validatePrompt}=require('./free-route.cjs')
function fixture(){
 const db=new DatabaseSync(':memory:'),remote=new DatabaseSync(':memory:')
 remote.exec(`
 CREATE TABLE api_keys(platform,status,enabled,base_url,proxy_encrypted,monthly_request_cap,monthly_token_cap,model_scope_json);
 INSERT INTO api_keys VALUES('openrouter','healthy',1,NULL,NULL,0,0,NULL);
 CREATE TABLE models(platform,model_id,enabled,source,endpoint_scope,rpm_limit,rpd_limit,tpm_limit,tpd_limit);
 CREATE TABLE model_overrides(platform,model_id);
 CREATE TABLE provider_quota_state(platform,metric,remaining_value,reset_at);
 CREATE TABLE rate_limit_cooldowns(platform,expires_at_ms);
 CREATE TABLE requests(platform,requested_model,created_at);`)
 remote.prepare("INSERT INTO models VALUES('openrouter',?,1,'catalog','',NULL,NULL,NULL,NULL)").run(id)
 return {db,remote,check:(now,reserve=true)=>quota(db,remote,now,reserve)}
}
test('exact pricing only, no paid variants or extra fees',()=>{
 const pricing={prompt:'0',completion:'0'}
 verifyPrice([{id,pricing}])
 for(const data of [[],[{id:id.slice(0,-5),pricing}],[{id,pricing},{id,pricing}],...[{},null,{...pricing,prompt:'0.001'},{...pricing,completion:'1'},{...pricing,request:'1'}].map(pricing=>[{id,pricing}])])assert.throws(()=>verifyPrice(data))
 for(const p of [undefined,' ',{model:'auto'},'x'.repeat(2001),'sk-'+'x'.repeat(20)])assert.throws(()=>validatePrompt(p))
})
test('rolling provider limits include failures and survive repeated checks',()=>{
 const {check}=fixture(),t=Date.now()
 for(let i=0;i<50;i++){
  if(i===20)assert.throws(()=>check(t+20),/exhausted/)
  check(t+i+Math.floor(i/20)*60000)
 }
 assert.throws(()=>check(t+180000),/exhausted/)
 assert.equal(check(t+86400000,false).daily.remaining,1)
})
test('shared gateway history counts once, other clients consume quota',()=>{
 const {remote,check}=fixture(),t=Date.now()
 check(t)
 for(const name of [model,'auto'])remote.prepare("INSERT INTO requests VALUES('openrouter',?,datetime(?,'unixepoch'))").run(name,Math.floor(t/1000))
 assert.equal(check(t+1,false).minute.remaining,18)
})
test('reject overrides, custom endpoints, disabled models, limits and cooldowns',()=>{
 for(const sql of ["UPDATE models SET enabled=0","UPDATE api_keys SET base_url='custom'","UPDATE api_keys SET monthly_token_cap=5","INSERT INTO rate_limit_cooldowns VALUES('openrouter',9999999999999)","INSERT INTO provider_quota_state VALUES('openrouter','requests',0,NULL)","INSERT INTO model_overrides SELECT platform,model_id FROM models"]){
  const {remote,check}=fixture()
  remote.exec(sql)
  assert.throws(()=>check(Date.now()))
 }
})
test('desktop checks live route and cancels a synthetic prompt before dispatch',{skip:process.env.ABHIFORGE_FREE_CHECK!=='1'},async()=>{
 const dir=require('node:fs').mkdtempSync(require('node:path').resolve('.evidence-'))
 const app=await require('./launch-test.cjs').launch(dir)
 try{
  const page=await app.firstWindow()
  page.setDefaultTimeout(20000)
  await app.evaluate(({dialog},dir)=>{
   dialog.showOpenDialog=async()=>({filePaths:[dir]})
   dialog.showMessageBox=async(_window,{message})=>({response:message.startsWith('Connect')?1:0})
  },dir)
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  await click('Connect FreeLLMAPI')
  await page.getByRole('button',{name:'Disconnect',exact:true}).waitFor()
  await click('Open project')
  await click('Models')
  await click('Check free route')
  await page.getByText(/requests left per minute/).waitFor()
  await page.getByLabel(/Cloud question/).fill('Synthetic cancellation')
  await click('Review and send')
  await page.getByText(/requests left per minute/).waitFor({state:'hidden'})
  const db=new DatabaseSync(require('node:path').join(dir,'profile','sessions.sqlite'),{readOnly:true})
  try{
   assert.equal(db.prepare('SELECT count(*) n FROM openrouter_attempts').get().n,0)
   assert.equal(db.prepare("SELECT outcome FROM audit WHERE action='freeAsk'").get().outcome,'Declined')
  }finally{db.close()}
 }finally{await app.close()}
})
