import path from 'node:path'

// Persist only suite names, counts and timings. Never copy test output or error payloads.
export default async function* report(stream){
 const files=new Map()
 const started=new Date()
 for await(const {type,data} of stream){
  if(!['test:pass','test:fail'].includes(type)||data.nesting!==0)continue
  const name=path.basename(data.file||'unknown')
  const row=files.get(name)||{passed:0,failed:0,skipped:0,ms:0}
  const status=data.skip||data.todo?'skipped':type==='test:pass'?'passed':'failed'
  row[status]++
  row.ms+=Math.round(data.details?.duration_ms||0)
  files.set(name,row)
 }
 const totals={passed:0,failed:0,skipped:0}
 for(const row of files.values())for(const key of Object.keys(totals))totals[key]+=row[key]
 yield JSON.stringify({started,finished:new Date(),totals,files:Object.fromEntries(files)},null,2)+'\n'
}
