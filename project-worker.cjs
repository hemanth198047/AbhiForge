const {fork}=require('node:child_process')
const path=require('node:path')
const fs=require('node:fs')

function run(root,signal){
 signal.throwIfAborted()
 return new Promise((resolve,reject)=>{
  const child=fork(__filename,[],{
   cwd:path.dirname(process.execPath),execArgv:['--max-old-space-size=1024'],windowsHide:true,
   stdio:['ignore','ignore','ignore','ipc'],
   env:{SystemRoot:process.env.SystemRoot,ELECTRON_RUN_AS_NODE:'1'}
  })
  let done=false
  function finish(error,result){
   if(done)return
   done=true
   clearTimeout(timer)
   signal.removeEventListener('abort',cancel)
   if(child.exitCode===null&&!child.killed)child.kill()
   if(error)reject(error)
   else resolve(result)
  }
  const cancel=()=>finish(Error('Project check cancelled'))
  const failed=()=>finish(Error('Project check stopped. Check folder access, configuration and snapshot limits.'))
  const timer=setTimeout(()=>finish(Error('Project check exceeded two minutes')),120000)
  child.on('error',failed)
  child.once('close',failed)
  signal.addEventListener('abort',cancel,{once:true})
  child.once('message',result=>result?.diagnostics?finish(null,result):failed())
  child.send(root,error=>{if(error)failed()})
 })
}
if(require.main===module&&process.send){
 process.once('disconnect',()=>process.exit(0))
 process.once('message',root=>{
  let result=null
  try{
   if(fs.realpathSync.native(root)===root)result=require('./project-check.cjs').checkProject(root)
  }catch{}
  setTimeout(()=>process.exit(1),15000)
  if(process.connected)process.send(result,error=>{if(error)process.exit(1)})
 })
}
module.exports={run}
