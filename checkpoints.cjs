const fs=require('node:fs')
const path=require('node:path')
const {randomUUID}=require('node:crypto')
const {execFileSync}=require('node:child_process')

const {findGit}=require('./git-bin.cjs')

function gitHead(root){
 if(!fs.existsSync(path.join(root,'.git')))return null
 try{
  const git=findGit()
  if(!git)return null
  const head=execFileSync(git,['--no-pager','--no-optional-locks','rev-parse','--verify','HEAD'],{
   cwd:root,timeout:2000,windowsHide:true,stdio:['ignore','pipe','ignore'],encoding:'utf8',
   env:{SystemRoot:process.env.SystemRoot,GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_TERMINAL_PROMPT:'0'}
  }).trim()
  return /^[0-9a-f]{40,64}$/.test(head)?head:null
 }catch{return null}
}

function isolatedHead(root){
 const git=path.join(root,'.git')
 if(!fs.existsSync(git))return null
 const invalid=()=>{throw Error('Cannot safely read Git HEAD in Docker mode')}
 if(!fs.lstatSync(git).isDirectory()||fs.realpathSync.native(git)!==git)invalid()
 function load(name,max=4096){
  const file=path.join(git,name)
  const stat=fs.lstatSync(file,{throwIfNoEntry:false})
  if(!stat)return
  if(!stat.isFile()||stat.nlink!==1||stat.size>max||fs.realpathSync.native(file)!==file)invalid()
  return fs.readFileSync(file,'utf8').trim()
 }
 const oid=value=>/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(value)?value:invalid()
 const head=load('HEAD')
 if(!head?.startsWith('ref: '))return oid(head)
 const ref=head.slice(5)
 if(!/^refs\/heads\/[\w.-]+(?:\/[\w.-]+)*$/.test(ref)||ref.includes('..')||ref.split('/').some(p=>p.endsWith('.')))invalid()
 const loose=load(ref)
 if(loose!==undefined)return oid(loose)
 if(fs.existsSync(path.join(git,'reftable')))invalid()
 const packed=load('packed-refs',4*1024*1024)
 const entry=packed?.split(/\r?\n/).find(line=>line.endsWith(' '+ref))
 return entry?oid(entry.split(' ')[0]):null
}

function checkpoints(db,read,isolated=()=>false){
 const revision=root=>isolated()?isolatedHead(root):gitHead(root)
 db.exec('CREATE TABLE IF NOT EXISTS checkpoints(id INTEGER PRIMARY KEY, root TEXT, file TEXT, original TEXT, replacement TEXT, head TEXT, created INTEGER, restored INTEGER)')
 try{db.exec('ALTER TABLE checkpoints ADD COLUMN batch TEXT')}catch{}
 const latest=db.prepare('SELECT * FROM checkpoints WHERE root=? AND file=? ORDER BY id DESC LIMIT 1')
 const historyList=db.prepare('SELECT id,file,head,created,restored,batch FROM checkpoints WHERE root=? AND file=? ORDER BY id DESC LIMIT 20')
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
   return {id:row.id,head:row.head,created:row.created,original:row.original,replacement:row.replacement,batch:row.batch||null}
  },
  list(state){
   if(!state?.root||!state?.file)return []
   return historyList.all(state.root,state.file)
  },
  apply({root,file,before,after},batch=null){
   if(!after||Buffer.byteLength(after)>require('./ranges.cjs').maxBytes||after.includes('\0'))throw Error('Invalid or oversized proposal')
   if(read(root,file)!==before)throw Error('Changed on disk. Reopen file.')
   const head=revision(root)
   db.prepare('INSERT INTO checkpoints(root,file,original,replacement,head,created,batch) VALUES(?,?,?,?,?,?,?)').run(root,file,before,after,head,Date.now(),batch)
   replace(root,file,before,after)
  },
  restore(state,id){
   const row=current(state)
   if(!row||row.id!==id||state.after)throw Error('Checkpoint unavailable')
   if(row.head!==revision(row.root))throw Error('Git HEAD changed. Restore blocked.')
   replace(row.root,row.file,row.replacement,row.original)
   db.prepare('UPDATE checkpoints SET restored=? WHERE id=?').run(Date.now(),id)
   return row.original
  },
  restoreBatch(root,batchId){
   if(!root||!batchId)throw Error('Invalid batch id')
   const rows=db.prepare('SELECT * FROM checkpoints WHERE root=? AND batch=? AND restored IS NULL ORDER BY id DESC').all(root,batchId)
   if(!rows.length)throw Error('Batch unavailable')
   const head=revision(root)
   for(const row of rows){
    if(row.head!==head)throw Error('Git HEAD changed. Batch restore blocked.')
    if(read(root,row.file)!==row.replacement)throw Error('File changed on disk: '+row.file)
   }
   for(const row of rows){
    replace(root,row.file,row.replacement,row.original)
    db.prepare('UPDATE checkpoints SET restored=? WHERE id=?').run(Date.now(),row.id)
   }
   return rows.length
  }
 }
}
module.exports={checkpoints}
