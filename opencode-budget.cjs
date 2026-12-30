const http=require('node:http')
const {once}=require('node:events')
const {randomBytes}=require('node:crypto')
const inference=require('./inference.cjs')
const model='qwen2.5-coder:14b'
const upstream='http://127.0.0.1:11434/v1/chat/completions'

function metrics(text){
 const lines=text.startsWith('data:')?text.split('\n').filter(line=>line.startsWith('data:')).map(line=>line.slice(5)): [text]
 for(let i=lines.length-1;i>=0;i--){
  try{
   const usage=JSON.parse(lines[i]).usage
   if(usage&&[usage.prompt_tokens,usage.completion_tokens].every(n=>Number.isSafeInteger(n)&&n>=0))
    return {input:usage.prompt_tokens,output:usage.completion_tokens}
  }catch{}
 }
 return {}
}

// One private loopback listener per invocation. Each provider call, including
// an agent retry, must reserve an attempt against the original project.
async function open(root,ledger,signal){
 signal.throwIfAborted()
 const key=randomBytes(32).toString('hex')
 const stop=new AbortController()
 let limited=false
 const calls=new Set()
 async function relay(req,res){
  const reject=code=>{
   if(!res.headersSent&&!res.destroyed)res.writeHead(code,{'Connection':'close'}).end()
   else res.destroy()
  }
  if(req.headers['x-forge-session']!==key||req.method!=='POST'||req.url!=='/v1/chat/completions')return reject(403)
  const cancel=new AbortController()
  res.once('close',()=>{if(!res.writableEnded)cancel.abort()})
  const active=AbortSignal.any([signal,stop.signal,cancel.signal,AbortSignal.timeout(120000)])
  try{
   let bytes=0
   const body=[]
   for await(const chunk of req){
    bytes+=chunk.length
    if(bytes>524288)return reject(413)
    body.push(chunk)
   }
   const payload=JSON.parse(Buffer.concat(body).toString('utf8'))
   if(payload?.model!==model||!Array.isArray(payload.messages))return reject(400)
   if(!(await inference.installed()).includes(model))return reject(403)
   const result=await ledger.run(root,[model],active,async()=>{
    const response=await fetch(upstream,{method:'POST',headers:{'content-type':'application/json'},
     body:JSON.stringify(payload),signal:active,redirect:'error'})
    if(!response.ok){await response.body?.cancel();throw Error('Local inference failed')}
    const chunks=[]
    let size=0
    for await(const chunk of response.body){
     size+=chunk.length
     if(size>8388608)throw Error('Response too large')
     chunks.push(chunk)
    }
    active.throwIfAborted()
    const data=Buffer.concat(chunks)
    if(!data.length)throw Error('Empty response')
    return {data,...metrics(data.toString('utf8'))}
   })
   res.writeHead(200,{'content-type':payload.stream?'text/event-stream':'application/json','cache-control':'no-store'}).end(result.data)
  }catch(error){
   if(error.code==='ATTEMPT_LIMIT')limited=true
   reject(limited?403:502)
  }
 }
 const server=http.createServer({requestTimeout:15000,headersTimeout:10000},(req,res)=>{
  const job=relay(req,res).catch(()=>res.destroy())
  calls.add(job)
  job.finally(()=>calls.delete(job))
 })
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 return {
  options:{baseURL:'http://127.0.0.1:'+server.address().port+'/v1',headers:{'x-forge-session':key}},
  limited:()=>limited,
  async close(){
   stop.abort()
   server.close()
   server.closeAllConnections()
   await Promise.allSettled([...calls])
  }
 }
}
module.exports={open,metrics}
