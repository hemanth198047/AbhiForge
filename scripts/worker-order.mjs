import {fork} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
const file=fileURLToPath(new URL('../team-worker.cjs',import.meta.url))
const counts={replyFirst:0,exitFirst:0,missing:0}
async function probe(){
 await new Promise((resolve,reject)=>{
  const child=fork(file,[],{
   execPath:path.resolve("node_modules/electron/dist/electron.exe"),execArgv:[],windowsHide:true,cwd:path.dirname(process.execPath),stdio:['ignore','ignore','ignore','ipc'],
   env:{SystemRoot:process.env.SystemRoot,ELECTRON_RUN_AS_NODE:'1'}
  })
  let exited=false,received=false
  const timer=setTimeout(()=>{child.kill();reject(Error('Worker timeout'))},15000)
  child.once('error',error=>{clearTimeout(timer);reject(error)})
  child.once('message',()=>{
   received=true
   if(child.connected)child.send('received')
   counts[exited?'exitFirst':'replyFirst']++
  })
  child.once('exit',()=>{exited=true})
  child.once('close',()=>{
   clearTimeout(timer)
   if(!received)counts.missing++
   resolve()
  })
  child.send({model:'unverified',prompt:'fixture',system:'test'})
 })
}
for(let i=0;i<12;i++){
 const batch=[probe(),probe()]
 await new Promise(resolve=>setTimeout(resolve,120))
 // Simulate a busy main thread when IPC and process shutdown events overlap.
 Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,250)
 await Promise.all(batch)
}
console.log(counts)
if(counts.replyFirst!==24||counts.exitFirst||counts.missing)process.exitCode=1
