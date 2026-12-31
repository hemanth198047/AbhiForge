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
 providerTestResult?:{ok:boolean,provider:string,status:number,models:string[],testedModel?:string,streaming?:boolean,toolCalling?:boolean}
 providerGuides?:Record<string,{signupUrl:string,keyHint:string,note:string}>
 readiness?:{at:number,localOllama:{ready:boolean,verifiedModels:string[]},freeLlmApi:{status:string},providersConfigured:{id:string,name:string,local:boolean}[],totalAdapters:number}
 quotaTotals?:{requests:number,tokens:number,spendUsd:number,routes:{canonicalKey:string,provider:string,model:string,costTier:string,enabled:boolean,minute:{used:number,limit:number,remaining:number|null},daily:{used:number,limit:number,remaining:number|null,resetAt:number|null},spendUsd:number}[]}
 failoverResult?:{text:string,canonicalKey:string,handoffUsed:boolean}
 simulation?:{task:{complexity:string,language:string,mode:string,privacySensitive:boolean,requiresTools:boolean,requiresVision:boolean},profile:string,selectedModel:string|null,reason:string,trace:{route:string,costTier:string,decision:string,reason:string}[]}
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
 const [provModel,setProvModel]=useState('')
 const [provPrompt,setProvPrompt]=useState('')
 const [qTier,setQTier]=useState('verified-free')
 const [qRpm,setQRpm]=useState('10')
 const [qRpd,setQRpd]=useState('50')
 const [simPrompt,setSimPrompt]=useState('')
 const [simMode,setSimMode]=useState('BUILD')
 const [simProfile,setSimProfile]=useState('Balanced')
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
 <button disabled={busy} onClick={()=>run('providerTest',JSON.stringify({id:provId,model:provModel||undefined}))}>Probe streaming &amp; tools</button>{' '}
 <button disabled={busy} onClick={()=>run('providerReadiness')}>Readiness report</button>{' '}
 <button disabled={busy} onClick={()=>run('providerRemove',provId)}>Remove key</button>
 {s.providerGuides?.[provId]&&<p>Setup guide: {s.providerGuides[provId].signupUrl} · Key hint: {s.providerGuides[provId].keyHint} · {s.providerGuides[provId].note}</p>}
 {s.providerProbeResult&&<p>{s.providerProbeResult.provider}: {s.providerProbeResult.ok?'OK ('+s.providerProbeResult.models.length+' models)':'Failed (HTTP '+s.providerProbeResult.status+')'}</p>}
 {s.providerTestResult&&<p>{s.providerTestResult.provider} capabilities · streaming: {s.providerTestResult.streaming?'yes':'no'} · tools: {s.providerTestResult.toolCalling?'yes':'no'}</p>}
 {s.readiness&&<p>Readiness · Ollama {s.readiness.localOllama.ready?s.readiness.localOllama.verifiedModels.join(', '):'not ready'} · FreeLLMAPI {s.readiness.freeLlmApi.status} · Configured {s.readiness.providersConfigured.length}/{s.readiness.totalAdapters}</p>}
 <label>Model id (for failover / capability test)<input value={provModel} onChange={e=>setProvModel(e.target.value)} placeholder="model-id"/></label>
 <label>Failover prompt (falls back to local Qwen)<textarea maxLength={1500} value={provPrompt} onChange={e=>setProvPrompt(e.target.value)} placeholder="Standalone question without secrets"/></label>
 <button disabled={busy||!provPrompt.trim()} onClick={()=>run('failoverAsk',JSON.stringify({provider:provId,model:provModel,prompt:provPrompt,zeroCost:true}))}>Run with ZERO_COST failover</button>
 {s.failoverResult&&<div role="status"><b>Served by {s.failoverResult.canonicalKey}{s.failoverResult.handoffUsed?' (handoff used)':''}</b><pre style={{whiteSpace:'pre-wrap'}}>{s.failoverResult.text}</pre></div>}</details>
 <details><summary>Free token control center</summary>
 {s.quotaTotals&&<p>24h total: {s.quotaTotals.requests} requests · {s.quotaTotals.tokens} tokens · ${s.quotaTotals.spendUsd.toFixed(4)} tracked spend</p>}
 {s.quotaTotals?.routes.map(r=><div className="event" key={r.canonicalKey}><b>{r.canonicalKey}</b><div>{r.costTier} · {r.enabled?'enabled':'disabled'}</div><div>{r.daily.used}/{r.daily.limit||'∞'} daily{r.daily.resetAt?' · resets '+new Date(r.daily.resetAt).toLocaleTimeString():''}</div></div>)}
 <label>Quota cost tier<select value={qTier} onChange={e=>setQTier(e.target.value)}>{['local','verified-free','trial','credit','paid','unknown'].map(t=><option key={t}>{t}</option>)}</select></label>
 <label>RPM limit<input type="number" min="0" value={qRpm} onChange={e=>setQRpm(e.target.value)}/></label>
 <label>RPD limit<input type="number" min="0" value={qRpd} onChange={e=>setQRpd(e.target.value)}/></label>
 <button disabled={busy||!provModel.trim()} onClick={()=>run('quotaSet',JSON.stringify({provider:provId,model:provModel.trim(),costTier:qTier,rpmLimit:Number(qRpm),rpdLimit:Number(qRpd)}))}>Register quota rule</button></details>
 <details><summary>AI routing simulator</summary>
 <p>Preview how a request is classified and routed under ZERO_COST and active quotas. Uses zero tokens.</p>
 <label>Sample prompt<textarea maxLength={1000} value={simPrompt} onChange={e=>setSimPrompt(e.target.value)} placeholder="Describe a sample task to simulate routing"/></label>
 <label>Mode<select value={simMode} onChange={e=>setSimMode(e.target.value)}>{['ASK','PLAN','BUILD','DEBUG','REVIEW','DESIGN','TEST','ARCHITECT','SECURITY','AUTONOMOUS'].map(m=><option key={m}>{m}</option>)}</select></label>
 <label>Profile<select value={simProfile} onChange={e=>setSimProfile(e.target.value)}>{(s.profiles||Object.keys(explanation)).map(p=><option key={p}>{p}</option>)}</select></label>
 <button disabled={busy||!simPrompt.trim()} onClick={()=>run('simulateRoute',JSON.stringify({prompt:simPrompt,mode:simMode,profile:simProfile,zeroCost:true}))}>Simulate routing</button>
 {s.simulation&&<div><p>Task: {s.simulation.task.complexity} complexity · {s.simulation.task.language} · Selected: <b>{s.simulation.selectedModel||'none'}</b> ({s.simulation.reason})</p>
 {s.simulation.trace.map((t,i)=><div className="event" key={i}><b>{t.route}</b><div>{t.costTier} · {t.decision}</div><div>{t.reason}</div></div>)}</div>}</details>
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
