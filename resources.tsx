import {useState} from 'react'
export type Resources={
 inventory?:{name:string,bytes:number,format?:string,context?:number,vram:number,eligible:boolean}[]
 usage?:{model:string,requests:number,completed:number,input:number|null,output:number|null,latency:number}[]
 routing?:string
 gateway?:{enabled:boolean,status:string,total?:number,available?:number,verifiedAt?:number,entries?:{name:string,available:boolean,context:number}[]}
}
const explanation:Record<string,string>={
 Adaptive:'Use the best passing local benchmark result, breaking ties by time. Without results the selected local model is used.',
 Manual:'Only the selected local model can run.',
 Fallback:'Try the selected model first and another verified local model on a retryable server failure.',
 Quality:'Prefer Qwen Coder for coding work, then Llama if unavailable.',
 Fast:'Prefer smaller Llama, then Qwen if unavailable.'
}
export function Hub({s,busy,run,level}:{s:Resources,busy:boolean,run:(a:string,v?:string)=>void,level:number}){
 const [filter,set]=useState('')
 const entries=s.gateway?.entries?.filter(m=>m.name.toLowerCase().includes(filter.toLowerCase()))||[]
 return <article>
 <header><h2>Free AI Resource Hub</h2><button disabled={busy} onClick={()=>run('resources')}>Scan Ollama</button></header>
 <p>Zero cost · Only verified local models can receive prompts.</p>
 <label>Generation routing <select aria-label="Generation routing" value={s.routing||'Manual'} disabled={busy} onChange={e=>run('route',e.target.value)}>{Object.keys(explanation).map(p=><option key={p}>{p}</option>)}</select></label>
 <p>{explanation[s.routing||'Manual']} Choosing a model in Chat switches to Manual.</p>
 <h2>Direct Ollama usage · This project</h2>
 <p>Token counts come from completed generations. OpenCode usage is excluded.</p>
 {!s.usage?.length&&<p>No direct generations recorded.</p>}
 {s.usage?.map(u=><div className="event" key={u.model}><b>{u.model}</b><div>{u.completed}/{u.requests} completed</div><div>{u.input??'—'} in · {u.output??'—'} out · {u.latency} ms average</div></div>)}
 <h2>Installed models</h2>
 {s.inventory?.map(m=><div className="event" key={m.name}><div><b>{m.name}</b><br/>{m.format} · {(m.bytes/1e9).toFixed(2)} GB</div><div>{m.eligible?'Verified':'Disabled'}</div>
 <div>{Math.round(m.vram/1048576)} MiB VRAM {m.eligible&&<button disabled={busy||level<2} onClick={()=>run(m.vram?'unload':'load',m.name)}>{m.vram?'Unload':'Load'} {m.name}</button>}</div></div>)}
 <h2>FreeLLMAPI · {s.gateway?.status}</h2>
 <p>Discovery only. Pricing, quota and reset are unknown. All gateway routes are blocked.</p>
 {s.gateway?.verifiedAt&&<><p>Last catalog check {new Date(s.gateway.verifiedAt).toLocaleString()}</p>
 <input aria-label="Search catalog" placeholder="Search catalog" value={filter} onChange={e=>set(e.target.value)}/>
 <p>{entries.length} matching · showing up to 50</p>
 {entries.slice(0,50).map((m,i)=><div key={i} className="event"><b>{m.name}</b><div>{m.available?'Listed ready':'Unavailable'}</div><div>Context {m.context||'unknown'}</div></div>)}</>}
 </article>
}
