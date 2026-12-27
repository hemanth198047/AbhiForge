import {useEffect,useState,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {Root as Label} from '@radix-ui/react-label'
import {diffLines} from 'diff'
type State={folder?:string,folders?:string[],checkpoint?:{id:number,head:string|null,original:string,replacement:string},root?:string,files:string[],file?:string,before?:string,after?:string,models?:string[],model?:string,gateway?:{enabled:boolean,status:string,total?:number,available?:number},status?:string,tokens?:number,messages:{role:string,text:string}[]}
declare const forge:{run:(a:string,v?:number|string|{prompt:string,model:string})=>Promise<State>,stream:(fn:(s:string)=>void)=>void}
function App(){
 const [s,set]=useState<State>({files:[],messages:[]})
 const [busy,wait]=useState(''),[error,warn]=useState(''),[draft,edit]=useState(''),[output,show]=useState('')
 const end=useRef<HTMLDivElement>(null)
 const relative=(name:string)=>s.folder?s.folder+'/'+name:name
 async function run(a:string,v?:number|string|{prompt:string,model:string}){
 wait(a);warn('');show('')
 try{const next=await forge.run(a,v);set(next);if((a==='generate'&&next.status==='Review required')||a==='open')edit('')}
 catch(e){warn(String(e))}
 finally{wait('');show('')}
 }
 useEffect(()=>{forge.stream(show);run('refresh')},[])
 useEffect(()=>{end.current?.scrollIntoView()},[output,s.messages.length])
 return <main>
 <aside><h1><span>AF</span> AbhiForge</h1>
 <button disabled={!!busy} onClick={()=>run('open')}>Open project</button>
 <h2>Project files</h2>
 <small>UTF-8 · up to 6 KB</small>
 <nav aria-label="Project explorer">
 {s.folder&&<button disabled={!!busy} onClick={()=>run('folder',s.folder!.split('/').slice(0,-1).join('/'))}>↑ {s.folder}</button>}
 {s.folders?.map(f=><button key={f} disabled={!!busy} onClick={()=>run('folder',relative(f))}>{f}/</button>)}
 {s.files.map(f=><button key={f} aria-pressed={s.file===relative(f)} disabled={!!busy} onClick={()=>run('read',relative(f))}>{f}</button>)}</nav>
 <footer><b>Zero cost · Local only</b><div className="gateway">FreeLLMAPI · {s.gateway?.status}
 {s.gateway?.total!==undefined&&<div>{s.gateway.available} of {s.gateway.total} available<br/>Cloud inference disabled</div>}
 <button disabled={!!busy} onClick={()=>run(s.gateway?.enabled?'disconnect':'connect')}>{s.gateway?.enabled?'Disconnect':'Connect FreeLLMAPI'}</button></div>
 <button disabled={!!busy} onClick={()=>run('refresh')}>Refresh connections</button></footer></aside>
 <section><header><div><b>{s.root?.split('\\').pop()||'Workspace'}</b> / {s.file||'Overview'}</div>
 <button disabled={!s.file||!!busy||!!s.after||s.model!=='qwen2.5-coder:14b'} onClick={()=>run('review')}>Review with OpenCode</button>
 <button disabled={!s.root||!!busy} onClick={()=>run('test')}>Run tests</button></header>
 <article>
 {!s.file?<><h2 className="welcome">{s.root?'Choose a source file':'Open a project to begin'}</h2><p>Review a local edit, apply it with approval, then run Node tests.</p></>:<details open={!s.messages.length}><summary>Source · {s.file}</summary><pre>{s.before}</pre></details>}
 {s.messages.map((m,i)=><div key={i}><h2>{m.role}</h2><pre>{m.text}</pre></div>)}
 {busy==='generate'&&<pre>{output||'Generating locally…'}</pre>}
 {s.after&&<><h2>Review changes · {s.file}</h2><pre>{diffLines(s.before!,s.after).map((d,i)=><div key={i} className={d.added?'add':d.removed?'del':''}>{d.added?'+ ':d.removed?'− ':'  '}{d.value}</div>)}</pre>
 <button className="primary" disabled={!!busy} onClick={()=>run('apply')}>Apply changes</button>{' '}
 <button disabled={!!busy} onClick={()=>run('discard')}>Discard proposal</button></>}
 {s.checkpoint&&!s.after&&<details>
 <summary>Checkpoint · {s.checkpoint.head?.slice(0,8)||'Local'} </summary>
 <p>Review the previous version of {s.file} before restoring.</p>
 <pre>{diffLines(s.checkpoint.replacement,s.checkpoint.original).map((d,i)=><div key={i} className={d.added?'add':d.removed?'del':''}>{d.added?'+ ':d.removed?'− ':'  '}{d.value}</div>)}</pre>
 <button type="button" disabled={!!busy} onClick={()=>run('restore',s.checkpoint!.id)}>Restore checkpoint</button>
 </details>}
 <div ref={end}/></article>
 <form onSubmit={e=>{e.preventDefault();if(!busy&&s.model&&s.file&&draft.trim())run('generate',{prompt:draft,model:s.model})}}>
 <div role="status">{error||busy&&busy!=='generate'&&'Working…'||s.status} {s.tokens&&' · '+s.tokens+' output tokens'}</div>
 <Label htmlFor="prompt">Development instruction</Label>
 <textarea id="prompt" maxLength={1000} value={draft} onChange={e=>edit(e.target.value)} placeholder="Describe the change to this file…" onKeyDown={e=>{if(e.ctrlKey&&e.key==='Enter')e.currentTarget.form?.requestSubmit()}}/>
 <header><select aria-label="Local model" disabled={!s.root||!!busy||!s.models?.length} value={s.model||''} onChange={e=>run('select',e.target.value)}>
 {!s.model&&<option value="" disabled>Choose local model</option>}
 {s.models?.map(m=><option key={m}>{m}</option>)}</select>
 {busy==='generate'||busy==='review'?<button type="button" onClick={()=>forge.run('cancel')}>Cancel</button>:<button className="primary" disabled={!s.file||!!busy||!s.model||!draft.trim()}>Generate edit</button>}</header></form>
 </section></main>
}
createRoot(document.getElementById('root')!).render(<App/>)
