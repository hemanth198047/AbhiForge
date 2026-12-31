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
function memory(db,read,directory,signature,cipher){
 db.exec('CREATE TABLE IF NOT EXISTS inventory(root TEXT,file TEXT,stamp TEXT,outline TEXT,bytes INTEGER,PRIMARY KEY(root,file)); CREATE TABLE IF NOT EXISTS notes(root TEXT PRIMARY KEY,text TEXT); CREATE TABLE IF NOT EXISTS project_meta(root TEXT PRIMARY KEY,data TEXT)')
 db.exec('CREATE TABLE IF NOT EXISTS responses(key TEXT PRIMARY KEY,value TEXT,created INTEGER)')
 const all=db.prepare('SELECT file,stamp,outline,bytes FROM inventory WHERE root=? ORDER BY file')
 db.exec('CREATE TEMP TABLE IF NOT EXISTS scanned(file TEXT PRIMARY KEY,stamp TEXT,outline TEXT,bytes INTEGER)')
 db.exec('CREATE TABLE IF NOT EXISTS metadata(root TEXT,file TEXT,signature TEXT,PRIMARY KEY(root,file)); CREATE TEMP TABLE IF NOT EXISTS pendingMetadata(file TEXT PRIMARY KEY,signature TEXT)')
 const prior=db.prepare('SELECT i.stamp,i.outline,i.bytes,m.signature FROM inventory i LEFT JOIN metadata m USING(root,file) WHERE i.root=? AND i.file=?')
 const saveMetadata=db.prepare('INSERT INTO pendingMetadata VALUES(?,?)')
 const put=db.prepare('INSERT INTO scanned VALUES(?,?,?,?)')
 const dec=v=>{try{return cipher?cipher.decrypt(v):v}catch{return ''}}
 const note=root=>dec(db.prepare('SELECT text FROM notes WHERE root=?').get(root)?.text||'')
 const rows=root=>all.all(root)
 const iterate=root=>all.iterate(root)
 function* paths(root){
  for(const {file} of db.prepare('SELECT file FROM inventory WHERE root=? ORDER BY file').iterate(root))yield file
 }
 let lastScan
 function snapshot(root){
  if(lastScan?.root!==root)return null
  return {...lastScan.stats,changed:0,removed:0,ms:0,reused:true}
 }
 const first=db.prepare('SELECT file,outline FROM inventory WHERE root=? ORDER BY file LIMIT ?')
 const matches=db.prepare("SELECT file,outline FROM inventory WHERE root=? AND instr(lower(file||' '||outline),?) ORDER BY file LIMIT 100")
 function search(root,query){
  if(typeof query!=='string'||query.length>300)throw Error('Search up to 300 characters')
  return query?matches.all(root,query.toLowerCase()):first.all(root,100)
 }
 function skillRows(root){
  return db.prepare("SELECT file FROM inventory WHERE root=? AND (file='SKILL.md' OR file GLOB '*/SKILL.md') ORDER BY file LIMIT 50").all(root)
 }
 const metaKeys=['objectives','stack','architecture','standards','apiContracts','knownDefects','techDebt','deploymentStatus']
 function getMeta(root){
  if(!root)return {}
  const row=db.prepare('SELECT data FROM project_meta WHERE root=?').get(root)
  if(!row?.data)return {}
  try{
   const parsed=JSON.parse(dec(row.data))
   return Object.fromEntries(metaKeys.filter(k=>typeof parsed[k]==='string'&&parsed[k]).map(k=>[k,parsed[k]]))
  }catch{return {}}
 }
 function setMeta(root,input){
  const data=typeof input==='string'?JSON.parse(input):input
  if(!data||typeof data!=='object')throw Error('Invalid project memory')
  const clean={}
  for(const key of metaKeys){
   if(data[key]===undefined||data[key]==='')continue
   if(typeof data[key]!=='string'||data[key].length>400||risky(data[key]))throw Error('Keep '+key+' under 400 characters without credentials')
   clean[key]=data[key].trim()
  }
  db.prepare('INSERT OR REPLACE INTO project_meta VALUES(?,?)').run(root,JSON.stringify(clean))
  return clean
 }
 function remember(root,value){
  if(typeof value!=='string'||value.length>2000||risky(value))throw Error('Use short notes without credentials')
  db.prepare('INSERT OR REPLACE INTO notes VALUES(?,?)').run(root,value)
 }
 async function scan(root,signal,progress=()=>{}){
  const start=Date.now()
  db.exec('DELETE FROM scanned')
  db.exec('DELETE FROM pendingMetadata')
  const queue=[['',[]]]
  let visited=0,changed=0,withheld=0,reusedFiles=0
  while(queue.length){
   const [rel,parents]=queue.pop()
   let base
   try{base=directory(root,rel)}catch{continue}
   const rules=parents.slice(),file=path.join(base,'.gitignore')
   if(fs.existsSync(file)){
    const info=fs.lstatSync(file)
    if(!info.isFile()||info.size>262144||info.nlink!==1)continue
    rules.push([rel?rel+'/':'',ignore().add(fs.readFileSync(file,'utf8'))])
   }
   const entries=await fs.promises.opendir(base,{bufferSize:128})
   for await(const entry of entries){
    signal?.throwIfAborted()
    if(++visited%500===0)progress(visited)
    if(visited%50===0)await new Promise(resolve=>setImmediate(resolve))
    const name=entry.name
    if(name.startsWith('.')||/^(node_modules|vendor|dist|target|build|coverage|__pycache__|profile|out|lib64|venv|bin|obj|cache|tmp|logs|backups|secrets?|credentials?|private|generated)(\.|$)/i.test(name)||entry.isSymbolicLink())continue
    const relative=rel?rel+'/'+name:name
    if(rules.some(([prefix,matcher])=>matcher.ignores(relative.slice(prefix.length)+(entry.isDirectory()?'/':''))))continue
    if(entry.isDirectory()){queue.push([relative,rules]);continue}
    if(!entry.isFile()||/\.min\./.test(name))continue
    let source,key
    const old=prior.get(root,relative)
    if(signature){
     try{key=signature(root,relative)}catch{continue}
     if(key&&key===old?.signature){
      put.run(relative,old.stamp,old.outline,old.bytes)
      saveMetadata.run(relative,key)
      reusedFiles++
      continue
     }
    }
    try{source=read(root,relative)}catch{continue}
    if(risky(source)){withheld++;continue}
    const stamp=hash(source)
    if(key)saveMetadata.run(relative,key)
    const same=old?.stamp===stamp
    const bytes=Buffer.byteLength(source)
    put.run(relative,stamp,same?old.outline:bytes>262144?'':outline(relative,source),bytes)
    if(!same)changed++
   }
  }
  signal?.throwIfAborted()
  db.exec('BEGIN')
  let removed
  try{
   removed=db.prepare('DELETE FROM inventory WHERE root=? AND file NOT IN (SELECT file FROM scanned)').run(root).changes
   db.prepare('INSERT OR REPLACE INTO inventory SELECT ?,s.* FROM scanned s LEFT JOIN inventory i ON i.root=? AND i.file=s.file WHERE i.stamp IS NOT s.stamp').run(root,root)
   db.prepare('DELETE FROM metadata WHERE root=?').run(root)
   db.prepare('INSERT INTO metadata SELECT ?,file,signature FROM pendingMetadata').run(root)
   db.exec('COMMIT')
  }catch(err){db.exec('ROLLBACK');throw err}
  const {total,bytes}=db.prepare('SELECT count(*) total,coalesce(sum(bytes),0) bytes FROM scanned').get()
  db.exec('DELETE FROM scanned')
  const stats={total,bytes,visited,reusedFiles,changed,withheld,removed,limited:false,ms:Date.now()-start}
  lastScan={root,stats}
  return stats
 }
 function context(root,file,prompt){
  const words=[...new Set(prompt.toLowerCase().match(/[a-z_]\w{3,}/g)||[])]
  const picked=[]
  let excludedBytes=0
  for(const row of all.iterate(root)){
   if(row.file===file)continue
   excludedBytes+=row.bytes
   const terms=(row.file+' '+row.outline).toLowerCase()
   const score=words.filter(w=>terms.includes(w)).length
   if(score&&(picked.length<4||score>picked[3].score)){
    picked.push({...row,score})
    picked.sort((a,b)=>b.score-a.score)
    if(picked.length>4)picked.pop()
   }
  }
  const selected=picked.filter(row=>{try{return hash(read(root,row.file))===row.stamp}catch{return false}})
  const structured=getMeta(root)
  const metaSummary=['objectives','stack','standards'].filter(k=>structured[k]).map(k=>k+': '+structured[k].slice(0,140)).join('\n')
  const text=[metaSummary,note(root).slice(0,500),...selected.map(r=>r.file+' '+r.outline)].filter(Boolean).join('\n').slice(0,1200)
  return {text,files:selected.map(r=>r.file),excludedBytes}
 }
 function instructions(root){
  if(!read)return {files:[],text:''}
  const files=[],parts=[]
  for(const name of ['AGENTS.md','CLAUDE.md']){
   try{
    const text=read(root,name)
    if(text&&text.trim()&&!risky(text)){
     files.push(name)
     parts.push(name+':\n'+text.trim().slice(0,600))
    }
   }catch{}
  }
  return {files,text:parts.join('\n\n').slice(0,1200)}
 }
 async function contentSearch(root,query,signal){
  if(typeof query!=='string'||!query.trim()||query.length>200)throw Error('Search text must be 1 to 200 characters')
  if(risky(query))throw Error('Search text contains a possible credential')
  const needle=query.toLowerCase()
  const results=[]
  let scanned=0
  for(const row of all.iterate(root)){
   signal?.throwIfAborted()
   if(++scanned%50===0)await new Promise(resolve=>setImmediate(resolve))
   if(row.bytes>262144)continue
   let source
   try{source=read(root,row.file)}catch{continue}
   if(risky(source))continue
   const lines=source.split(/\r?\n/)
   for(let i=0;i<lines.length;i++){
    if(lines[i].toLowerCase().includes(needle)){
     results.push({file:row.file,line:i+1,snippet:lines[i].trim().slice(0,180)})
     if(results.length>=100)return {matches:results,scanned,capped:true}
     break
    }
   }
  }
  return {matches:results,scanned,capped:false}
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
 return {cached,scan,rows,iterate,paths,snapshot,search,contentSearch,instructions,getMeta,setMeta,skillRows,first:root=>first.all(root,300),remember,note,context}
}
module.exports={memory,risky,outline}
