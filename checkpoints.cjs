const fs=require('node:fs')
const path=require('node:path')
const {randomUUID}=require('node:crypto')
const {execFileSync}=require('node:child_process')

function gitHead(root){
 if(!fs.existsSync(path.join(root,'.git')))return null
 try{
  const git=path.join(process.env.ProgramFiles,'Git','cmd','git.exe')
  const head=execFileSync(git,['--no-pager','--no-optional-locks','rev-parse','--verify','HEAD'],{
   cwd:root,timeout:2000,windowsHide:true,stdio:['ignore','pipe','ignore'],encoding:'utf8',
   env:{SystemRoot:process.env.SystemRoot,GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_TERMINAL_PROMPT:'0'}
  }).trim()
  return /^[0-9a-f]{40,64}$/.test(head)?head:null
 }catch{return null}
}

function checkpoints(db,read){
 db.exec('CREATE TABLE IF NOT EXISTS checkpoints(id INTEGER PRIMARY KEY, root TEXT, file TEXT, original TEXT, replacement TEXT, head TEXT, created INTEGER, restored INTEGER)')
 const latest=db.prepare('SELECT * FROM checkpoints WHERE root=? AND file=? ORDER BY id DESC LIMIT 1')
 function current({root,file}){
  if(!root||!file)return null
  const row=latest.get(root,file)
  return row&&!row.restored?row:null
 }
 function replace(root,file,expected,next){
  const target=path.join(root,file)
  const temp=target+'.'+randomUUID()+'.tmp'
  if(read(root,file)!==expected)throw Error('Changed on disk. Reopen file.')
  fs.writeFileSync(temp,next,{flag:'wx',flush:true})
  try{
   if(read(root,file)!==expected)throw Error('Changed on disk. Reopen file.')
   fs.renameSync(temp,target)
  }catch(err){
   fs.unlinkSync(temp)
   throw err
  }
 }
 return {
  summary(state){
   const row=current(state)
   if(!row)return null
   return {id:row.id,head:row.head,created:row.created,original:row.original,replacement:row.replacement}
  },
  apply({root,file,before,after}){
   if(!after||Buffer.byteLength(after)>require('./ranges.cjs').maxBytes||after.includes('\0'))throw Error('Invalid or oversized proposal')
   if(read(root,file)!==before)throw Error('Changed on disk. Reopen file.')
   const head=gitHead(root)
   db.prepare('INSERT INTO checkpoints(root,file,original,replacement,head,created) VALUES(?,?,?,?,?,?)').run(root,file,before,after,head,Date.now())
   replace(root,file,before,after)
  },
  restore(state,id){
   const row=current(state)
   if(!row||row.id!==id||state.after)throw Error('Checkpoint unavailable')
   if(row.head!==gitHead(row.root))throw Error('Git HEAD changed. Restore blocked.')
   replace(row.root,row.file,row.replacement,row.original)
   db.prepare('UPDATE checkpoints SET restored=? WHERE id=?').run(Date.now(),id)
   return row.original
  }
 }
}
module.exports={checkpoints}
