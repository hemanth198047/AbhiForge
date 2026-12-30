const fs=require('node:fs')
const path=require('node:path')
const {execFile}=require('node:child_process')
const {randomUUID}=require('node:crypto')
const {isUtf8}=require('node:buffer')
const ignore=require('ignore')
const {risky}=require('./memory.cjs')
const image='gradle@sha256:21bd311ed01360c189b8870c6b6e988199ff10f72d445d02fb39d3cff9da91d7'
const mavenImage='maven@sha256:99e61abcff91a9b1333463bd8451fb18495d6eba9250ac66a338b518f8278320'
const build=/^(build|settings)\.gradle(\.kts)?$/
const unpack=[
 'umask 077',
 'while IFS= read -r file; do',
 ' IFS= read -r data || exit 2',
 ' mkdir -p "$(dirname "./$file")"',
 ' printf "%s" "$data" | base64 -d > "./$file"',
 'done',
].join('\n')
const validate=unpack+'\nexec mvn -B -o -N -Duser.home=/work -Dmaven.repo.local=/work/repo validate'
const script=[
 unpack,
 // Gradle can silently treat missing subproject directories as empty projects.
 "cat > snapshot.init.gradle <<'EOF'",
 'gradle.projectsLoaded { build ->',
 ' if (!build.includedBuilds.isEmpty() || build.rootProject.subprojects.any { p ->',
 '   p.parent != build.rootProject || p.projectDir != new File(build.rootProject.projectDir,p.name) || !p.buildFile.isFile()',
 ' }) {',
 '  throw new GradleException("Incomplete project snapshot")',
 ' }',
 '}',
 'EOF',
 'exec gradle --init-script snapshot.init.gradle --offline --no-daemon --no-watch-fs --max-workers=1 --console=plain -Dorg.gradle.native=false -Dorg.gradle.jvmargs=-Xmx384m check'
].join('\n')

