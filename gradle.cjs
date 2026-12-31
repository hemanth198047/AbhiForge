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
 '   p.projectDir != new File(p.parent.projectDir,p.name) || (!p.buildFile.isFile() && p.childProjects.isEmpty())',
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
   if(maven===true&&file!=='pom.xml')continue
   if(item.isDirectory()){
    if(!/^src(?:\/(?:main|test)(?:\/java(?:\/.+)?)?)?$/.test(local))continue
    if(!/^(build|out|vendor|node_modules|secrets?|credentials?|private)$/i.test(item.name))await walk(file,rules,moduleRoot)
   }else if((maven?file==='pom.xml':build.test(local)&&(!moduleRoot||local.startsWith('build.')))||/^src\/(main|test)\/java\/.+\.java$/.test(local)){
    if(rows.length>=2000)throw Error('Too many sources')
    rows.push([file,read(path.join(root,file))])
   }
  }
  if(dir||maven)return
  const settings=rows.find(([file])=>file.startsWith('settings.'))?.[1].toString()||''
  const modules=new Set()
  for(const line of settings.split(/\r?\n/)){
   const match=/^\s*include\s*\(?\s*(.+?)\s*\)?\s*;?\s*$/.exec(line)
   if(!match)continue
   for(const literal of match[1].split(',')){
    const item=/^(['"]):?(\w[\w-]*(?::\w[\w-]*)*)\1$/.exec(literal.trim())
    if(!item)throw Error('Expected literal Gradle module paths')
    const parts=item[2].split(':')
    if(parts.length>12)throw Error('Module nesting too deep')
    for(let i=1;i<=parts.length;i++)modules.add(parts.slice(0,i).join('/'))
   }
  }
  if(modules.size>32)throw Error('Too many modules')
  for(const name of modules){
   const inherited=[...rules]
   let parent=''
   for(const part of name.split('/').slice(0,-1)){
    parent+=part+'/'
    const location=path.join(root,parent.slice(0,-1))
    if(!fs.existsSync(location))break
    if(fs.realpathSync.native(location)!==location)throw Error('Unsafe module')
    const skip=path.join(location,'.gitignore')
    if(fs.existsSync(skip))inherited.push([parent,ignore().add(read(skip).toString())])
   }
   if(name.split('/').some(p=>/^(src|build|out|vendor|node_modules|secrets?|credentials?|private)$/i.test(p))||inherited.some(([prefix,m])=>m.ignores(name.slice(prefix.length)+'/')))continue
   const folder=path.join(root,name)
   if(!fs.existsSync(folder)||!fs.lstatSync(folder).isDirectory())continue
   await walk(name,inherited,name+'/')
   const count=rows.filter(([f])=>f.startsWith(name+'/build.gradle')).length
   if(count!==1&&(count||![...modules].some(m=>m.startsWith(name+'/'))))throw Error('Expected one module build file')
  }
 }
 await walk('',[])
 if(maven){
  if(!rows.some(([f])=>f==='pom.xml'))throw Error('Expected root pom.xml')
  if(maven==='test'&&!rows.some(([f])=>f.startsWith('src/test/java/')))throw Error('Expected Maven tests')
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
 if(![false,true,'compile','test'].includes(maven))throw Error('Invalid Maven goal')
 const offline=typeof maven==='string'
 const command=offline?unpack+'\ncp -R /approved /work/repo\nexec mvn -B -o -N -Duser.home=/work -Dmaven.repo.local=/work/repo -DfailIfNoTests=true '+maven:maven?validate:script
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
  '--entrypoint=/usr/bin/timeout',offline?require('./docker-tools.cjs').pin('maven'):maven?mavenImage:image,'-s','KILL','90','/bin/sh','-ec',command]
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
