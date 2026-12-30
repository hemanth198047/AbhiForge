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
  function finish(error,value,received=false){
   if(done)return
   done=true
   clearTimeout(timer)
   signal.removeEventListener('abort',abort)
   if(received&&child.connected){
    child.send('received',err=>{if(err&&child.exitCode===null)child.kill()})
   }else if(child.exitCode===null&&!child.killed)child.kill()
   if(error)reject(error)
   else resolve(value)
  }
  const abort=()=>finish(signal.reason)
  const failed=()=>finish(Object.assign(Error('Local Team worker stopped unexpectedly'),{retryable:true}))
  const timer=setTimeout(()=>finish(Error('Local Team worker timed out')),190000)
  child.on('error',failed)
  // Process exit can precede the last IPC event on Windows.
  child.once('close',failed)
  child.once('message',reply=>{
   if(reply?.result?.text)return finish(null,reply.result,true)
   finish(Object.assign(Error('Local Team generation failed. Check Ollama and model availability.'),{retryable:reply?.retryable===true}),null,true)
  })
  signal.addEventListener('abort',abort,{once:true})
  child.send({model,prompt,system},err=>{if(err)failed()})
 })
}
if(require.main===module&&process.send){
 const controller=new AbortController()
 process.once('disconnect',()=>{
  controller.abort()
  process.exit(0)
 })
 process.once('message',async({model,prompt,system})=>{
  let reply
  try{
   const result=await require('./inference.cjs').stream(model,prompt,controller.signal,()=>{},system)
   reply={result}
  }catch(error){reply={retryable:error.retryable===true}}
  // A send callback only confirms the OS accepted the message. Keep the
  // worker alive until the parent receives it and acknowledges it.
  if(process.connected){
   const expiry=setTimeout(()=>process.exit(1),15000)
   process.once('message',ack=>{
    if(ack==='received')process.exit(0)
   })
   process.send(reply,error=>{
    if(error){clearTimeout(expiry);process.exit(1)}
   })
  }
 })
}
module.exports={request}
