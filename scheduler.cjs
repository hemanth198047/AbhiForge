const {target,roles}=require('./team.cjs')
const {risky}=require('./memory.cjs')
const {selection}=require('./ranges.cjs')

async function schedule({root,input,tasks=[],pending,read,propose,signal,progress}){
 const queued=Object.hasOwn(input,'taskIds')
 let jobs=[input]
 if(queued){
  const ids=input.taskIds
  if(!Array.isArray(ids)||ids.length<2||ids.length>8||new Set(ids).size!==ids.length)throw Error('Select two to eight different tasks')
  jobs=ids.map(id=>{
   const task=tasks.find(t=>t.id===id)
   if(!task||task.status==='Done')throw Error('Select unfinished tasks')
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
   if(queued)selection(source,range?range+' edit':' '+job.task,file)
   sources.set(file,source)
  }
 }
 const stop=new AbortController()
 const shared=AbortSignal.any([signal,stop.signal])
 const reports=[]
 let next=0
 async function worker(){
  while(next<jobs.length){
   const i=next++,job=jobs[i]
   try{
    shared.throwIfAborted()
    const run=()=>propose(root,job,(_,file)=>sources.get(file),shared,
     text=>progress(queued?'Task '+(i+1)+' of '+jobs.length+' - '+text:text))
    let report
    try{report=await run()}
    catch(error){
     if(!queued||input.retryTransient!==true||error.retryable!==true)throw error
     shared.throwIfAborted()
     progress('Waiting to retry local generation for task '+(i+1))
     await require('node:timers/promises').setTimeout(750,undefined,{signal:shared})
     shared.throwIfAborted()
     report=await run()
     if(!report.changes.length)throw Error('No changes proposed after retry')
    }
    if(queued&&input.retryUnchanged===true&&!report.changes.length){
     shared.throwIfAborted()
     progress('Retrying unchanged task '+(i+1))
     report=await run()
    }
    if(!report.changes.length)throw Error('No changes proposed')
    reports[i]=report
   }catch(error){
    if(!stop.signal.aborted)stop.abort(error)
    throw error
   }
  }
 }
 await Promise.allSettled(Array.from({length:Math.min(2,jobs.length)},worker))
 shared.throwIfAborted()
 for(const [file,before] of sources)if(read(root,file)!==before)throw Error('Source changed. Retry from the new version.')
 const messages=reports.flatMap((report,i)=>[
  {role:'Principal architect',text:(queued?jobs[i].task+'\n':'')+report.plan},
  {role:jobs[i].role,text:report.targets.join(', ')},
  {role:'Code reviewer',text:report.review}
 ])
 return {messages,changes:reports.flatMap(report=>report.changes)}
}
module.exports={schedule}
