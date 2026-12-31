const path=require('node:path')
const fs=require('node:fs')
const {execFileSync}=require('node:child_process')
function findDocker(){
 const candidates=[
  process.env.ProgramFiles&&path.join(process.env.ProgramFiles,'Docker','Docker','resources','bin','docker.exe'),
  process.env.LOCALAPPDATA&&path.join(process.env.LOCALAPPDATA,'Programs','DockerDesktop','resources','bin','docker.exe'),
  process.env.LOCALAPPDATA&&path.join(process.env.LOCALAPPDATA,'Programs','Docker','Docker','resources','bin','docker.exe'),
  ...(process.env.PATH||'').split(path.delimiter).filter(Boolean).map(d=>path.join(d,process.platform==='win32'?'docker.exe':'docker'))
 ]
 for(const c of candidates){
  try{if(c&&fs.lstatSync(c).isFile()&&!fs.lstatSync(c).isSymbolicLink())return c}catch{}
 }
 return process.env.ProgramFiles?path.join(process.env.ProgramFiles,'Docker','Docker','resources','bin','docker.exe'):'docker'
}
const docker=findDocker()
const host=['--host','npipe:////./pipe/dockerDesktopLinuxEngine']
const file=path.join(process.env.LOCALAPPDATA,'AbhiForge','docker-images.json')
function pin(name){
 const id=JSON.parse(fs.readFileSync(file,'utf8'))[name]
 if(!/^sha256:[a-f0-9]{64}$/.test(id))throw Error('Missing pinned Docker image')
 return id
}
module.exports={pin,docker,host,findDocker}
if(require.main===module){
 const pins={}
 for(const name of ['tools','maven']){
  const tag='abhiforge-'+name+':1'
  const dir=path.join(__dirname,'scripts','docker')
  execFileSync(docker,[...host,'build','-t',tag,'-f',path.join(dir,name+'.Dockerfile'),dir],{stdio:'inherit'})
  pins[name]=execFileSync(docker,[...host,'image','inspect','--format','{{.Id}}',tag],{encoding:'utf8'}).trim()
 }
 fs.mkdirSync(path.dirname(file),{recursive:true})
 fs.writeFileSync(file,JSON.stringify(pins))
}
const {spawn,execFile}=require('node:child_process')
const {randomUUID}=require('node:crypto')
function launch(args,mounts,signal){
 signal.throwIfAborted()
 const name='forge-'+randomUUID()
 const options={windowsHide:true,cwd:process.env.SystemRoot,env:{SystemRoot:process.env.SystemRoot,USERPROFILE:process.env.USERPROFILE}}
 const child=spawn(docker,[...host,'run','--name',name,'--rm','--pull=never','-i','--network=none','--read-only',
  '--cap-drop=ALL','--security-opt=no-new-privileges','--pids-limit=128','--cpus=2','--memory=1g',
  '--user=10001:10001','--tmpfs=/work:rw,noexec,nosuid,nodev,size=128m,mode=1777',
  '--tmpfs=/tmp:rw,noexec,nosuid,nodev,size=64m,mode=1777','--workdir=/work','--env=HOME=/work',
  ...mounts,'--entrypoint=/bin/busybox',pin('tools'),'timeout','-s','KILL','135',...args],{...options,signal,timeout:145000})
 child.stdin.on('error',()=>{})
 child.stderr.resume()
 child.once('close',code=>{
  if(code!==0)execFile(docker,[...host,'rm','-f',name],{...options,timeout:5000},()=>{})
 })
 return child
}
module.exports.launch=launch

// Runs inside the networkless container. Only chat payloads cross stdio.
function bridge(){
 const http=require('node:http'),lines=require('node:readline').createInterface({input:process.stdin})
 let pending,started=false
 const send=data=>process.stdout.write(JSON.stringify(data)+'\n')
 const server=http.createServer(async(req,res)=>{
  if(pending||req.method!=='POST'||req.url!=='/v1/chat/completions')return res.writeHead(403).end()
  const parts=[]
  for await(const chunk of req){
   parts.push(chunk)
   if(req.socket.bytesRead>1048576)return res.writeHead(413).end()
  }
  pending=res
  send({body:Buffer.concat(parts).toString()})
 })
 lines.on('line',line=>{
  const data=JSON.parse(line)
  if(started){
   pending.writeHead(data.status,{'content-type':data.type}).end(Buffer.from(data.data,'base64'))
   pending=null
   return
  }
  started=true
  server.listen(0,'127.0.0.1',()=>{
   const config=JSON.parse(data.env.OPENCODE_CONFIG_CONTENT)
   config.provider.ollama.options={baseURL:'http://127.0.0.1:'+server.address().port+'/v1'}
   const child=require('node:child_process').spawn('/usr/local/bin/opencode',data.args,{
    env:{...data.env,PATH:process.env.PATH,OPENCODE_CONFIG_CONTENT:JSON.stringify(config)}})
   child.stderr.resume()
   child.stdin.end(data.prompt)
   require('node:readline').createInterface({input:child.stdout}).on('line',event=>send({event}))
   child.on('close',code=>process.exit(code??1))
  })
 })
}
async function agent(args,env,prompt,options,signal,consume){
 const child=launch(['node','-e','('+bridge.toString()+')()'],[],signal)
 const done=require('node:events').once(child,'close')
 child.stdin.write(JSON.stringify({args,env,prompt})+'\n')
 let failed=false
 require('node:readline').createInterface({input:child.stdout}).on('line',async line=>{
  try{
   const message=JSON.parse(line)
   if(typeof message.event==='string')return consume(message.event)
   if(typeof message.body!=='string'||Buffer.byteLength(message.body)>524288)throw Error()
   const response=await fetch(options.baseURL+'/chat/completions',{method:'POST',headers:options.headers,body:message.body,redirect:'error',signal})
   child.stdin.write(JSON.stringify({status:response.status,type:response.headers.get('content-type')||'application/json',data:Buffer.from(await response.arrayBuffer()).toString('base64')})+'\n')
  }catch{failed=true;child.kill()}
 })
 const [code]=await done
 return failed?1:code
}
module.exports.agent=agent
