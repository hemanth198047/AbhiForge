const fs=require('node:fs'),path=require('node:path')
const {createHash}=require('node:crypto')
const ignore=require('ignore')
const {parse}=require('@babel/parser')
const hash=text=>createHash('sha256').update(text).digest('hex')
const risky=text=>/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY|(?:api[_-]?key|password|secret|token)\s*[:=]\s*['"][^'"]{6,}|(?:freellmapi-|ghp_|sk-)[\w-]{16,}/i.test(text)
function outline(file,source){
 const names=new Set()
 if(/\.[cm]?[jt]sx?$/.test(file)){
  try{
   const ast=parse(source,{sourceType:'unambiguous',plugins:['typescript','jsx']})
   for(const item of ast.program.body){
    const n=item.declaration||item
    if(n.id?.name)names.add(n.id.name)
    if(n.source?.value)names.add(n.source.value)
    for(const d of n.declarations||[])if(d.id.name)names.add(d.id.name)
   }
  }catch{}
 }else for(const m of source.matchAll(/\b(?:def|fn|class|func|interface|struct|function|enum)\s+(\w+)/g))names.add(m[1])
 return [...names].join(' ').slice(0,600)
}
function memory(db,read,directory){
 db.exec('CREATE TABLE IF NOT EXISTS inventory(root TEXT,file TEXT,stamp TEXT,outline TEXT,bytes INTEGER,PRIMARY KEY(root,file)); CREATE TABLE IF NOT EXISTS notes(root TEXT PRIMARY KEY,text TEXT)')
 db.exec('CREATE TABLE IF NOT EXISTS responses(key TEXT PRIMARY KEY,value TEXT,created INTEGER)')
 const all=db.prepare('SELECT file,stamp,outline,bytes FROM inventory WHERE root=? ORDER BY file')
 const put=db.prepare('INSERT OR REPLACE INTO inventory VALUES(?,?,?,?,?)')
 const remove=db.prepare('DELETE FROM inventory WHERE root=? AND file=?')
 const note=root=>db.prepare('SELECT text FROM notes WHERE root=?').get(root)?.text||''
 const rows=root=>all.all(root)
 function remember(root,value){
  if(typeof value!=='string'||value.length>2000||risky(value))throw Error('Use short notes without credentials')
  db.prepare('INSERT OR REPLACE INTO notes VALUES(?,?)').run(root,value)
 }
 async function scan(root){
  const start=Date.now(),prior=new Map(rows(root).map(row=>[row.file,row]))
  const queue=[['',[]]],fresh=[]
  let visited=0,changed=0,withheld=0
  while(queue.length&&visited<25000){
   const [rel,parents]=queue.shift()
   let base
   try{base=directory(root,rel)}catch{continue}
   const rules=parents.slice(),file=path.join(base,'.gitignore')
   if(fs.existsSync(file)){
    const info=fs.lstatSync(file)
    if(!info.isFile()||info.size>262144||info.nlink!==1)continue
    rules.push([rel?rel+'/':'',ignore().add(fs.readFileSync(file,'utf8'))])
   }
   const entries=await fs.promises.readdir(base,{withFileTypes:true})
   for(const entry of entries){
    if(++visited>25000)break
    if(visited%50===0)await new Promise(resolve=>setImmediate(resolve))
    const name=entry.name
    if(name.startsWith('.')||/^(profile|out|lib64|venv|bin|obj|cache|tmp|logs|backups|secrets?|credentials?|private|generated)(\.|$)/i.test(name)||entry.isSymbolicLink())continue
    const relative=rel?rel+'/'+name:name
    if(rules.some(([prefix,matcher])=>matcher.ignores(relative.slice(prefix.length)+(entry.isDirectory()?'/':''))))continue
    if(entry.isDirectory()){queue.push([relative,rules]);continue}
    if(!entry.isFile()||/\.min\./.test(name))continue
    let source
    try{source=read(root,relative)}catch{continue}
    if(risky(source)){withheld++;continue}
    const stamp=hash(source)
    if(prior.get(relative)?.stamp!==stamp){
     fresh.push([root,relative,stamp,outline(relative,source),Buffer.byteLength(source)])
     changed++
    }
    prior.delete(relative)
   }
  }
  db.exec('BEGIN')
  try{
   for(const row of fresh)put.run(...row)
   for(const file of prior.keys())remove.run(root,file)
   db.exec('COMMIT')
  }catch(err){db.exec('ROLLBACK');throw err}
  return {changed,withheld,removed:prior.size,limited:visited>=25000,ms:Date.now()-start}
 }
 function context(root,file,prompt){
  const list=rows(root),words=Array.from(new Set(prompt.toLowerCase().match(/[a-z_]\w{3,}/g)||[]))
  const picked=list.filter(r=>r.file!==file).map(row=>{
   const terms=(row.file+' '+row.outline).toLowerCase()
   return {...row,score:words.filter(w=>terms.includes(w)).length}
  }).filter(r=>r.score).sort((a,b)=>b.score-a.score).slice(0,4)
  const selected=picked.filter(row=>{try{return hash(read(root,row.file))===row.stamp}catch{return false}})
  const text=[note(root).slice(0,500),...selected.map(r=>r.file+' '+r.outline)].filter(Boolean).join('\n').slice(0,1200)
  return {text,files:selected.map(r=>r.file),excludedBytes:list.filter(r=>r.file!==file).reduce((n,r)=>n+r.bytes,0)}
 }
 async function cached(root,model,prompt,signal,generate){
  const key=hash(JSON.stringify(['direct-v1',root,model,prompt]))
  const hit=db.prepare('SELECT value FROM responses WHERE key=? AND created>?').get(key,Date.now()-3600000)
  if(hit){signal.throwIfAborted();return {...JSON.parse(hit.value),cached:true}}
  const result=await generate()
  if(!risky(result.text)&&result.text.length<=6000&&result.model===model){
   db.prepare('INSERT OR REPLACE INTO responses VALUES(?,?,?)').run(key,JSON.stringify(result),Date.now())
   db.exec('DELETE FROM responses WHERE key NOT IN (SELECT key FROM responses ORDER BY created DESC LIMIT 50)')
  }
  return result
 }
 return {cached,scan,rows,remember,note,context}
}
module.exports={memory,risky,outline}
