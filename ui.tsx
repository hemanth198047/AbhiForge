import {Hub,type Resources} from './resources'
import {useEffect,useState,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {Editor,ConsolePanel,type Output} from './panels'
import {Root as Label} from '@radix-ui/react-label'
import {diffLines} from 'diff'
type State=Resources & {rollbackSnapshots?:{id:string,version:string,reason:string,createdAt:number,sha256:string,bytes:number,exists:boolean,intact:boolean}[],stagedUpdate?:{staged:boolean,version?:string,path?:string,size?:number,reason?:string},updateCheck?:{configured:boolean,eligible:boolean,version?:string,reason?:string},localModelList?:string[],interruptedRun?:{id:string,goal:string,step:number,maxSteps:number,updatedAt:number}|null,mcpTools?:{name:string,description:string}[],mcpCallResult?:{isError:boolean,output:string},visualLoopResult?:{status:string,iterations:number,history:{iteration:number,defective:boolean,summary:string}[]},execBenchResult?:{passed:number,total:number,passRate:number,totalMs:number,tokens:number,results:{id:string,name:string,passed:boolean,compiled:boolean,ms:number}[]},perfReport?:{rssMiB:number,heapUsedMiB:number,freeRamMiB:number,sqliteCheckMs:number|null,vectorQueryMs:number|null,indexFiles:number|null,indexFilesPerSec:number|null},shellActive?:boolean,previewUrl?:string|null,embedResults?:{sync?:{total:number,updated:number,engine:string},matches:{file:string,score:number}[]},astResults?:{symbols:{name:string,kind:string,line:number}[],defs:{file:string,name:string,kind:string,line:number}[],refs:{file:string,line:number,text:string}[]},agentResult?:{status:string,summary?:string,reason?:string,steps:number,proposals:string[]},dagResult?:{order:string[],completed:{id:string}[],failed:{id:string,error:string}[]},visualResult?:{results?:{width:number,saved?:boolean,passed?:boolean,diffPercent?:number,baselineMissing?:boolean}[],critique?:{model:string,critique:string}},encryptionCount?:number,mode?:string,modes?:{id:string,label:string,writes:boolean}[],templates?:{id:string,name:string,mode:string,text:string}[],dataPolicy?:string,dataPolicies?:string[],recentProjects?:{root:string,name:string}[],projects?:{root:string,name:string,permission:string,mode:string,policy:string,isolated:boolean,tasks:{planned:number,active:number,done:number},pending:number,attempts:number,tokens:number,lastAt:number|null,lastAction:string|null}[],exportedDiagnostics?:string,securityReport?:{scanned:number,withheld:number,skipped:number,total:number,summary:{high:number,medium:number,low:number},findings:{file:string,line:number,id:string,severity:string,message:string}[]},scanners?:{id:string,name:string,available:boolean,purpose:string}[],externalScan?:{ok:boolean,id:string,code?:string,output:string},extendedBenchmark?:{at:number,suite:string,reports:{model:string,score:number,total:number,passRate:number,ms:number,tokens:number,checks:{name:string,pass:boolean,tokens:number}[]}[]},checkpointHistory?:{id:number,file:string,head:string|null,created:number,restored:number|null,batch:string|null}[],journey?:{width:number,passed:boolean,steps?:number,failedStep?:number,blocked:number,errors:number,overflow?:boolean}[],projectTypes?:{checked:number,projects:number,withheld:number,count:number,diagnostics:{file:string,line?:number,code:string}[]},isolated?:boolean,tasks?:{id:string,task:string,role:string,files:string[],dependsOn?:string[],lastSummary?:string,lastError?:string,status:string}[],diagnostics?:{backups:string[],version:string,packaged:boolean,ram:number,rss:number,sqlite:string,platform:string,uptime:number},roles?:string[],benchmarks?:{model:string,ms:number,score:number,checks:{name:string,pass:boolean,tokens:number}[]}[],recommendation?:string,benchmarked?:number,quality?:{types:Record<string,number>,withheld:number,tests:number,checked:number,skipped:number,linted:number,parsed:number,count:number,issues:{file:string,rule:string,line?:number}[]},views?:{checks:{name:string,pass:boolean}[],width:number,overflow:boolean,image:string,violations:{help:string,count:number}[]}[],notes?:string,cachedTokens?:number,context?:string[],excludedBytes?:number,memoryView?:{reused?:boolean,reusedFiles:number,total:number,bytes:number,report?:string,stack?:string[],meta?:Record<string,string>,localMatches?:{file:string,outline:string,score:number}[],repoMap?:{inspected:number,skipped:number,endpointCount:number,endpoints:{file:string,method:string,route:string}[],entityCount:number,entities:{file:string,name:string}[],dependencyFiles:number,testsCount:number,unpairedSources:string[]},mcp?:{builtIn:{id:string,name:string,description:string}[],external:{id:string,name:string,command:string,args:string[],description:string,enabled:boolean,approved:boolean}[]},skills:{name?:string,description?:string,body?:string,enabled?:boolean,invalid?:boolean,global?:boolean,file:string,stamp?:string}[],related?:{query:string,matches:string[],searched:number},files:{file:string,outline:string}[],changed:number,removed:number,ms:number,limited:boolean},pending?:string[],git?:{status:string,changes:string,staged:string,log:string,branch?:string,branches?:string[],conflicts?:string[],worktrees?:string[],stashes?:string[]},permission?:string,levels?:string[],terminal?:Output,commands?:string[],audit?:{id:number,at:number,action:string,outcome:string}[],folder?:string,folders?:string[],checkpoint?:{id:number,head:string|null,original:string,replacement:string,batch?:string|null},root?:string,files:string[],file?:string,before?:string,after?:string,models?:string[],model?:string,status?:string,tokens?:number,messages:{role:string,text:string}[]}
declare const forge:{search:(root:string,query:string)=>Promise<{file:string,outline:string}[]>,searchContent:(root:string,query:string)=>Promise<{matches:{file:string,line:number,snippet:string}[],scanned:number,capped:boolean}>,run:(a:string,v?:number|string|{prompt:string,model:string})=>Promise<State>,stream:(fn:(s:string)=>void)=>void}
function reviewDiff(before:string,after:string){
 if(before.length+after.length<500000){
  const diff=diffLines(before,after,{timeout:250,maxEditLength:4000})
  if(diff)return diff
 }
 // Keep every changed character visible without splitting millions of lines.
 let left=0,right=0
 const length=Math.min(before.length,after.length)
 while(left<length&&before[left]===after[left])left++
 while(right<length-left&&before[before.length-right-1]===after[after.length-right-1])right++
 left=Math.max(0,left-100)
 right=Math.max(0,right-100)
 return [
  {added:false,removed:false,value:'Changed region with context. Unchanged characters omitted at start '+left+', end '+right+'\n'},
  {added:false,removed:true,value:before.slice(left,before.length-right)},
  {added:true,removed:false,value:after.slice(left,after.length-right)}
 ]
}
function App(){
 const [s,set]=useState<State>({files:[],messages:[]})
 const [busy,wait]=useState(''),[error,warn]=useState(''),[draft,edit]=useState(''),[output,show]=useState('')
 const [panel,pick]=useState('Chat'),[dirty,mark]=useState(false)
 const [task,assign]=useState(''),[role,choose]=useState('Backend engineer'),[targets,target]=useState('')
 const [matches,setMatches]=useState<{file:string,outline:string}[]>([])
 const [contentHits,setContentHits]=useState<{matches:{file:string,line:number,snippet:string}[],scanned:number,capped:boolean}|null>(null)
 const [meta,setMeta]=useState<Record<string,string>>({})
 const [branchName,setBranchName]=useState('')
 const [fileFilter,setFileFilter]=useState('')
 const [newFile,setNewFile]=useState('')
 const [openTabs,setOpenTabs]=useState<string[]>([])
 const [auditFilter,setAuditFilter]=useState('')
 const [mcpName,setMcpName]=useState('')
 const [mcpCmd,setMcpCmd]=useState('')
 const [mcpArgs,setMcpArgs]=useState('')
 const [mcpDesc,setMcpDesc]=useState('')
 const [mcpToolArgs,setMcpToolArgs]=useState('{}')
 const [mcpServerId,setMcpServerId]=useState('')
 const [visionModel,setVisionModel]=useState('')
 const [theme,setTheme]=useState<string>(()=>{try{return localStorage.getItem('abhiforge.theme')||'system'}catch{return 'system'}})
 useEffect(()=>{
  if(theme==='system')document.documentElement.removeAttribute('data-theme')
  else document.documentElement.setAttribute('data-theme',theme)
  try{localStorage.setItem('abhiforge.theme',theme)}catch{}
 },[theme])
 const [notes,note]=useState(''),[query,search]=useState('')
 useEffect(()=>{
  setMatches([])
  if(!s.memoryView||!s.root||!query)return
  const root=s.root
  let active=true
  const timer=setTimeout(()=>forge.search(root,query).then(rows=>{if(active)setMatches(rows)}).catch(()=>{if(active)warn('Search failed')}),120)
  return ()=>{active=false;clearTimeout(timer)}
 },[query,s.memoryView,s.root])
 const [retryTransient,setRetryTransient]=useState(false)
 const [retryUnchanged,setRetryUnchanged]=useState(false)
 const [journeySpec,setJourneySpec]=useState('')
 const [assets,setAssets]=useState('')
 const [queued,queue]=useState<string[]>([])
 const selected=queued.filter(id=>s.tasks?.some(t=>t.id===id&&t.status!=='Done'&&t.files.length))
 const [parallel,setParallel]=useState(false)
 const [secondReview,setSecondReview]=useState(false)
 const [message,setMessage]=useState('')
 const level=s.levels?.indexOf(s.permission||'')??0
 const end=useRef<HTMLDivElement>(null)
 const relative=(name:string)=>s.folder?s.folder+'/'+name:name
 async function run(a:string,v?:number|string|{prompt:string,model:string}){
 if(dirty&&a!=='manual'){warn('Review or reset the draft first.');return}
 wait(a);warn('');show('')
 try{const next=await forge.run(a,v);set(next)
 if(['plan','open','team'].includes(a))queue([])
 if(a==='index'||a==='notes'||a==='memoryMeta'){note(next.notes||'');setMeta(next.memoryView?.meta||{})}
 if(a==='open'||a==='openRecent'){setJourneySpec('');search('');setContentHits(null);setBranchName('');setOpenTabs([]);setFileFilter('');target('');assign('')}
 if(a==='read'&&next.file)setOpenTabs(tabs=>tabs.includes(next.file!)?tabs:[...tabs.slice(-7),next.file!])
 if(['repair','team','manual','read','open','propose','review','test'].includes(a)){mark(false);pick('Chat')}
 if(a==='propose')edit('')
 if((a==='generate'&&next.status==='Review required')||a==='open')edit('')}
 catch(e){warn(String(e))}
 finally{wait('');show('')}
 }
 useEffect(()=>{forge.stream(show);run('refresh')},[])
 useEffect(()=>{end.current?.scrollIntoView()},[output,s.messages.length])
 const [page,setPage]=useState(0)
 useEffect(()=>setPage(0),[s.root,s.folder])
 const folders=(s.folders||[]).filter(f=>!fileFilter||f.toLowerCase().includes(fileFilter.toLowerCase()))
 const visibleFiles=s.files.filter(f=>!fileFilter||f.toLowerCase().includes(fileFilter.toLowerCase()))
 const count=folders.length+visibleFiles.length
 const start=Math.min(page,Math.max(0,Math.ceil(count/100)-1))*100
 return <main>
 <aside><h1><span>AF</span> AbhiForge</h1>
 <button disabled={!!busy} onClick={()=>run('open')}>Open project</button>
 <h2>Project files</h2>
 <small>UTF-8 · up to 4 MiB</small>
 {s.root&&<input aria-label="Filter project files" placeholder="Filter files" value={fileFilter} onChange={e=>setFileFilter(e.target.value)}/>}
 {!!s.pending?.length&&<details><summary>Pending edits ({s.pending.length})</summary>{s.pending.map(f=><button key={f} disabled={!!busy} onClick={()=>run('read',f)}>{f}</button>)}</details>}
 <nav aria-label="Project explorer">
 {s.folder&&<button disabled={!!busy} onClick={()=>run('folder',s.folder!.split('/').slice(0,-1).join('/'))}>↑ {s.folder}</button>}
 {count>100&&<div><button disabled={!start} onClick={()=>setPage(start/100-1)}>Previous files</button>{start+1}-{Math.min(count,start+100)} of {count}<button disabled={start+100>=count} onClick={()=>setPage(start/100+1)}>Next files</button></div>}
 {folders.slice(start,start+100).map(f=><button key={f} disabled={!!busy} onClick={()=>run('folder',relative(f))}>{f}/</button>)}
 {visibleFiles.slice(Math.max(0,start-folders.length),Math.max(0,start+100-folders.length)).map(f=><button key={f} aria-pressed={s.file===relative(f)} disabled={!!busy} onClick={()=>run('read',relative(f))}>{f}</button>)}</nav>
 {s.root&&level>=1&&<div><input aria-label="New file path" placeholder="New file (e.g. src/app.ts)" value={newFile} onChange={e=>setNewFile(e.target.value)}/><button disabled={!!busy||!newFile.trim()} onClick={()=>{const p=newFile.trim();setNewFile('');run('fileCreate',JSON.stringify({file:p}))}}>Create file</button></div>}
 <footer><b>Zero cost · Local coding</b><div className="gateway">FreeLLMAPI · {s.gateway?.status}
 {s.gateway?.total!==undefined&&<div>{s.gateway.available} of {s.gateway.total} available<br/>Cloud questions require approval</div>}
 <button disabled={!!busy} onClick={()=>run(s.gateway?.enabled?'disconnect':'connect')}>{s.gateway?.enabled?'Disconnect':'Connect FreeLLMAPI'}</button></div>
 <button disabled={!!busy} onClick={()=>run('refresh')}>Refresh connections</button>
 <select aria-label="Theme" value={theme} onChange={e=>setTheme(e.target.value)}><option value="system">System theme</option><option value="light">Light theme</option><option value="dark">Dark theme</option></select></footer></aside>
 <section><header><div><b>{s.root?.split('\\').pop()||'Workspace'}</b> / {s.file||'Overview'}</div>
 <button disabled={!s.file||!!busy||!!s.after||s.model!=='qwen2.5-coder:14b'} onClick={()=>run('review')}>Review with OpenCode</button>
 {level===3&&panel==='Chat'&&<button disabled={!!busy||!s.file||!!s.after} onClick={()=>run('repair')}>Test and propose fix</button>}
 {s.root&&level>=2&&<label><input type="checkbox" aria-label="Isolate tests" title="Docker runs approved tests, Git and OpenCode without host command fallback. Other application features run locally." disabled={!!busy||dirty} checked={!!s.isolated} onChange={e=>run('isolation',e.target.checked?'on':'off')}/>{s.isolated?'Docker tests':'Host tests'}</label>}
 <button disabled={!s.root||!!busy||level<2} onClick={()=>run('test')}>Run tests</button></header>
 <div className="toolbar">
 {['Chat','Editor','Terminal','Git','Memory','Team','Quality','Security','Models','Projects','Activity','System'].map(p=><button key={p} aria-pressed={panel===p} disabled={!!busy||dirty||(!s.root&&p!=='Projects')||(p==='Git'&&level<2)||(p==='Editor'&&(!s.file||!!s.after))} onClick={()=>{pick(p);if(p==='System')run('diagnostics');if(p==='Activity')run('refresh');if(p==='Quality')run('quality');if(p==='Security')run('securityScan');if(p==='Projects')run('projects');if(p==='Memory')run('index');if(p==='Models')run('resources');if(p==='Git')run('git')}}>{p}</button>)}
 <select aria-label="Project permission" disabled={!s.root||!!busy||dirty} value={s.permission||'Read only'} onChange={e=>run('permission',e.target.value)}>
 {(s.levels||['Read only']).map(v=><option key={v}>{v}</option>)}</select></div>
 {openTabs.length>1&&panel==='Editor'&&<div className="toolbar">{openTabs.map(t=><button key={t} aria-pressed={s.file===t} disabled={!!busy||dirty} onClick={()=>run('read',t)}>{t.split('/').pop()}</button>)}</div>}
 {panel!=='Chat'&&<div className="notice">{error|| (busy?'Working…':level===0?'Read only · Change project permission to enable editing and commands.':level===1?'Workspace edit · Commands require additional permission.':s.permission)}
 {busy==='terminal'&&<button onClick={()=>forge.run('cancel')}>Cancel command</button>}</div>}
 {panel==='Editor'&&<Editor file={s.file!} text={s.before!} run={run} dirty={mark} locked={level<1||!!busy}/>}
 {panel==='Terminal'&&<ConsolePanel commands={s.commands||[]} result={s.terminal} run={run} locked={level<2||!!busy} shellActive={s.shellActive} isolated={s.isolated}/>}
 {panel==='Team'&&<article>
 <h2>Local team</h2><p>One planning pass, up to eight proposals, then a review. For larger JS, TS or Python files name one declaration per file (including Class.method) or specify a range, for example src/app.ts @lines 120-150. Each excerpt can contain up to 6 KB. Local workers plan, edit and review. Each file needs approval before writing.</p>
 {(busy==='team'||busy==='benchmark')&&<header><b>{output}</b><button onClick={()=>forge.run('cancel')}>Stop run</button></header>}
 <label>Implementer <select aria-label="Implementer" value={role} onChange={e=>choose(e.target.value)}>{s.roles?.map(v=><option key={v}>{v}</option>)}</select></label>
 <textarea className="notes" aria-label="Task" maxLength={700} placeholder="Describe the change" value={task} onChange={e=>assign(e.target.value)}/>
 <textarea className="notes" aria-label="Target files" placeholder="Project-relative paths, one per line" value={targets} onChange={e=>target(e.target.value)}/>
 <button disabled={level!==3||!!busy||!task.trim()||!targets.trim()} className="primary" onClick={()=>run('team',JSON.stringify({role,task,secondReview,parallel,files:targets.split('\n').map(x=>x.trim()).filter(Boolean)}))}>Plan and propose</button>
 {level!==3&&<p>Select Restricted autonomous to enable proposals.</p>}
 <label><input type="checkbox" checked={parallel} disabled={!!busy} onChange={e=>setParallel(e.target.checked)}/> Request two file edits at once (uses more local resources)</label>
 <label><input type="checkbox" checked={secondReview} disabled={!!busy} onChange={e=>setSecondReview(e.target.checked)}/> Use local Llama for independent review</label>
 <h2>Project tasks</h2>
 <button disabled={!!busy||!task.trim()} onClick={()=>run('plan',JSON.stringify({role,task,files:targets.split('\n').map(f=>f.trim()).filter(Boolean)}))}>Save task</button>
 {(s.tasks?.length||0)>=2&&<>
 <p>Choose 2 to 8 unfinished tasks with separate files (eight files total). Two tasks run at a time. All must succeed before review.</p>
 <label><input type="checkbox" checked={retryTransient} disabled={!!busy} onChange={e=>setRetryTransient(e.target.checked)}/> Retry a temporary local model failure once per task (uses additional local requests)</label>
 <label><input type="checkbox" checked={retryUnchanged} disabled={!!busy} onChange={e=>setRetryUnchanged(e.target.checked)}/> Retry each unchanged task once (uses additional local requests)</label>
 <button disabled={level!==3||!!busy||selected.length<2} onClick={()=>run('team',JSON.stringify({taskIds:selected,secondReview,retryUnchanged,retryTransient}))}>{selected.length>2?'Run '+selected.length+' tasks':'Run two tasks'}</button>{' '}
 <button disabled={level!==3||!!busy||selected.length<2} onClick={()=>run('dagRun',JSON.stringify(selected))}>Run as DAG</button>
 {s.dagResult&&<p>DAG completed {s.dagResult.completed.length} · failed {s.dagResult.failed.length}</p>}
 </>}
 {s.tasks?.map(t=><div key={t.id}><p>{t.task}</p>
 <label><input type="checkbox" aria-label={'Queue '+t.task} checked={selected.includes(t.id)} disabled={!!busy||!t.files.length||t.status==='Done'||(selected.length>=8&&!selected.includes(t.id))} onChange={e=>queue(e.target.checked?[...selected,t.id]:selected.filter(id=>id!==t.id))}/> Include in queue</label>
 <p>{t.files.join(', ')}</p>
 {t.lastSummary&&<small>Last handoff: {t.lastSummary}</small>}
 {t.lastError&&<small>Last error: {t.lastError}</small>}
 {(s.tasks?.length||0)>1&&<details><summary>Depends on ({t.dependsOn?.length||0})</summary>{s.tasks!.filter(o=>o.id!==t.id).map(o=><label key={o.id}><input type="checkbox" disabled={!!busy} checked={!!t.dependsOn?.includes(o.id)} onChange={e=>{const cur=t.dependsOn||[];const next=e.target.checked?[...cur,o.id]:cur.filter(x=>x!==o.id);run('plan',JSON.stringify({id:t.id,dependsOn:next}))}}/>{o.task.slice(0,40)}</label>)}</details>}
 <select disabled={!!busy} aria-label={'Status of '+t.task} value={t.status} onChange={e=>run('plan',JSON.stringify({id:t.id,status:e.target.value}))}>{['Planned','Active','Done'].map(v=><option key={v}>{v}</option>)}</select>
 <button disabled={!!busy} onClick={()=>{assign(t.task);choose(t.role);target(t.files.join('\n'))}}>Load task</button>
 <button disabled={!!busy} onClick={()=>run('plan',JSON.stringify({id:t.id,status:'Remove'}))}>Remove task</button></div>)}
 <h2>Model benchmark</h2><p>Nine short checks per verified local model. Rank by passed checks, then total time. Results stay in this project.</p>
 <button disabled={!!busy||level<2} onClick={()=>run('benchmark')}>Run benchmark</button>{' '}
 <button disabled={!!busy||level<2} onClick={()=>run('extendedBenchmark')}>Run extended benchmark</button>{' '}
 <button disabled={!!busy||level<2} onClick={()=>run('execBenchmark')}>Run executable benchmark</button>
 {s.execBenchResult&&<div><h2>Executable benchmark · {s.execBenchResult.passed}/{s.execBenchResult.total} ({s.execBenchResult.passRate}%) · {s.execBenchResult.totalMs} ms</h2>{s.execBenchResult.results.map(r=><p key={r.id}>{r.name} · {r.passed?'Passed':'Failed'} · compiled {r.compiled?'yes':'no'} · {r.ms} ms</p>)}</div>}
 {s.extendedBenchmark&&<div><h2>Extended 16-category suite ({new Date(s.extendedBenchmark.at).toLocaleString()})</h2>{s.extendedBenchmark.reports.map(r=><p key={r.model}>{r.model} · {r.score}/{r.total} ({r.passRate}%) · {r.ms} ms · {r.tokens} tokens</p>)}</div>}
 {s.benchmarked&&<p>{new Date(s.benchmarked).toLocaleString()}</p>}
 {s.benchmarks?.map(b=><div key={b.model}><h2>{b.model} · {b.score}/{b.checks.length} · {b.ms} ms</h2>
 {b.checks.map(c=><p key={c.name}>{c.name} · {c.pass?'Passed':'Failed'} · {c.tokens} output tokens</p>)}</div>)}
 {s.recommendation&&<button disabled={!!busy} onClick={()=>run('select',s.recommendation)}>Use {s.recommendation}</button>}
 </article>}
 {panel==='Quality'&&<article>
 <header><h2>Quality studio</h2><button disabled={!!busy} onClick={()=>run('quality')}>Scan project</button></header>
 {s.quality&&<><p>{s.quality.linted} JavaScript files linted · {s.quality.parsed} TypeScript or JSX files parsed / {s.quality.checked} TypeScript files type-checked ({s.quality.skipped} over limit, local snapshot only) · {s.quality.tests} test files · {s.quality.withheld} possible secrets withheld</p>
 <p>First 300 indexed files · {Object.entries(s.quality.types).map(([k,v])=>k+' '+v).join(' · ')}</p>
 <h2>{s.quality.count} findings</h2>
 {s.quality.issues.map((item,i)=><div className="event" key={i}>{item.file==='tsconfig.json'?<strong>{item.file}</strong>:<button disabled={!!busy} onClick={()=>run('read',item.file)}>{item.file}</button>}<div>{item.line}</div><div>{item.rule}</div></div>)}</>}
 <h2>TypeScript project</h2>
 <p>Check local tsconfig references and sources in a separate process. Direct dependency declarations and composite outputs are checked in memory. No scripts or disk writes. Up to 10,000 files and 64 MiB.</p>
 <button disabled={!!busy} onClick={()=>run('projectTypes')}>Check TypeScript project</button>
 {s.projectTypes&&<>
 <p>Configurations {s.projectTypes.projects} &middot; Files checked {s.projectTypes.checked} &middot; Diagnostics {s.projectTypes.count} &middot; Withheld {s.projectTypes.withheld}</p>
 {!s.projectTypes.checked&&<p>No TypeScript sources checked. Check the root tsconfig.json and its file selection.</p>}
 {s.projectTypes.withheld>0&&<p>Partial result. Some files were sensitive, oversized or unreadable.</p>}
 {s.projectTypes.count>200&&<p>Showing the first 200 diagnostics.</p>}
 {s.projectTypes.diagnostics.map((item,i)=><div className="event" key={i}><strong>{item.file}</strong><div>{item.line}</div><div>{item.code}</div></div>)}
 </>}
 <h2>Static HTML preview</h2><p>Select an HTML file to inspect desktop and narrow layouts. Scripts and external assets are blocked.</p>
 <button disabled={!!busy||!s.file?.endsWith('.html')} onClick={()=>run('preview')}>Check layout</button>
 <p>For trusted apps, test inline scripts and the first visible non-submit button at two widths. Add up to eight local assets below. Network requests stay blocked.</p>
 <label>Optional project assets<textarea value={assets} onChange={e=>setAssets(e.target.value)} placeholder="One project-relative path per line. CSS before HTML, classic JS after HTML."/></label>
 <button disabled={level<2||!!busy||!s.file?.endsWith('.html')} onClick={()=>run('interactive',assets)}>Test inline interaction</button>{' '}
 <button disabled={!!busy||!s.file?.endsWith('.html')} onClick={()=>run('visualSave')}>Save visual baseline</button>{' '}
 <button disabled={!!busy||!s.file?.endsWith('.html')} onClick={()=>run('visualCompare')}>Compare baseline</button>{' '}
 <button disabled={level<2||!!busy} onClick={()=>run(s.previewUrl?'previewStop':'previewServer')}>{s.previewUrl?'Stop preview server':'Start preview server'}</button>{' '}
 <button disabled={level!==3||!!busy||!s.file?.endsWith('.html')} onClick={()=>run('visualLoop',JSON.stringify({maxIterations:2,visionModel:visionModel||undefined}))}>Auto-remediate UI</button>
 {s.previewUrl&&<p>Local preview server: {s.previewUrl}</p>}
 {s.file?.endsWith('.html')&&!!s.localModelList?.length&&<div><label>Vision model (optional)<select value={visionModel} onChange={e=>setVisionModel(e.target.value)}><option value="">None</option>{s.localModelList.map(m=><option key={m}>{m}</option>)}</select></label>{' '}<button disabled={!!busy||!visionModel} onClick={()=>run('visionCritique',JSON.stringify({model:visionModel}))}>Run vision critique</button></div>}
 {s.visualResult?.critique&&<pre>{s.visualResult.critique.model}: {s.visualResult.critique.critique}</pre>}
 {s.visualLoopResult&&<p>Visual loop: {s.visualLoopResult.status} ({s.visualLoopResult.iterations} iteration(s))</p>}
 {s.visualResult?.results?.map(r=><p key={r.width}>{r.width} px baseline · {r.saved?'Saved':r.baselineMissing?'Missing baseline':(r.passed?'Passed':'Diff exceeded')+' ('+r.diffPercent+'%)'}</p>)}
 <details><summary>Browser journey</summary>
 <p>List up to 32 project files, starting with HTML. Use CSS selectors for up to 30 click, fill, visible, checked or text steps. Include an assertion. Use dummy values only.</p>
 <label>Journey JSON<textarea rows={6} value={journeySpec} onChange={e=>setJourneySpec(e.target.value)} placeholder='{"files":["index.html","app.js"],"steps":[{"action":"visible","selector":"main"}]}'/></label>
 <button disabled={level<2||!!busy||!journeySpec.trim()} onClick={()=>run('journey',journeySpec)}>Run journey</button>
 {s.journey?.map(r=><p key={r.width}>{r.width} px · {r.passed?'Passed '+r.steps+' steps':r.failedStep!==undefined?'Failed at step '+r.failedStep:'Failed'} · {r.blocked} blocked · {r.errors} errors{r.overflow?' · Horizontal overflow':''}</p>)}
 </details>
 {s.views&&<button disabled={!!busy||!!s.after} onClick={()=>{
  edit(('Improve this HTML. Preserve visible text. Use semantic landmarks, meaningful headings, accessible contrast, flexible widths and a viewport meta tag. Remove horizontal overflow. Include all CSS inline. No scripts. Browser findings: '+s.views!.map(v=>v.width+'px '+(v.overflow?'overflow ':'')+v.violations.map(a=>a.help).join(', ')).join(' / ')).slice(0,1000))
  pick('Chat')
 }}>Prepare design fix</button>}
 {s.views?.map(v=><div key={v.width}><h2>{v.width} px · {v.overflow?'Horizontal overflow':'Fits width'} · {v.violations.length} accessibility rules flagged</h2>
 {v.checks.map(c=><p key={c.name}>{c.name} · {c.pass?'Passed':'Failed'}</p>)}
 {v.violations.map(a=><p key={a.help}>{a.help} ({a.count})</p>)}
 <img style={{maxWidth:'100%'}} alt={'Layout at '+v.width+' pixels'} src={v.image}/></div>)}
 </article>}
 {['index','quality','projectTypes','notes','skill','mcp'].includes(busy)&&<header>{output||'Scanning project...'}<button onClick={()=>forge.run('cancel')}>Cancel scan</button></header>}
 {panel==='Memory'&&<article>
 <header><h2>Project memory</h2><button disabled={!!busy} onClick={()=>run('index')}>Reindex</button></header>
 <p>The first 500 characters of saved notes and matching symbols can accompany direct local edits. Keep secrets out.</p>
 <textarea className="notes" aria-label="Project notes" maxLength={2000} disabled={!!busy} value={notes} onChange={e=>note(e.target.value)}/>
 <button disabled={!!busy} onClick={()=>run('notes',notes)}>Save notes</button>
 {s.memoryView&&<><p>{s.memoryView.reused&&'Saved index. Reindex to include changes. '}{s.memoryView.total} indexed ({(s.memoryView.bytes/1048576).toFixed(1)} MiB) · {s.memoryView.changed} updated · {s.memoryView.removed} removed · {s.memoryView.ms} ms ({s.memoryView.reusedFiles} unchanged files reused)</p>
 {!!s.memoryView.stack?.length&&<p>Detected stack: {s.memoryView.stack.join(' · ')}</p>}
 <details><summary>Repository intelligence</summary>
 <button disabled={!!busy} onClick={()=>run('repoMap')}>Build repo map</button>
 {s.memoryView.repoMap&&<div><p>{s.memoryView.repoMap.inspected} files inspected · {s.memoryView.repoMap.endpointCount} API routes · {s.memoryView.repoMap.entityCount} DB entities · {s.memoryView.repoMap.dependencyFiles} files with deps · {s.memoryView.repoMap.testsCount} tests</p>
 {!!s.memoryView.repoMap.endpoints.length&&<pre>{s.memoryView.repoMap.endpoints.map(e=>e.method+' '+e.route+' ('+e.file+')').join('\n')}</pre>}
 {!!s.memoryView.repoMap.entities.length&&<p>Entities: {s.memoryView.repoMap.entities.map(e=>e.name).join(', ')}</p>}</div>}</details>
 <details><summary>Local MCP tools</summary>
 <p>Read indexed paths once, with approval. Shows up to 50 results. Test suggestions check adjacent .test and .spec filenames only.</p>
 <button disabled={!!busy} onClick={()=>run('mcp','folder_summary')}>Summarize folders</button>
 <button disabled={!!busy} onClick={()=>run('mcp','test_candidates')}>Find unpaired sources</button>
 <button disabled={!!busy} onClick={()=>run('mcp','test_inventory')}>List test files</button>
 {s.memoryView.report&&<pre>{s.memoryView.report}</pre>}
 <h3>External MCP registry</h3>
 {s.memoryView.mcp?.external.map(m=><div className="event" key={m.id}><b>{m.name}</b><div>{m.command} {m.args.join(' ')}</div><div><button disabled={!!busy} onClick={()=>run('mcpRegistry',JSON.stringify({op:'toggle',id:m.id,enable:!m.enabled}))}>{m.enabled?'Disable':'Enable'}</button> {m.enabled&&m.approved&&<button disabled={!!busy||level<2} onClick={()=>{setMcpServerId(m.id);run('mcpDiscover',JSON.stringify({id:m.id}))}}>Discover tools</button>} <button disabled={!!busy} onClick={()=>run('mcpRegistry',JSON.stringify({op:'remove',id:m.id}))}>Remove</button></div></div>)}
 {!!s.mcpTools?.length&&<div><h3>Discovered MCP tools</h3><label>Tool args JSON<input value={mcpToolArgs} onChange={e=>setMcpToolArgs(e.target.value)} placeholder="{}"/></label>{s.mcpTools.map(t=><div className="event" key={t.name}><b>{t.name}</b><div>{t.description}</div><button disabled={!!busy||level<2||!mcpServerId} onClick={()=>{let parsed={};try{parsed=JSON.parse(mcpToolArgs||'{}')}catch{warn('Invalid JSON');return}run('mcpCall',JSON.stringify({id:mcpServerId,tool:t.name,args:parsed}))}}>Run tool</button></div>)}</div>}
 {s.mcpCallResult&&<pre>{s.mcpCallResult.output}</pre>}
 <label>Name<input value={mcpName} onChange={e=>setMcpName(e.target.value)} placeholder="my-mcp"/></label>
 <label>Command<input value={mcpCmd} onChange={e=>setMcpCmd(e.target.value)} placeholder="node"/></label>
 <label>Args (space separated)<input value={mcpArgs} onChange={e=>setMcpArgs(e.target.value)} placeholder="server.cjs"/></label>
 <label>Description<input value={mcpDesc} onChange={e=>setMcpDesc(e.target.value)} placeholder="Local read-only tool"/></label>
 <button disabled={!!busy||!mcpName.trim()||!mcpCmd.trim()} onClick={()=>{run('mcpRegistry',JSON.stringify({op:'add',name:mcpName,command:mcpCmd,args:mcpArgs.split(/\s+/).filter(Boolean),description:mcpDesc}));setMcpName('');setMcpCmd('');setMcpArgs('');setMcpDesc('')}}>Register MCP server</button></details>
 <details><summary>Project skills ({s.memoryView.skills.filter(k=>k.enabled).length} enabled)</summary>
 <p>Import by placing SKILL.md in a project folder and reindexing. Review up to 50 indexed skills. One matching enabled skill can guide direct edits. Changes require new approval.</p>
 {s.memoryView.skills.map(k=><div className="event" key={k.file}><b>{k.file}</b>
 {k.invalid?<p>Unsupported format. See WINDOWS.md for the required fields.</p>:<>
 <h3>{k.name}</h3><p>{k.description}</p><pre>{k.body}</pre>
 <button disabled={!!busy} onClick={()=>run('skill',JSON.stringify({file:k.file,stamp:k.stamp,enable:!k.enabled}))}>{k.enabled?'Disable':'Enable'} {k.name}</button></>}</div>)}</details>
 <details><summary>Structured project memory</summary>
 <p>Short project facts (up to 400 characters each). Objectives, stack and standards accompany direct local edits. Keep secrets out.</p>
 {(['objectives','stack','architecture','standards','apiContracts','knownDefects','techDebt','deploymentStatus'] as const).map(k=><label key={k}>{k}<input maxLength={400} disabled={!!busy} value={meta[k]||''} onChange={e=>setMeta({...meta,[k]:e.target.value})}/></label>)}
 <button disabled={!!busy} onClick={()=>run('memoryMeta',JSON.stringify(meta))}>Save structured memory</button></details>
 <input maxLength={300} placeholder="Find files or symbols" aria-label="Find files or symbols" value={query} onChange={e=>search(e.target.value)}/>
 <button disabled={!!busy||!query.trim()||query.length>300} onClick={()=>run('related',query)}>Search by meaning</button>
 <button disabled={!!busy||!query.trim()||query.length>300} onClick={()=>run('localRank',query)}>Rank locally</button>
 <button disabled={!!busy||!query.trim()||query.length>300} onClick={()=>run('embedSearch',query)}>Vector search</button>
 <button disabled={!!busy} onClick={()=>run('embedSync')}>Sync vectors</button>
 <button disabled={!!busy||!query.trim()} onClick={()=>run('findDef',query)}>Go to definition</button>
 <button disabled={!!busy||!query.trim()} onClick={()=>run('findRefs',query)}>Find references</button>
 <button disabled={!!busy||!query.trim()||query.length>200||!s.root} onClick={()=>{if(!s.root)return;warn('');forge.searchContent(s.root,query).then(setContentHits).catch(e=>warn(String(e)))}}>Search content</button>
 {busy==='related'&&<button onClick={()=>forge.run('cancel')}>Cancel search</button>}
 {s.embedResults?.sync&&<p>Vectors synced: {s.embedResults.sync.total} total ({s.embedResults.sync.updated} updated · {s.embedResults.sync.engine})</p>}
 {!!s.embedResults?.matches.length&&<div><h2>Vector matches</h2>{s.embedResults.matches.map(m=><div className="event" key={m.file}><button disabled={!!busy} onClick={()=>run('read',m.file)}>{m.file}</button><div>Similarity {m.score}</div></div>)}</div>}
 {!!s.astResults?.defs.length&&<div><h2>Definitions</h2>{s.astResults.defs.map((d,i)=><div className="event" key={i}><button disabled={!!busy} onClick={()=>run('read',d.file)}>{d.file}:{d.line}</button><div>{d.kind} {d.name}</div></div>)}</div>}
 {!!s.astResults?.refs.length&&<div><h2>References</h2>{s.astResults.refs.map((r,i)=><div className="event" key={i}><button disabled={!!busy} onClick={()=>run('read',r.file)}>{r.file}:{r.line}</button><div>{r.text}</div></div>)}</div>}
 {s.memoryView?.localMatches&&<div><h2>Local BM25 matches</h2>{s.memoryView.localMatches.map(m=><div className="event" key={m.file}><button disabled={!!busy} onClick={()=>run('read',m.file)}>{m.file}</button><div>Score {m.score}</div><div>{m.outline}</div></div>)}</div>}
 {contentHits&&<div><h2>Content matches ({contentHits.matches.length}{contentHits.capped?'+':''} across {contentHits.scanned} files)</h2>
 {!contentHits.matches.length&&<p>No content matches found.</p>}
 {contentHits.matches.map((h,i)=><div className="event" key={i}><button disabled={!!busy} onClick={()=>run('read',h.file)}>{h.file}:{h.line}</button><div>{h.snippet}</div></div>)}</div>}
 <p>Query terms shortlist across the index. Local Qwen ranks up to 40 indexed paths and symbols within a 3 KB limit.</p>
 {s.memoryView.related?.query===query&&<div><h2>Related files · {s.memoryView.related.searched} searched</h2>
 {!s.memoryView.related.matches.length&&<p>No related files found.</p>}
 {s.memoryView.related.matches.map(file=><button key={file} disabled={!!busy} onClick={()=>run('read',file)}>{file}</button>)}</div>}
 <h2>Text matches</h2>
 {(query?matches:s.memoryView.files).map(r=><div className="event" key={r.file}><button disabled={!!busy} onClick={()=>run('read',r.file)}>{r.file}</button><div>{r.outline}</div></div>)}</>}
 {s.context&&<p>Last direct edit · {s.context.length} related outlines · {s.cachedTokens||0} tokens reused from cache · {s.excludedBytes} bytes of other source files excluded</p>}
 </article>}
 {panel==='Security'&&<article>
 <header><h2>Security studio</h2><button disabled={!!busy} onClick={()=>run('securityScan')}>Run security audit</button></header>
 <label>Data-sharing policy <select aria-label="Data-sharing policy" disabled={!!busy||!s.root} value={s.dataPolicy||'Local Only'} onChange={e=>run('dataPolicy',e.target.value)}>{(s.dataPolicies||['Local Only']).map(p=><option key={p}>{p}</option>)}</select></label>
 <p>Restricted Corporate Project blocks all cloud requests including standalone questions. Local coding always remains local.</p>
 {s.securityReport&&<><p>{s.securityReport.scanned} scanned · {s.securityReport.withheld} possible secrets withheld · {s.securityReport.summary.high} high · {s.securityReport.summary.medium} medium · {s.securityReport.summary.low} low</p>
 {s.securityReport.findings.map((f,i)=><div className="event" key={i}><b>{f.file}{f.line?':'+f.line:''}</b><div>{f.severity} · {f.id}</div><div>{f.message}</div></div>)}</>}
 <h2>External scanners</h2>
 {s.scanners?.map(sc=><div className="event" key={sc.id}><b>{sc.name}</b><div>{sc.available?'Installed':'Not installed'}</div><div>{sc.purpose} {sc.available&&<button disabled={!!busy||level<2} onClick={()=>run('externalScan',sc.id)}>Run {sc.name}</button>}</div></div>)}
 {s.externalScan&&<pre>{s.externalScan.id} · {s.externalScan.ok?'ok':'exit '+(s.externalScan.code||'')}{'\n'+s.externalScan.output}</pre>}
 </article>}
 {panel==='Projects'&&<article>
 <header><h2>Projects dashboard</h2><button disabled={!!busy} onClick={()=>run('projects')}>Refresh projects</button></header>
 {s.projects?.map(p=><div className="event" key={p.root}><div><b>{p.name}</b><br/><small>{p.root}</small></div><div>{p.permission} · {p.mode}<br/>{p.tasks.planned} planned · {p.tasks.active} active · {p.tasks.done} done · {p.pending} pending</div><div>{p.attempts} attempts · {p.tokens} tokens<br/><button disabled={!!busy} onClick={()=>run('openRecent',p.root)}>Open</button></div></div>)}
 </article>}
 {panel==='Models'&&<Hub s={s} busy={!!busy} run={run} level={level}/>}
 {panel==='Git'&&<article>
 <header><h2>Working tree</h2><div><button disabled={!!busy||level<2} onClick={()=>run('git')}>Refresh Git</button>{' '}<button disabled={!!busy||level<2} onClick={()=>run('stash')}>Stash</button>{' '}<button disabled={!!busy||level<2} onClick={()=>run('stashPop')}>Pop stash</button>{' '}<button disabled={!!busy||level<2||!!s.isolated} onClick={()=>run('push')}>Push</button></div></header>
 {s.git&&<><pre>{s.git.status}</pre>
 {!!s.git.conflicts?.length&&<p role="alert">Merge conflicts: {s.git.conflicts.join(', ')}</p>}
 {!!s.git.worktrees?.length&&<details><summary>Worktrees ({s.git.worktrees.length})</summary>{s.git.worktrees.map(w=><p key={w}>{w}</p>)}</details>}
 <details><summary>Branches ({s.git.branch||'detached'})</summary>
 {s.git.branches?.map(b=><button key={b} disabled={!!busy||level<2||b===s.git!.branch} onClick={()=>run('branch',JSON.stringify({name:b,create:false}))}>{b}{b===s.git!.branch?' (current)':''}</button>)}
 <div><input aria-label="New branch name" placeholder="New branch name" maxLength={64} value={branchName} onChange={e=>setBranchName(e.target.value)}/>
 <button disabled={!!busy||level<2||!branchName.trim()} onClick={()=>{const name=branchName.trim();setBranchName('');run('branch',JSON.stringify({name,create:true}))}}>Create branch</button></div></details>
 {s.file&&<><h2>{s.file}</h2><pre>{s.git.changes||'No unstaged diff for tracked content.'}</pre>
 <button disabled={!!busy||!!s.git.staged||level<2} onClick={()=>run('stage')}>Stage file</button>
 {s.git.staged&&<><h2>Staged changes</h2><pre>{s.git.staged}</pre>
 <button disabled={!!busy||level<2} onClick={()=>run('unstage')}>Unstage file</button>
 <input aria-label="Commit message" placeholder="Commit message" maxLength={120} value={message} onChange={e=>setMessage(e.target.value)}/>
 <button disabled={!!busy||level<2||!message.trim()} onClick={()=>run('commit',message)}>Commit locally</button></>}</>}
 <h2>Recent commits</h2><pre>{s.git.log||'No commits yet'}</pre></>}</article>}
 {panel==='System'&&s.diagnostics&&<article>
 <header><h2>Diagnostics</h2><button disabled={!!busy} onClick={()=>run('diagnostics')}>Check system</button></header>
 <p>AbhiForge {s.diagnostics.version} · {s.diagnostics.packaged?'Packaged':'Development'} · Windows {s.diagnostics.platform}</p>
 <p>SQLite {s.diagnostics.sqlite} · {s.diagnostics.ram} MiB available · Main process {s.diagnostics.rss} MiB · Uptime {s.diagnostics.uptime}s</p>
 <h2>Encrypted history backups</h2>
 <p>Includes project notes, conversation, proposals and edit checkpoints. Source files and credentials are excluded from the backup scope. Use the same Windows account to recover.</p>
 <button disabled={!!busy} onClick={()=>run('backup')}>Back up history</button>{' '}
 <button disabled={!!busy} onClick={()=>run('exportDiagnostics')}>Export diagnostics</button>{' '}
 <button disabled={!!busy} onClick={()=>run('encryptDb')}>Encrypt notes at rest</button>{' '}
 <button disabled={!!busy} onClick={()=>run('perfCheck')}>Measure performance</button>{' '}
 <button disabled={!!busy} onClick={()=>run('checkUpdates')}>Check signed updates</button>{' '}
 <button disabled={!!busy} onClick={()=>run('stageUpdate')}>Stage signed update</button>{' '}
 <button disabled={!!busy} onClick={()=>run('createRollback')}>Create rollback point</button>
 {s.updateCheck&&<p>{s.updateCheck.configured?(s.updateCheck.eligible?'Verified update available: '+s.updateCheck.version:'Up to date'):s.updateCheck.reason}</p>}
 {s.stagedUpdate&&<p>{s.stagedUpdate.staged?<>Staged {s.stagedUpdate.version} ({s.stagedUpdate.size} bytes) <button disabled={!!busy} onClick={()=>run('installUpdate',s.stagedUpdate!.path)}>Install verified update</button></>:(s.stagedUpdate.reason||'No update staged')}</p>}
 {!!s.rollbackSnapshots?.length&&<div><h3>Rollback points</h3>{s.rollbackSnapshots.map(r=><div className="event" key={r.id}><div>{r.version} · {r.reason}</div><div>{r.intact?'Integrity OK':'Corrupt'} · {new Date(r.createdAt).toLocaleString()}</div><button disabled={!!busy||!r.intact} onClick={()=>run('restoreRollback',r.id)}>Rollback profile</button></div>)}</div>}
 {s.perfReport&&<p>RSS {s.perfReport.rssMiB} MiB · Heap {s.perfReport.heapUsedMiB} MiB · SQLite {s.perfReport.sqliteCheckMs} ms{s.perfReport.vectorQueryMs!==null?' · Vectors '+s.perfReport.vectorQueryMs+' ms':''}{s.perfReport.indexFilesPerSec?' · Index '+s.perfReport.indexFilesPerSec+' files/s':''}</p>}
 {s.encryptionCount!==undefined&&<p>Encrypted {s.encryptionCount} record(s) with safeStorage.</p>}
 {s.exportedDiagnostics&&<p>Saved to {s.exportedDiagnostics}</p>}
 <p>Local backups across projects. Only a matching project can be restored.</p>
 {s.diagnostics.backups.map(id=><div key={id} className="event"><div>{new Date(Number(id.slice(0,13))).toLocaleString()}</div><div>{id.slice(14,22)}</div>
 <button disabled={!!busy} onClick={()=>run('recover',id)}>Recover history</button></div>)}
 </article>}
 {panel==='Activity'&&<article><h2>Recent project activity</h2><p>Latest 100 actions · Local time</p>
 <input aria-label="Filter activity" placeholder="Filter by action or outcome" value={auditFilter} onChange={e=>setAuditFilter(e.target.value)}/>
 {s.audit?.filter(r=>!auditFilter||(r.action+' '+r.outcome).toLowerCase().includes(auditFilter.toLowerCase())).map(row=><div key={row.id} className="event"><time>{new Date(row.at).toLocaleString()}</time><b>{row.action}</b><div>{row.outcome}</div></div>)}</article>}
 {panel==='Chat'&&<><article>
 {!s.file?<><h2 className="welcome">{s.root?'Choose a source file':'Open a project to begin'}</h2><p>Review a local edit, apply it with approval, then run Node tests.</p>
 {!s.root&&!!s.recentProjects?.length&&<details open><summary>Recent projects</summary>{s.recentProjects.map(p=><button key={p.root} disabled={!!busy} onClick={()=>run('openRecent',p.root)}>{p.name}</button>)}</details>}</>:<details open={!s.messages.length}><summary>Source · {s.file}</summary><pre>{s.before}</pre></details>}
 {s.interruptedRun&&<div role="status">Interrupted agent run: {s.interruptedRun.goal.slice(0,80)} (step {s.interruptedRun.step}/{s.interruptedRun.maxSteps}) <button disabled={!!busy||level!==3} onClick={()=>run('resumeRun',s.interruptedRun!.id)}>Resume run</button> <button disabled={!!busy} onClick={()=>run('dismissRun',s.interruptedRun!.id)}>Dismiss</button></div>}
 {s.messages.map((m,i)=><div key={i}><h2>{m.role}</h2><pre>{m.text}</pre></div>)}
 {s.agentResult&&<div role="status">Agent loop {s.agentResult.status} ({s.agentResult.steps} steps){s.agentResult.proposals.length?' · Staged: '+s.agentResult.proposals.join(', '):''}{s.agentResult.summary?' · '+s.agentResult.summary:s.agentResult.reason?' · '+s.agentResult.reason:''}</div>}
 {busy==='generate'&&<pre>{output||'Generating locally…'}</pre>}
 {s.after&&<><h2>Review changes · {s.file}</h2><pre>{reviewDiff(s.before!,s.after).map((d,i)=><div key={i} className={d.added?'add':d.removed?'del':''}>{d.added?'+ ':d.removed?'− ':'  '}{d.value}</div>)}</pre>
 <button className="primary" disabled={!!busy||level<1} onClick={()=>run('apply')}>Apply changes</button>{' '}
 <button disabled={!!busy} onClick={()=>run('discard')}>Discard proposal</button></>}
 {s.checkpoint&&!s.after&&<details>
 <summary>Checkpoint · {s.checkpoint.head?.slice(0,8)||'Local'} </summary>
 <p>Review the previous version of {s.file} before restoring.</p>
 <pre>{reviewDiff(s.checkpoint.replacement,s.checkpoint.original).map((d,i)=><div key={i} className={d.added?'add':d.removed?'del':''}>{d.added?'+ ':d.removed?'− ':'  '}{d.value}</div>)}</pre>
 <button type="button" disabled={!!busy||level<1} onClick={()=>run('restore',s.checkpoint!.id)}>Restore checkpoint</button>
 </details>}
 <div ref={end}/></article>
 <form onSubmit={e=>{e.preventDefault();if(!busy&&!s.after&&s.model&&s.file&&draft.trim())run('generate',{prompt:draft,model:s.model})}}>
 <div role="status">{error||busy&&busy!=='generate'&&'Working…'||s.status} {s.tokens&&' · '+s.tokens+' output tokens'}</div>
 <Label htmlFor="prompt">Development instruction</Label>
 <textarea id="prompt" maxLength={1000} value={draft} onChange={e=>edit(e.target.value)} placeholder="Name the JS, TS or Python declaration to edit, or use @lines 1-20…" onKeyDown={e=>{if(e.ctrlKey&&e.key==='Enter')e.currentTarget.form?.requestSubmit()}}/>
 <header><select aria-label="Local model" disabled={!s.root||!!busy||!s.models?.length} value={s.model||''} onChange={e=>run('select',e.target.value)}>
 {!s.model&&<option value="" disabled>Choose local model</option>}
 {s.models?.map(m=><option key={m}>{m}</option>)}</select>
 <select aria-label="Development mode" disabled={!s.root||!!busy} value={s.mode||'BUILD'} onChange={e=>run('mode',e.target.value)}>{(s.modes||[{id:'BUILD',label:'BUILD',writes:true}]).map(m=><option key={m.id} value={m.id}>{m.label}</option>)}</select>
 <button type="button" disabled={!s.root||!!busy||(s.messages?.length||0)<7} onClick={()=>run('compact')}>Compact</button>
 {level===3&&!busy&&<button type="button" disabled={!draft.trim()||!s.file||!!s.after||s.model!=='qwen2.5-coder:14b'} onClick={()=>run('propose',draft)}>OpenCode edit</button>}
 {level===3&&!busy&&<button type="button" disabled={!draft.trim()||!s.root||s.model!=='qwen2.5-coder:14b'} onClick={()=>run('agentLoop',JSON.stringify({goal:draft,maxSteps:5}))}>Run agent loop</button>}
 {busy==='apply'||busy==='repair'||busy==='generate'||busy==='review'||busy==='propose'?<button type="button" onClick={()=>forge.run('cancel')}>Cancel</button>:<button className="primary" disabled={!s.file||!!s.after||!!busy||!s.model||!draft.trim()}>Generate edit</button>}</header>
 {s.templates&&s.root&&<select aria-label="Prompt templates" value="" disabled={!!busy} onChange={e=>{const t=s.templates!.find(x=>x.id===e.target.value);if(t){edit(t.text);run('mode',t.mode)}}}><option value="">Insert prompt template…</option>{s.templates.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select>}</form></>}
 </section></main>
}
createRoot(document.getElementById('root')!).render(<App/>)
