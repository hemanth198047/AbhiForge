const fs=require('node:fs'),path=require('node:path')
const {randomUUID}=require('node:crypto')
const zlib=require('node:zlib')
const fields={
 sessions:['data'],notes:['text'],proposals:['file','before','after'],
 checkpoints:['file','original','replacement','head','created','restored']
}
function recovery(db,folder,safe){
 const dir=path.join(folder,'backups')
 function list(){
  if(!fs.existsSync(dir))return []
  return fs.readdirSync(dir).filter(n=>/^\d{13}-[a-f0-9-]{36}\.afbak$/.test(n)).sort().reverse()
 }
 function backup(root){
  if(!root||!safe.isEncryptionAvailable())throw Error('Windows encryption unavailable or project missing')
  const data={version:1,root}
  for(const [table,columns] of Object.entries(fields)){
   data[table]=db.prepare('SELECT '+columns.join(',')+' FROM '+table+' WHERE root=? ORDER BY rowid').all(root)
  }
  const bytes=Buffer.from(JSON.stringify(data))
  if(bytes.length>32000000)throw Error('Project history exceeds backup size limit')
  const encrypted=safe.encryptString(zlib.gzipSync(bytes).toString('base64'))
  fs.mkdirSync(dir,{recursive:true})
  const id=Date.now()+'-'+randomUUID()+'.afbak'
  fs.writeFileSync(path.join(dir,id),encrypted,{flag:'wx',flush:true})
  return id
 }
 function decode(id){
  if(!safe.isEncryptionAvailable()||!list().includes(id))throw Error('Backup unavailable')
  const file=path.join(dir,id)
  if(!fs.lstatSync(file).isFile()||fs.statSync(file).size>64000000)throw Error('Invalid backup')
  const text=safe.decryptString(fs.readFileSync(file))
  const data=JSON.parse(zlib.gunzipSync(Buffer.from(text,'base64'),{maxOutputLength:32000000}).toString())
  if(data.version!==1||data.sessions.length!==1)throw Error('Unsupported backup')
  return data
 }
 function restore(root,id){
  const data=decode(id)
  const saved=JSON.parse(data.sessions[0].data)
  if(data.root!==root||saved.root!==root)throw Error('Backup belongs to a different project')
  saved.permission='Read only'
  data.sessions[0].data=JSON.stringify(saved)
  backup(root)
  db.exec('BEGIN IMMEDIATE')
  try{
   for(const [table,columns] of Object.entries(fields)){
    db.prepare('DELETE FROM '+table+' WHERE root=?').run(root)
    const stmt=db.prepare('INSERT INTO '+table+'(root,'+columns.join(',')+') VALUES(?'+',?'.repeat(columns.length)+')')
    for(const row of data[table])stmt.run(root,...columns.map(c=>row[c]))
   }
   db.exec('COMMIT')
   return saved
  }catch(err){db.exec('ROLLBACK');throw err}
 }
 return {backup,restore,list}
}
module.exports={recovery}
