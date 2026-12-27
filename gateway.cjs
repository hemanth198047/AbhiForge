const {DatabaseSync}=require('node:sqlite')
const path=require('node:path')
const {execFile}=require('node:child_process')
const {promisify}=require('node:util')

// Confirm the local listener before accessing the desktop application's unified key.
async function verifyListener(){
 const shell=path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
 const script=[
  '$ErrorActionPreference="Stop"',
  '$owner=(Get-NetTCPConnection -State Listen -LocalPort 31415 -LocalAddress 127.0.0.1).OwningProcess',
  '$expected=Join-Path $env:LOCALAPPDATA "Programs\\freellmapi-desktop\\FreeLLMAPI.exe"',
  'if (!$owner -or (Get-Process -Id $owner).Path -ne $expected){exit 1}'
 ].join(';')
 await promisify(execFile)(shell,['-NoProfile','-NonInteractive','-Command',script],{windowsHide:true,timeout:12000})
}

function unifiedKey(){
 const db=new DatabaseSync(path.join(process.env.APPDATA,'FreeLLMAPI','freeapi.db'),{readOnly:true})
 try{
  const key=db.prepare('SELECT value FROM settings WHERE key=?').get('unified_api_key')?.value
  if(typeof key!=='string'||!/^freellmapi-[a-f0-9]+$/i.test(key))throw Error('Missing key')
  return key
 }finally{db.close()}
}

async function catalog(){
 try{await verifyListener()}catch{return {status:'Listener unverified'}}
 try{
  const response=await fetch('http://127.0.0.1:31415/v1/models',{
   headers:{Authorization:'Bearer '+unifiedKey()},
   redirect:'error',signal:AbortSignal.timeout(5000)
  })
  if(!response.ok)return {status:'HTTP '+response.status}
  const {data}=await response.json()
  if(!Array.isArray(data))throw Error()
  return {status:'Connected',verifiedAt:Date.now(),entries:data.slice(0,1500).map(m=>({name:String(m.id).slice(0,100),available:m.available===true,context:Number(m.context_length)||0})),total:data.length,available:data.filter(m=>m.available===true).length}
 }catch{return {status:'Connection failed'}}
}
module.exports={catalog}
