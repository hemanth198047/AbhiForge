import {useEffect,useRef,useState} from 'react'
import {editor} from './editor-runtime'
import {Terminal} from '@xterm/xterm'
import {FitAddon} from '@xterm/addon-fit'


type Action=(name:string,value?:string)=>Promise<void>
export function Editor({file,text,run,dirty,locked}:{file:string,text:string,run:Action,dirty:(v:boolean)=>void,locked:boolean}){
 const host=useRef<HTMLDivElement>(null)
 const instance=useRef<editor.IStandaloneCodeEditor|null>(null)
 useEffect(()=>{
  const ext=file.split('.').pop()!
  const language=({rs:'rust',go:'go',cs:'csharp',md:'markdown',sql:'sql',sh:'shell',xml:'xml',yaml:'yaml',yml:'yaml',py:'python',ts:'typescript',tsx:'typescript',css:'css',java:'java',html:'html'} as Record<string,string>)[ext]||'javascript'
  let modified=false
  const protect=(event:BeforeUnloadEvent)=>{if(modified)event.preventDefault()}
  window.addEventListener('beforeunload',protect)
  const currentTheme=()=>{
   const explicit=document.documentElement.getAttribute('data-theme')
   if(explicit==='dark')return 'vs-dark'
   if(explicit==='light')return 'vs'
   return matchMedia('(prefers-color-scheme:dark)').matches?'vs-dark':'vs'
  }
  const ed=editor.create(host.current!,{value:text,language,ariaLabel:'Source editor',automaticLayout:true,
   theme:currentTheme(),
   minimap:{enabled:false},fontSize:15,scrollBeyondLastLine:false,links:false,wordWrap:'on',readOnly:locked})
  const media=matchMedia('(prefers-color-scheme:dark)')
  const syncTheme=()=>editor.setTheme(currentTheme())
  media.addEventListener('change',syncTheme)
  const observer=new MutationObserver(syncTheme)
  observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']})
  instance.current=ed
  ed.onDidChangeModelContent(()=>{modified=ed.getValue()!==text;dirty(modified)})
  ed.focus()
  return ()=>{media.removeEventListener('change',syncTheme);observer.disconnect();window.removeEventListener('beforeunload',protect);ed.dispose();instance.current=null}
 },[file,text])
 useEffect(()=>instance.current?.updateOptions({readOnly:locked}),[locked])
 return <div className="panel"><div className="canvas" ref={host}/>
 <header><button disabled={locked} onClick={()=>instance.current?.setValue(text)}>Reset draft</button>
 <button disabled={locked} className="primary" onClick={()=>run('manual',instance.current!.getValue())}>Review draft</button></header></div>
}

export type Output={command:string,text:string,code:string}
export function ConsolePanel({result,commands,run,locked,shellActive,isolated}:{result?:Output,commands:string[],run:Action,locked:boolean,shellActive?:boolean,isolated?:boolean}){
 const host=useRef<HTMLDivElement>(null)
 const term=useRef<Terminal|null>(null)
 const streamed=useRef(false)
 const activeRef=useRef(!!shellActive)
 useEffect(()=>{activeRef.current=!!shellActive},[shellActive])
 const [line,change]=useState('')
 useEffect(()=>{
  const t=new Terminal({convertEol:true,disableStdin:false,screenReaderMode:true,theme:{background:'#162034'},fontSize:14})
  const fit=new FitAddon()
  t.loadAddon(fit)
  t.open(host.current!)
  term.current=t
  t.onData(data=>{
   if(activeRef.current)(window as any).forge.shellInput(data).catch(()=>{})
  })
  const unsubscribe=(window as any).forge.terminal((text:string)=>{
   if(!streamed.current)t.writeln('›')
   streamed.current=true
   t.write(text)
  })
  const resize=new ResizeObserver(()=>fit.fit())
  resize.observe(host.current!)
  t.writeln('AbhiForge · Approved commands or opt-in interactive shell')
  return ()=>{unsubscribe();resize.disconnect();t.dispose();term.current=null}
 },[])
 useEffect(()=>{
  if(result){term.current?.writeln((streamed.current?'':'$ '+result.command+'\n'+result.text)+'\nExit '+result.code);streamed.current=false}
 },[result])
 return <div className="panel">
 <div className="canvas terminal" ref={host}/>
 <div className="toolbar">{commands.map(c=><button key={c} disabled={locked} onClick={()=>change(c)}>{c}</button>)}
 {!isolated&&<button disabled={locked} onClick={()=>run(shellActive?'shellStop':'shellStart')}>{shellActive?'Stop interactive shell':'Start interactive shell'}</button>}</div>
 <header><input aria-label="Terminal command" value={line} disabled={locked} placeholder="Choose a command above" onChange={e=>change(e.target.value)}
 onKeyDown={e=>{if(e.key==='Enter'&&commands.includes(line))run('terminal',line)}}/>
 <button className="primary" disabled={locked||!commands.includes(line)} onClick={()=>run('terminal',line)}>Run command</button></header>
 {result&&<small>{result.command} · Exit {result.code}</small>}</div>
}
