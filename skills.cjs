const fs=require('node:fs')
const path=require('node:path')
const {risky}=require('./memory.cjs')
const {createHash}=require('node:crypto')

function parseSkill(file,text){
 const header=/^---\nname: ([a-z0-9]+(?:-[a-z0-9]+)*)\ndescription: ([^\n]+)\n---\n([\s\S]+)$/.exec(text.replace(/\r\n/g,'\n'))
 if(!header||header[1].length>64||!header[2].trim()||header[2].length>240||
    !header[3].trim()||header[3].length>1200||risky(text)||/[\u0000-\u0008\u202a-\u202e\u2066-\u2069]/.test(text))throw Error('Invalid skill')
 return {file,name:header[1],description:header[2],body:header[3].trim(),stamp:createHash('sha256').update(text).digest('hex')}
}

function listGlobal(globalDir){
 if(!globalDir||!fs.existsSync(globalDir))return []
 const items=[]
 try{
  for(const entry of fs.readdirSync(globalDir,{withFileTypes:true})){
   if(!entry.isDirectory()||!/^[a-z0-9-]+$/i.test(entry.name))continue
   const file=path.join(globalDir,entry.name,'SKILL.md')
   try{
    if(!fs.lstatSync(file).isFile())continue
    items.push({...parseSkill('global:'+entry.name+'/SKILL.md',fs.readFileSync(file,'utf8')),global:true})
   }catch{}
   if(items.length>=25)break
  }
 }catch{}
 return items
}

function skills(db,read,globalDir){
 db.exec('CREATE TABLE IF NOT EXISTS skill_grants(root TEXT,file TEXT,stamp TEXT,PRIMARY KEY(root,file))')
 const grants=db.prepare('SELECT file,stamp FROM skill_grants WHERE root=? ORDER BY file')
 function list(root,rows){
  const approved=new Map(grants.all(root).map(r=>[r.file,r.stamp]))
  const local=rows.filter(r=>/(^|\/)SKILL\.md$/.test(r.file)).slice(0,50).map(({file})=>{
   try{
    const skill=parseSkill(file,read(root,file))
    return {...skill,enabled:approved.get(file)===skill.stamp}
   }catch{return {file,invalid:true}}
  })
  const shared=listGlobal(globalDir).map(s=>({...s,enabled:approved.get(s.file)===s.stamp}))
  return [...local,...shared]
 }
 function readSkill(root,file){
  if(file.startsWith('global:')&&globalDir){
   const name=file.slice('global:'.length,-'/SKILL.md'.length)
   if(!/^[a-z0-9-]+$/i.test(name))throw Error('Invalid global skill')
   return fs.readFileSync(path.join(globalDir,name,'SKILL.md'),'utf8')
  }
  return read(root,file)
 }
 async function change(root,rows,request,approve){
  const {file,stamp,enable}=JSON.parse(request)
  if(enable===false){
   db.prepare('DELETE FROM skill_grants WHERE root=? AND file=?').run(root,file)
   return
  }
  const skill=list(root,rows).find(s=>s.file===file&&!s.invalid&&s.stamp===stamp)
  if(!skill||enable!==true)throw Error('Skill changed or invalid. Reindex before enabling.')
  if(await approve('Enable project skill?',file+'\nMay influence local generated edits. No tools or commands granted.\n\n'+skill.body)){
   if(parseSkill(file,readSkill(root,file)).stamp!==stamp)throw Error('Skill changed during review')
   db.prepare('INSERT OR REPLACE INTO skill_grants VALUES(?,?,?)').run(root,file,stamp)
  }
 }
 function match(root,rows,prompt){
  const words=new Set(prompt.toLowerCase().match(/[a-z0-9]{3,}/g)||[])
  return list(root,rows).filter(s=>s.enabled).map(s=>{
   const terms=new Set((s.name+' '+s.description).toLowerCase().match(/[a-z0-9]{3,}/g)||[])
   const score=[...terms].filter(w=>words.has(w)&&!['the','and','for','with','use','this','from','when','are','that'].includes(w)).length
   return {...s,score}
  }).filter(s=>s.score).sort((a,b)=>b.score-a.score)[0]
 }
 return {list,change,match}
}
module.exports={skills,parseSkill}
