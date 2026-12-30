const path=require('node:path')
const {execFile}=require('node:child_process')
const levels=['Read only','Workspace edit','Approved commands','Restricted autonomous']
const actions=['diagnostics','backup','recover','benchmark','team','projectTypes','quality','preview','journey','interactive','related','skill','mcp','plan','repair','index','notes','resources','isolation','budget','route','load','unload','git','stage','commit','open','read','folder','select','generate','discard','review','apply','restore','test','permission','manual','propose','terminal','connect','disconnect','refresh']
const commands=new Map([
 ['node --version',[process.execPath,['--version']]],
 ['node --test',[process.execPath,['--test']]],
 ...['status','diff'].map(name=>['git '+(name==='status'?'status':'diff --stat'),[
  path.join(process.env.ProgramFiles,'Git','cmd','git.exe'),
  ['--no-pager','--no-optional-locks','-c','core.fsmonitor=false',name,
   ...(name==='status'?['--short','--branch','--ignore-submodules=all']:['--stat','--no-ext-diff','--no-textconv','--ignore-submodules=all'])]
 ]])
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
function allowed(permission,action){
 const level=levels.indexOf(permission)
 if(!actions.includes(action))return false
 if(['apply','restore','manual'].includes(action))return level>=1
 if(['journey','interactive','isolation','load','unload','git','stage','commit','terminal','test'].includes(action))return level>=2
 if(action==='propose'||action==='team'||action==='repair')return level===3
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
