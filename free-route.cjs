const {createHash}=require('node:crypto')
const fs=process.versions.electron?require('original-fs'):require('node:fs')
const path=require('node:path')
const {risky}=require('./memory.cjs')

// Reviewed FreeLLMAPI 0.16.92 server resolves platform:model_id via
// resolveRequestedIdToTieredMembers (exact memberId match) to a single member
// chain. A bare model, alias or auto route can reach other providers.
const archive='ffa7e39e867fd5cba04a613418e844106bdb9e70389acca19f16e2777e474efd'
const id='liquid/lfm-3-1.7b:free'
const model='openrouter:'+id
const day=86400000
function validatePrompt(prompt){
 if(typeof prompt!=='string'||!prompt.trim()||prompt.length>2000||risky(prompt)||/[\x00-\x09\x0b-\x1f\u202a-\u202e\u2066-\u2069]/.test(prompt))throw Error('Use a short plain text question without secrets.')
}
function verifyPrice(data){
 const rows=data?.filter(m=>m.id===id)
 const price=rows?.[0]?.pricing
 if(rows?.length!==1||price?.prompt!=='0'||price.completion!=='0'||Object.values(price).some(v=>v!=='0'))
  throw Error('Free pricing unavailable or changed')
}
async function verifyBuild(){
 const hash=createHash('sha256')
 for await(const chunk of fs.createReadStream(path.join(process.env.LOCALAPPDATA,'Programs','freellmapi-desktop','resources','app.asar')))hash.update(chunk)
 if(hash.digest('hex')!==archive)throw Error('Gateway build needs routing review')
}
function inspect(db,now){
 const keys=db.prepare("SELECT status,base_url,proxy_encrypted,monthly_request_cap,monthly_token_cap,model_scope_json FROM api_keys WHERE platform='openrouter' AND enabled=1").all()
 const k=keys[0]
 if(keys.length!==1||k.status!=='healthy'||k.base_url!==null||k.proxy_encrypted!==null||k.model_scope_json!==null||k.monthly_request_cap!==0||k.monthly_token_cap!==0)throw Error('Unsupported provider configuration')
 const rows=db.prepare("SELECT enabled,source,endpoint_scope,rpm_limit,rpd_limit,tpm_limit,tpd_limit FROM models WHERE platform='openrouter' AND model_id=?").all(id)
 const m=rows[0]
 if(rows.length!==1||m.enabled!==1||m.source!=='catalog'||m.endpoint_scope!==''||m.tpm_limit!==null||m.tpd_limit!==null||
 db.prepare("SELECT 1 FROM model_overrides WHERE platform='openrouter' AND model_id=?").get(id)||
 db.prepare('SELECT 1 FROM models WHERE model_id=?').get(model))throw Error('Exact route unavailable')
 if(db.prepare("SELECT 1 FROM rate_limit_cooldowns WHERE platform='openrouter' AND expires_at_ms>?").get(now))throw Error('Provider cooldown active')
 // Credits and probe estimates never establish free eligibility.
 const limits=[Math.min(20,m.rpm_limit??20),Math.min(50,m.rpd_limit??50)]
 for(const row of db.prepare("SELECT metric,remaining_value,reset_at FROM provider_quota_state WHERE platform='openrouter' AND metric IN ('requests','tokens') AND remaining_value IS NOT NULL").all()){
  if(row.reset_at&&Date.parse(row.reset_at)<=now)continue
  if(row.metric==='tokens'||row.remaining_value<1)throw Error('Provider allowance unavailable')
 }
 return limits
}
function quota(db,remote,now,reserve){
 const limits=inspect(remote,now)
 db.exec('CREATE TABLE IF NOT EXISTS openrouter_attempts(at INTEGER PRIMARY KEY,blockedUntil INTEGER)')
 db.exec('BEGIN IMMEDIATE')
 try{
  if(db.prepare('SELECT 1 FROM openrouter_attempts WHERE blockedUntil>? OR at>?').get(now,now))throw Error('Quota cooldown or clock change')
  const windows=[60000,day].map((ms,i)=>{
   const local=db.prepare('SELECT at FROM openrouter_attempts WHERE at>? ORDER BY at').all(now-ms).map(r=>r.at)
   const history=remote.prepare("SELECT requested_model,unixepoch(created_at)*1000+999 AS at FROM requests WHERE platform='openrouter' AND unixepoch(created_at)*1000+999>? ORDER BY at").all(now-ms)
   // Match each recorded gateway request to at most one local reservation.
   const events=history.map(r=>{
    const match=r.requested_model===model?local.findIndex(t=>t<=r.at&&r.at-t<91000):-1
    if(match>=0)local.splice(match,1)
    return r.at
   }).concat(local).sort((a,b)=>a-b)
   const limit=limits[i]
   if(!Number.isSafeInteger(limit)||limit<1)throw Error('Invalid provider limit')
   return {limit,remaining:Math.max(0,limit-events.length),reset:events.length?events[Math.max(0,events.length-limit)]+ms:null}
  })
  if(reserve){
   if(windows.some(w=>!w.remaining))throw Error('Quota exhausted')
   db.prepare('INSERT INTO openrouter_attempts(at) VALUES(?)').run(now)
  }
  db.exec('COMMIT')
  return {model,minute:windows[0],daily:windows[1]}
 }catch(e){db.exec('ROLLBACK');throw e}
}
module.exports={model,id,verifyBuild,verifyPrice,validatePrompt,quota}
