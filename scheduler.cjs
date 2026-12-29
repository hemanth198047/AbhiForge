const {target,roles}=require('./team.cjs')
const {risky}=require('./memory.cjs')
const {selection}=require('./ranges.cjs')

async function schedule({root,input,tasks=[],pending,read,propose,signal,progress}){
 const paired=Object.hasOwn(input,'taskIds')
 let jobs=[input]
 if(paired){
  const ids=input.taskIds
  if(!Array.isArray(ids)||ids.length!==2||new Set(ids).size!==2)throw Error('Select two different tasks')
  jobs=ids.map(id=>{
   const task=tasks.find(t=>t.id===id)
   if(!task||task.status==='Done')throw Error('Select two unfinished tasks')
   return {...task,parallel:false,secondReview:input.secondReview===true}
  })
 }
 const blocked=new Set(pending.map(name=>name.toLowerCase()))
 const sources=new Map(),seen=new Set()
 for(const job of jobs){
  if(!Array.isArray(job.files)||!job.files.length||!roles.includes(job.role)||typeof job.task!=='string'||!job.task.trim()||job.task.length>700||risky(job.task))throw Error('Choose a valid task, role and target files')
  for(const value of job.files){
   const {file,range}=target(value)
   const key=file.toLowerCase()
   if(blocked.has(key))throw Error('Review existing proposals first')
   if(seen.has(key))throw Error('Tasks must target distinct files')
   if(seen.size>=8)throw Error('Choose at most eight files across the tasks')
   seen.add(key)
   const source=read(root,file)
   if(risky(source))throw Error('Credential warning. No files sent.')
   if(paired)selection(source,range?range+' edit':' '+job.task,file)
   sources.set(file,source)
  }
 }
 const stop=new AbortController()
 const shared=AbortSignal.any([signal,stop.signal])
 const settled=await Promise.allSettled(jobs.map(async(job,i)=>{
  try{
   shared.throwIfAborted()
   const report=await propose(root,job,(_,file)=>sources.get(file),shared,
    text=>progress(paired?'Task '+(i+1)+' of 2 - '+text:text))
   if(!report.changes.length)throw Error('No changes proposed')
   return report
  }catch(error){
   if(!stop.signal.aborted)stop.abort(error)
   throw error
  }
 }))
 shared.throwIfAborted()
 for(const [file,before] of sources)if(read(root,file)!==before)throw Error('Source changed. Retry from the new version.')
 const reports=settled.map(result=>result.value)
 const messages=reports.flatMap((report,i)=>[
  {role:'Principal architect',text:(paired?jobs[i].task+'\n':'')+report.plan},
  {role:jobs[i].role,text:report.targets.join(', ')},
  {role:'Code reviewer',text:report.review}
 ])
 return {messages,changes:reports.flatMap(report=>report.changes)}
}
module.exports={schedule}
