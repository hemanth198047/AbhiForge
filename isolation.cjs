const path=require('node:path')
const {execFile}=require('node:child_process')
const {randomUUID}=require('node:crypto')
const {risky}=require('./memory.cjs')
const images={
 java:'eclipse-temurin@sha256:cd87715a8d45cfaa42419207c64680234f62785c49055cccd20437b5c9018380',
 node:'node@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f',
 python:'python@sha256:2dafa4c95926379dcc636436837cce19e084c7c42cf65f141e011529febca06e'
}
images.typescript=images.node
images.javac=images.java
images.shell=images.node
const runtimes=new Map([
 ['sh Test.sh','shell'],
 ['mvn -o -N compile','maven'],
 ['mvn -o -N test','maven'],
 ['mvn -o -N validate','maven'],
 ['gradle --offline check','gradle'],
 ['node --test','node'],
 ['java -ea Test.java','java'],
 ['javac + java -ea Test','javac'],
 ['python -m unittest discover','python'],
 ['node --test Test.ts','typescript']
])
const bootstrap={
 shell:['/bin/sh','-eu'],
 java:['/bin/sh','-ec','cat > Test.java && exec java -Xmx192m -ea Test.java'],
 // Read paths and base64 data as separate lines. Never evaluate project text.
 javac:['/bin/sh','-ec',[
  'set --',
  'while IFS= read -r file; do',
  ' IFS= read -r data || exit 2',
  ' mkdir -p "$(dirname "./$file")"',
  ' printf "%s" "$data" | base64 -d > "./$file"',
  ' set -- "$@" "./$file"',
  'done',
  'javac -J-Xmx192m -proc:none -encoding UTF-8 -d /work/classes "$@"',
  'exec java -Xmx192m -ea -cp /work/classes Test'
 ].join('\n')],
 node:nodeBootstrap(['--test']),
 typescript:nodeBootstrap(['--test','Test.ts']),
 python:['python','-I','-B','-c',[
  'import sys,json,pathlib,os',
  'for name,data in json.load(sys.stdin):',
  ' p=pathlib.Path(name)',
  ' p.parent.mkdir(parents=True,exist_ok=True)',
  ' with p.open("x",encoding="utf8") as f: f.write(data)',
  'os.execv(sys.executable,[sys.executable,"-I","-B","-m","unittest","discover"])'
 ].join('\n')]
}
function nodeBootstrap(args){
 return ['node','-e',[
  "const fs=require('node:fs')",
  "for(const [name,data] of JSON.parse(fs.readFileSync(0,'utf8'))){fs.mkdirSync(require('node:path').dirname(name),{recursive:true});fs.writeFileSync(name,data,{flag:'wx'})}",
  "process.exit(require('node:child_process').spawnSync(process.execPath,"+JSON.stringify(args)+",{stdio:'inherit'}).status??2)"
 ].join(';')]
}
const extensions={node:/\.[cm]?js$/i,python:/\.py$/i,typescript:/\.(ts|[cm]?js)$/,java:/^Test\.java$/,javac:/\.java$/}
const entries={
 shell:/^Test\.sh$/,
 node:/(^|\/)(test\/.+|test|test-.+|.+[._-]test)\.[cm]?js$/,
 python:/(^|\/)test[^/]*\.py$/,
 java:/^Test\.java$/,javac:/^Test\.java$/,typescript:/^Test\.ts$/
}
extensions.shell=/^Test\.sh$/
function snapshot(rows,read,language){
 if(!Object.hasOwn(images,language))throw Error('Unsupported test runtime')
 const files=[]
 let bytes=0
 for(const {file} of rows){
  if(!extensions[language].test(file))continue
  if(!/^[\w .\/-]+$/.test(file)||file.startsWith('/')||file.split('/').some(p=>!p||p==='.'||p==='..'))throw Error('Invalid test path')
  const text=read(file)
  if(risky(text))throw Error('Potential credential in snapshot')
  bytes+=Buffer.byteLength(text)
  if(bytes>8388608||files.length>=2000)throw Error('Test snapshot exceeds 8 MiB or 2000 files')
  files.push([file,text])
 }
 const pattern=entries[language]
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
  if(language==='shell')child.stdin.end(files[0][1].replace(/\r\n/g,'\n'))
  else if(language==='java')child.stdin.end(files[0][1])
  else if(language==='javac')child.stdin.end(files.map(([file,text])=>file+'\n'+Buffer.from(text).toString('base64')+'\n').join(''))
  else child.stdin.end(JSON.stringify(files))
 })
}
module.exports={runtimes,images,snapshot,isolated}