async function payload(project,signal,maven=false){
 const root=fs.realpathSync.native(path.resolve(project))
 if(root===path.parse(root).root)throw Error('Invalid project')
 let bytes=0,visited=0
 const rows=[]
 function read(name){
  const stat=fs.lstatSync(name)
  if(!stat.isFile()||stat.nlink!==1||stat.size>1048576||fs.realpathSync.native(name)!==name)throw Error('Unsafe input')
  const data=fs.readFileSync(name)
  bytes+=data.length
  if(bytes>8388608||!isUtf8(data)||data.includes(0)||risky(data.toString('utf8')))throw Error('Invalid or sensitive input')
  return data
 }
 async function walk(dir,parents,moduleRoot=''){
  const base=path.join(root,dir)
  if(fs.realpathSync.native(base)!==base)throw Error('Invalid directory')
  const skip=path.join(base,'.gitignore')
  const rules=fs.existsSync(skip)?[...parents,[dir?dir+'/':'',ignore().add(read(skip).toString('utf8'))]]:parents
  for(const item of fs.readdirSync(base,{withFileTypes:true})){
   if(visited%50===0)await new Promise(resolve=>setImmediate(resolve))
   signal?.throwIfAborted()
   if(++visited>20000)throw Error('Too many entries')
   if(!/^[\w-][\w .-]*$/.test(item.name)||/[. ]$/.test(item.name))continue
   const file=path.posix.join(dir,item.name)
   if(rules.some(([prefix,matcher])=>matcher.ignores(file.slice(prefix.length)+(item.isDirectory()?'/':''))))continue
   const local=file.slice(moduleRoot.length)
   if(maven&&file!=='pom.xml')continue
   if(item.isDirectory()){
    if(!/^src(?:\/(?:main|test)(?:\/java(?:\/.+)?)?)?$/.test(local))continue
    if(!/^(build|out|vendor|node_modules|secrets?|credentials?|private)$/i.test(item.name))await walk(file,rules,moduleRoot)
   }else if(maven||build.test(local)&&(!moduleRoot||local.startsWith('build.'))||/^src\/(main|test)\/java\/.+\.java$/.test(local)){
    if(rows.length>=2000)throw Error('Too many sources')
    rows.push([file,read(path.join(root,file))])
   }
  }
  if(dir||maven)return
  const settings=rows.find(([file])=>file.startsWith('settings.'))?.[1].toString()||''
  const modules=new Set()
  for(const line of settings.split(/\r?\n/)){
   const match=/^\s*include\s*\(?\s*(["']:?\w[\w-]*["'](?:\s*,\s*["']:?\w[\w-]*["'])*)\s*\)?\s*;?\s*$/.exec(line)
   if(match)for(const item of match[1].matchAll(/["']:?(\w[\w-]*)["']/g))modules.add(item[1])
  }
  if(modules.size>32)throw Error('Too many modules')
  for(const name of modules){
   if(/^(src|build|out|vendor|node_modules|secrets?|credentials?|private)$/i.test(name)||rules.some(([,m])=>m.ignores(name+'/')))continue
   const folder=path.join(root,name)
   if(!fs.existsSync(folder)||!fs.lstatSync(folder).isDirectory())continue
   await walk(name,rules,name+'/')
   if(rows.filter(([f])=>f.startsWith(name+'/build.gradle')).length!==1)throw Error('Expected one module build file')
  }
 }
 await walk('',[])
 if(maven){
  if(rows.length!==1)throw Error('Expected root pom.xml')
  return rows
 }
 if(rows.filter(([file])=>/^build\.gradle/.test(file)).length!==1)throw Error('Expected one root Gradle build file')
 if(rows.filter(([file])=>/^settings\.gradle/.test(file)).length>1)throw Error('Ambiguous Gradle settings')
 if(!rows.some(([file])=>file.endsWith('.java')))throw Error('No Java sources')
 return rows
}

async function plan(project){
 const files=await payload(project)
 return {image,files:files.map(([file])=>file),bytes:files.reduce((n,[,data])=>n+data.length,0)}
}
async function run(project,signal,maven=false){
 signal.throwIfAborted()
 const files=await payload(project,signal,maven)
 signal.throwIfAborted()
 const docker=path.join(process.env.ProgramFiles,'Docker','Docker','resources','bin','docker.exe')
 const host=['--host','npipe:////./pipe/dockerDesktopLinuxEngine']
 const name='abhiforge-gradle-'+randomUUID()
 const args=[...host,'run','--name',name,'--rm','--pull=never','-i','--network=none','--read-only',
  '--cap-drop=ALL','--security-opt=no-new-privileges','--pids-limit=128','--cpus=2','--memory=1024m',
  '--user=10001:10001','--tmpfs=/work:rw,noexec,nosuid,nodev,size=192m,mode=1777',
  '--tmpfs=/tmp:rw,noexec,nosuid,nodev,size=64m,mode=1777','--workdir=/work',
  '--env=HOME=/work','--env=GRADLE_USER_HOME=/work/.gradle-home',
  '--entrypoint=/usr/bin/timeout',maven?mavenImage:image,'-s','KILL','90','/bin/sh','-ec',maven?validate:script]
 const options={windowsHide:true,cwd:process.env.SystemRoot,env:{SystemRoot:process.env.SystemRoot,USERPROFILE:process.env.USERPROFILE},timeout:105000,maxBuffer:262144}
 return new Promise((resolve,reject)=>{
  const child=execFile(docker,args,{...options,signal},(err,out,stderr)=>{
   if(err&&(!Number.isInteger(err.code)||err.killed||err.code>=125)){
    execFile(docker,[...host,'rm','-f',name],{...options,timeout:5000},()=>{})
    reject(Error(signal.aborted?'Cancelled':'Check Docker Desktop, image and execution limits'))
    return
   }
   // Do not relay build logs, which may contain source or credentials.
   const stage=/Execution failed for task/.test(out+stderr)?'task':err?'configuration or compilation':'complete'
   resolve({success:!err,exit:err?.code||0,stage,files:files.length})
  })
  child.stdin.on('error',()=>{})
  child.stdin.end(files.map(([file,data])=>file+'\n'+data.toString('base64')+'\n').join(''))
 })
}
module.exports={plan,run,image,mavenImage}
