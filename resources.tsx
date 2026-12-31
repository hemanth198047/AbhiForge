import {useState} from 'react'
export type Resources={
 isolated?:boolean
 freeResult?:{model:string,answer?:string,minute?:Allowance,daily?:Allowance}
 budget?:{attempts:number,tokens:number,limit:number,reset:number}
 inventory?:{name:string,bytes:number,format?:string,context?:number,vram:number,eligible:boolean}[]
 hardware?:{totalRamMiB:number,freeRamMiB:number,cpuCount:number,cpuModel:string,freeDiskGiB:number|null,gpu:{name:string,totalMiB:number,freeMiB:number}|null,recommendation:string}|null
 usage?:{model:string,requests:number,completed:number,input:number|null,output:number|null,latency:number}[]
 routing?:string
 routeReason?:string
 profiles?:string[]
 profileDescriptions?:Record<string,string>
 providerCatalog?:{id:string,name:string,status:string,cost:string,url:string,docs:string,auth:string,retention:string,commercial:string,confidence:string}[]
 recommendedModels?:{name:string,sizeGB:number,vramGB:number,role:string,license:string,verified:boolean}[]
 tokenSavings?:{cachedTokens:number,fromExcluded:number,fromCompacted:number,totalEstimated:number}
 numCtx?:number
 numPredict?:number
 userPins?:{name:string,digest:string,approved_at:number}[]
 providers?:{id:string,name:string,defaultBase:string,baseUrl:string,local:boolean,requiresKey:boolean,configured:boolean,savedAt:number|null}[]
 providerProbeResult?:{ok:boolean,provider:string,status:number,models:string[],error?:string}
 providerAnswer?:{provider:string,model:string,text:string}
 gateway?:{enabled:boolean,status:string,total?:number,available?:number,verifiedAt?:number,entries?:{name:string,available:boolean,context:number}[]}
}
type Allowance={limit:number,remaining:number,reset:number|null}
const explanation:Record<string,string>={
 Adaptive:'Use the best passing local benchmark result, breaking ties by time. Without results the selected local model is used.',
 Manual:'Only the selected local model can run.',
 Fallback:'Try the selected model first and another verified local model on a retryable server failure.',
 Quality:'Prefer Qwen Coder for coding work, then Llama if unavailable.',
 Fast:'Prefer smaller Llama, then Qwen if unavailable.'
}
export function Hub({s,busy,run,level}:{s:Resources,busy:boolean,run:(a:string,v?:string)=>void,level:number}){
 const [limit,setLimit]=useState('')
 const [filter,set]=useState('')
 const [question,ask]=useState('')
 const [pullName,setPullName]=useState('')
 const [ctxLimit,setCtxLimit]=useState(String(s.numCtx||4096))
 const [predLimit,setPredLimit]=useState(String(s.numPredict||1600))
 const [provId,setProvId]=useState('openai-compatible')
 const [provKey,setProvKey]=useState('')
 const [provBase,setProvBase]=useState('')
 const entries=s.gateway?.entries?.filter(m=>m.name.toLowerCase().includes(filter.toLowerCase()))||[]
 return <article>
 <header><h2>Free AI Resource Hub</h2><button disabled={busy} onClick={()=>run('resources')}>Scan Ollama</button></header>
 <h2>Provider setup</h2>
 <ol><li>{s.inventory===null?'Start Ollama on localhost port 11434, then scan again.':s.inventory?'Ollama responded.':'Scan Ollama to check the local service.'}</li>
 <li>{s.inventory?.some(m=>m.eligible)?'Verified locally: '+s.inventory.filter(m=>m.eligible).map(m=>m.name).join(', '):'Check that qwen2.5-coder:14b or llama3.2:1b is installed with the expected digest. Remote models cannot run.'}</li>
 <li>Routing policies apply to local coding. Connect FreeLLMAPI in the sidebar for optional, separately approved questions.</li></ol>
 {s.budget&&<><h2>Daily project budget</h2>
 <p>{s.budget.attempts} attempts · {s.budget.tokens} reported tokens · {s.budget.limit?Math.max(0,s.budget.limit-s.budget.attempts)+' attempts left':'Unlimited attempts'}</p>
 <p>Resets {new Date(s.budget.reset).toLocaleString()}. Each local generation counts, including OpenCode requests, retries and failures. Cache hits and model loading are excluded.</p>
 <label>Daily attempt limit <input aria-label="Daily attempt limit" type="number" min="0" max="100000" placeholder={String(s.budget.limit)} value={limit} onChange={e=>setLimit(e.target.value)}/></label>
 <button disabled={busy||!limit} onClick={()=>run('budget',limit)}>Set limit</button> <small>0 disables the limit.</small></>}
 <label>Generation routing <select aria-label="Generation routing" value={s.routing||'Manual'} disabled={busy} onChange={e=>run('route',e.target.value)}>{(s.profiles||Object.keys(explanation)).map(p=><option key={p}>{p}</option>)}</select></label>
 <p>{(s.profileDescriptions?.[s.routing||'Manual']||explanation[s.routing||'Manual'])} {s.routeReason&&('('+s.routeReason+') ')}Choosing a model in Chat switches to Manual.</p>
 {s.tokenSavings&&<p>Token control · {s.tokenSavings.totalEstimated} est. saved ({s.tokenSavings.cachedTokens} cache · {s.tokenSavings.fromExcluded} excluded files · {s.tokenSavings.fromCompacted} compaction)</p>}
 <h2>Local Ollama usage · This project</h2>
 <p>Token totals include only usage reported by the local model.</p>
 {!s.usage?.length&&<p>No local generations recorded.</p>}
 {s.usage?.map(u=><div className="event" key={u.model}><b>{u.model}</b><div>{u.completed}/{u.requests} completed</div><div>{u.input??'—'} in · {u.output??'—'} out · {u.latency} ms average</div></div>)}
 <h2>Installed models</h2>
 {s.hardware&&<p>Hardware · {s.hardware.gpu?s.hardware.gpu.name+' ('+s.hardware.gpu.freeMiB+'/'+s.hardware.gpu.totalMiB+' MiB VRAM free)':'No NVIDIA GPU detected'} · {s.hardware.freeRamMiB}/{s.hardware.totalRamMiB} MiB RAM · {s.hardware.cpuCount} CPUs{s.hardware.freeDiskGiB!==null?' · '+s.hardware.freeDiskGiB+' GiB disk free':''} · {s.hardware.recommendation}</p>}
 {s.inventory?.map(m=><div className="event" key={m.name}><div><b>{m.name}</b><br/>{m.format} · {(m.bytes/1e9).toFixed(2)} GB</div><div>{m.eligible?'Verified':'Disabled'}</div>
 <div>{Math.round(m.vram/1048576)} MiB VRAM {m.eligible&&<button disabled={busy||level<2} onClick={()=>run(m.vram?'unload':'load',m.name)}>{m.vram?'Unload':'Load'} {m.name}</button>}</div></div>)}
 {s.recommendedModels&&<details><summary>Recommended local models ({s.recommendedModels.length})</summary>{s.recommendedModels.map(m=><div className="event" key={m.name}><b>{m.name}</b><div>{m.sizeGB} GB · {m.vramGB} GB VRAM · {m.verified?'Pinned':'Candidate'}</div><div>{m.role} · {m.license}</div></div>)}</details>}
 <details><summary>Local model download &amp; context limits</summary>
 <label>Ollama model tag<input value={pullName} onChange={e=>setPullName(e.target.value)} placeholder="qwen2.5-coder:7b"/></label>
 <button disabled={busy||level<2||!pullName.trim()} onClick={()=>{run('pullModel',pullName.trim());setPullName('')}}>Pull &amp; pin local model</button>
 <label>Context tokens (num_ctx)<input type="number" min="2048" max="16384" value={ctxLimit} onChange={e=>setCtxLimit(e.target.value)}/></label>
 <label>Max output tokens (num_predict)<input type="number" min="256" max="4096" value={predLimit} onChange={e=>setPredLimit(e.target.value)}/></label>
 <button disabled={busy} onClick={()=>run('modelLimits',JSON.stringify({numCtx:Number(ctxLimit),numPredict:Number(predLimit)}))}>Save limits</button>
 {!!s.userPins?.length&&<div><small>User-pinned digests: {s.userPins.map(p=>p.name).join(', ')}</small></div>}</details>
 <details><summary>Provider onboarding &amp; encrypted credential vault</summary>
 <p>Keys are encrypted with Windows DPAPI (safeStorage) in credentials.vault, never in project files or SQLite.</p>
 <label>Provider<select value={provId} onChange={e=>setProvId(e.target.value)}>{(s.providers||[]).map(p=><option key={p.id} value={p.id}>{p.name}{p.configured?' (configured)':''}</option>)}</select></label>
 <label>API key<input type="password" value={provKey} onChange={e=>setProvKey(e.target.value)} placeholder="Stored encrypted locally"/></label>
 <label>Custom base URL (optional)<input value={provBase} onChange={e=>setProvBase(e.target.value)} placeholder="http://127.0.0.1:1234/v1"/></label>
 <button disabled={busy||!provKey.trim()} onClick={()=>{run('providerSave',JSON.stringify({id:provId,key:provKey,baseUrl:provBase}));setProvKey('')}}>Save key</button>{' '}
 <button disabled={busy} onClick={()=>run('providerProbe',provId)}>Test endpoint</button>{' '}
 <button disabled={busy} onClick={()=>run('providerRemove',provId)}>Remove key</button>
 {s.providerProbeResult&&<p>{s.providerProbeResult.provider}: {s.providerProbeResult.ok?'OK ('+s.providerProbeResult.models.length+' models)':'Failed (HTTP '+s.providerProbeResult.status+')'}</p>}</details>
 {s.providerCatalog&&<details><summary>Provider discovery catalog ({s.providerCatalog.length})</summary><p>Unknown or unverified providers remain blocked in zero-cost mode.</p>{s.providerCatalog.map(p=><div className="event" key={p.id}><b>{p.name}</b><div>{p.status} · {p.cost} · Confidence {p.confidence}</div><div>{p.auth} · {p.retention}</div></div>)}</details>}
 <h2>FreeLLMAPI · {s.gateway?.status}</h2>
 <p>Only OpenRouter liquid/lfm-3-1.7b:free is eligible for questions. Catalog availability alone does not qualify a model.</p>
 {s.gateway?.enabled&&!s.isolated&&<>
 <p>Check public OpenRouter prices and local gateway usage. Other clients may consume account quota. Each send repeats these checks.</p>
 <button disabled={busy} onClick={()=>run('freeCheck')}>Check free route</button>
 {s.freeResult?.daily&&<div role="status">{[s.freeResult.minute,s.freeResult.daily].map((w,i)=>w&&<p key={i}>{w.remaining} of {w.limit} requests left per {i?'24 hours':'minute'}{w.reset?' · Next slot returns '+new Date(w.reset).toLocaleString():''}</p>)}</div>}
 <label>Cloud question (no project context)<textarea maxLength={2000} value={question} onChange={e=>ask(e.target.value)} placeholder="Leave out secrets and private data"/></label>
 <button disabled={busy||!question.trim()} onClick={()=>run('freeAsk',question)}>Review and send</button>
 {s.freeResult?.answer&&<div role="status"><b>{s.freeResult.model}</b><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{s.freeResult.answer}</pre></div>}
 </>}
 {s.gateway?.verifiedAt&&<><p>Last catalog check {new Date(s.gateway.verifiedAt).toLocaleString()}</p>
 <input aria-label="Search catalog" placeholder="Search catalog" value={filter} onChange={e=>set(e.target.value)}/>
 <p>{entries.length} matching · showing up to 50</p>
 {entries.slice(0,50).map((m,i)=><div key={i} className="event"><b>{m.name}</b><div>{m.available?'Listed ready':'Unavailable'}</div><div>Context {m.context||'unknown'}</div></div>)}</>}
 </article>
}
