const path=require('node:path')
const {execFile}=require('node:child_process')
const {randomUUID}=require('node:crypto')
const {risky}=require('./memory.cjs')
const images={
 node:'node@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f',
 python:'python@sha256:2dafa4c95926379dcc636436837cce19e084c7c42cf65f141e011529febca06e'
}
const bootstrap={
 node:['node','-e',[
  "const fs=require('node:fs')",
  "for(const [name,data] of JSON.parse(fs.readFileSync(0,'utf8'))){fs.mkdirSync(require('node:path').dirname(name),{recursive:true});fs.writeFileSync(name,data,{flag:'wx'})}",
  "process.exit(require('node:child_process').spawnSync(process.execPath,['--test'],{stdio:'inherit'}).status??2)"
 ].join(';')],
 python:['python','-I','-B','-c',[
  'import sys,json,pathlib,os',
  'for name,data in json.load(sys.stdin):',
  ' p=pathlib.Path(name)',
  ' p.parent.mkdir(parents=True,exist_ok=True)',
  ' with p.open("x",encoding="utf8") as f: f.write(data)',
  'os.execv(sys.executable,[sys.executable,"-I","-B","-m","unittest","discover"])'
 ].join('\n')]
}
function snapshot(rows,read,language){
 if(!Object.hasOwn(images,language))throw Error('Unsupported test runtime')
 const files=[]
 let bytes=0
 for(const {file} of rows){
  if(!(language==='node'?/\.[cm]?js$/i:/\.py$/i).test(file))continue
  if(!/^[\w .\/-]+$/.test(file)||file.startsWith('/')||file.split('/').some(p=>!p||p==='.'||p==='..'))throw Error('Invalid test path')
  const text=read(file)
  if(risky(text))throw Error('Potential credential in snapshot')
  bytes+=Buffer.byteLength(text)
  if(bytes>8388608||files.length>=2000)throw Error('Test snapshot exceeds 8 MiB or 2000 files')
  files.push([file,text])
 }
 const pattern=language==='node'?/(^|\/)(test\/.+|test|test-.+|.+[._-]test)\.[cm]?js$/:/(^|\/)test[^/]*\.py$/
 if(!files.some(([file])=>pattern.test(file)))throw Error('No discoverable tests in the indexed snapshot')
 return files
}
async function isolated(language,files,signal){
 signal.throwIfAborted()
 if(!Object.hasOwn(images,language))throw Error('Unsupported test runtime')
 const docker=path.join(process.env.ProgramFiles,'Docker','Docker','resources','bin','docker.exe')
 const host=['--host','npipe:////./pipe/dockerDesktopLinuxEngine']
 const options={windowsHide:true,cwd:process.env.SystemRoot,env:{SystemRoot:process.env.SystemRoot,USERPROFILE:process.env.USERPROFILE},timeout:45000,maxBuffer:131072}
 const name='abhiforge-'+randomUUID()
 const args=[...host,'run','--name',name,'--rm','--pull=never','-i','--network=none','--read-only',
  '--cap-drop=ALL','--security-opt=no-new-privileges','--pids-limit=64','--cpus=1','--memory=512m',
  '--user=10001:10001','--tmpfs=/work:rw,noexec,nosuid,nodev,size=32m,mode=1777',
  '--tmpfs=/tmp:rw,noexec,nosuid,nodev,size=16m,mode=1777','--workdir=/work',
  '--entrypoint=/bin/busybox',images[language],'timeout','-s','KILL','30',...bootstrap[language]]
 return new Promise((resolve,reject)=>{
  const child=execFile(docker,args,{...options,signal},(err,out,stderr)=>{
   if(err&&(!Number.isInteger(err.code)||err.killed||err.code>=125)){
    execFile(docker,[...host,'rm','-f',name],{...options,timeout:5000},()=>{})
    reject(Error(signal.aborted?'Isolated tests cancelled':'Isolated run failed. Check Docker Desktop, pinned images and limits.'))
    return
   }
   const raw=out+stderr
   const text=risky(raw)?'Output withheld for possible credentials':raw.replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g,'').slice(-16000)
   resolve({ok:!err,text,code:String(err?.code||0)})
  })
  child.stdin.on('error',()=>{})
  child.stdin.end(JSON.stringify(files))
 })
}
module.exports={images,snapshot,isolated}
