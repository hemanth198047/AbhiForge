const path=require('node:path')
const {execFile}=require('node:child_process')
const levels=['Read only','Workspace edit','Approved commands','Restricted autonomous']
const actions=['stageUpdate','installUpdate','createRollback','restoreRollback','simulateRoute','checkUpdates','providerTest','providerReadiness','quotaSet','quotaList','failoverAsk','mcpDiscover','mcpCall','visualLoop','resumeRun','dismissRun','execBenchmark','perfCheck','agentLoop','dagRun','providerSave','providerRemove','providerProbe','providerAsk','pullModel','pinModel','modelLimits','embedSync','embedSearch','astSymbols','findDef','findRefs','encryptDb','visualSave','visualCompare','previewServer','previewStop','visionCritique','shellStart','shellStop','freeCheck','freeAsk','diagnostics','exportDiagnostics','projects','backup','recover','benchmark','extendedBenchmark','team','projectTypes','quality','preview','journey','interactive','related','localRank','repoMap','compact','securityScan','externalScan','dataPolicy','skill','mcp','mcpRegistry','plan','repair','index','notes','memoryMeta','resources','isolation','budget','route','load','unload','git','stage','unstage','branch','stash','stashPop','push','commit','open','openRecent','read','fileCreate','fileDelete','fileRename','folder','select','mode','generate','discard','review','apply','restore','batchRollback','test','permission','manual','propose','terminal','connect','disconnect','refresh']
const {findGit}=require('./git-bin.cjs')
const gitExe=findGit()
const commands=new Map([
 ['node --version',[process.execPath,['--version']]],
 ['node --test',[process.execPath,['--test']]],
 ...(gitExe?['status','diff'].map(name=>['git '+(name==='status'?'status':'diff --stat'),[
  gitExe,
  ['--no-pager','--no-optional-locks','-c','core.fsmonitor=false',name,
   ...(name==='status'?['--short','--branch','--ignore-submodules=all']:['--stat','--no-ext-diff','--no-textconv','--ignore-submodules=all'])]
 ]]):[])
])
const python=process.env.LOCALAPPDATA&&['315','314','313','312','311'].flatMap(v=>[
 path.join(process.env.LOCALAPPDATA,'Python','pythoncore-3.'+v.slice(1)+'-64','python.exe'),
 path.join(process.env.LOCALAPPDATA,'Programs','Python','Python'+v,'python.exe')
]).find(file=>require('node:fs').existsSync(file))
if(python)commands.set('python -m unittest discover',[python,['-I','-B','-m','unittest','discover']])
const javaHome=process.env.JAVA_HOME
if(javaHome&&path.isAbsolute(javaHome)){
 const java=path.join(javaHome,'bin','java.exe')
 if(require('node:fs').existsSync(java))commands.set('java -ea Test.java',[java,['-ea','Test.java']])
}
// Optional host test runners discovered strictly on PATH (fixed argv, no shell).
const pathDirs=(process.env.PATH||'').split(path.delimiter).filter(Boolean)
function onPath(names){
 for(const dir of pathDirs)for(const name of names){
  const full=path.join(dir,name)
  try{if(require('node:fs').lstatSync(full).isFile())return full}catch{}
 }
 return null
}
const npmBin=onPath(['npm.cmd','npm'])
if(npmBin)commands.set('npm test',[npmBin,['test']])
const pytestBin=onPath(['pytest.exe','pytest'])
if(pytestBin)commands.set('pytest',[pytestBin,['-q']])
const goBin=onPath(['go.exe','go'])
if(goBin)commands.set('go test ./...',[goBin,['test','./...']])
const cargoBin=onPath(['cargo.exe','cargo'])
if(cargoBin)commands.set('cargo test',[cargoBin,['test']])
const dotnetBin=onPath(['dotnet.exe','dotnet'])
if(dotnetBin)commands.set('dotnet test',[dotnetBin,['test','--no-restore']])
function allowed(permission,action){
 const level=levels.indexOf(permission)
 if(!actions.includes(action))return false
 if(['apply','restore','batchRollback','manual','fileCreate','fileDelete','fileRename'].includes(action))return level>=1
 if(['journey','interactive','isolation','load','unload','pullModel','pinModel','benchmark','extendedBenchmark','execBenchmark','git','stage','unstage','branch','stash','stashPop','push','commit','externalScan','mcpDiscover','mcpCall','previewServer','shellStart','terminal','test'].includes(action))return level>=2
 if(['propose','team','repair','agentLoop','resumeRun','dagRun','visualLoop'].includes(action))return level===3
 return true
}
function audit(db){
 db.exec('CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY,root TEXT,at INTEGER,action TEXT,outcome TEXT)')
 const append=db.prepare('INSERT INTO audit(root,at,action,outcome) VALUES (?,?,?,?)')
 const recent=db.prepare('SELECT id,at,action,outcome FROM audit WHERE root=? ORDER BY id DESC LIMIT 100')
 return {
  log(root,action,outcome){
   if(!root)return
   append.run(root,Date.now(),actions.includes(action)?action:'unknown',outcome)
   db.prepare('DELETE FROM audit WHERE root=? AND id < (SELECT id FROM audit WHERE root=? ORDER BY id DESC LIMIT 1 OFFSET 999)').run(root,root)
  },
  list:root=>root?recent.all(root):[]
 }
}
function execute(root,command,signal,stream){
 const spec=commands.get(command)
 if(!spec)throw Error('Command is not approved')
 const [file,args]=spec
 return new Promise(resolve=>{
  const proc=execFile(file,args,{cwd:root,windowsHide:true,signal,timeout:30000,maxBuffer:65536,
   env:{SystemRoot:process.env.SystemRoot,ELECTRON_RUN_AS_NODE:'1',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_TERMINAL_PROMPT:'0'}
  },(err,out,stderr)=>resolve({ok:!err,text:(out+stderr).replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g,'').slice(-16000),code:err?String(err.code||'stopped'):'0'}))
  if(stream)for(const channel of [proc.stdout,proc.stderr]){
   channel.setEncoding('utf8')
   channel.on('data',chunk=>stream(chunk.replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g,'')))
  }
  proc.stdin?.end()
 })
}
module.exports={audit,allowed,commands,execute,levels}
