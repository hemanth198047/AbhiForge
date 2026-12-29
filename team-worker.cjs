const {fork}=require('node:child_process')
const path=require('node:path')

// One request per process. Never put project data in arguments or the environment.
function request(model,prompt,signal,system){
 signal.throwIfAborted()
 return new Promise((resolve,reject)=>{
  const child=fork(__filename,[],{
   cwd:path.dirname(process.execPath),execArgv:[],windowsHide:true,
   stdio:['ignore','ignore','ignore','ipc'],
   env:{SystemRoot:process.env.SystemRoot,ELECTRON_RUN_AS_NODE:'1'}
  })
  let done=false
  function finish(error,value){
   if(done)return
   done=true
   clearTimeout(timer)
   signal.removeEventListener('abort',abort)
   if(child.exitCode===null&&!child.killed)child.kill()
   if(error)reject(error)
   else resolve(value)
  }
  const abort=()=>finish(signal.reason)
  const failed=()=>finish(Error('Local Team worker stopped unexpectedly'))
  const timer=setTimeout(()=>finish(Error('Local Team worker timed out')),190000)
  child.on('error',failed)
  child.once('exit',failed)
  child.once('message',reply=>{
   if(reply?.result?.text)return finish(null,reply.result)
   finish(Object.assign(Error('Local Team generation failed. Check Ollama and model availability.'),{retryable:reply?.retryable===true}))
  })
  signal.addEventListener('abort',abort,{once:true})
  child.send({model,prompt,system},err=>{if(err)failed()})
 })
}
if(require.main===module&&process.send){
 const controller=new AbortController()
 process.once('disconnect',()=>controller.abort())
 process.once('message',async({model,prompt,system})=>{
  let reply
  try{
   const result=await require('./inference.cjs').stream(model,prompt,controller.signal,()=>{},system)
   reply={result}
  }catch(error){reply={retryable:error.retryable===true}}
  if(process.connected)process.send(reply,()=>process.exit(0))
 })
}
module.exports={request}
