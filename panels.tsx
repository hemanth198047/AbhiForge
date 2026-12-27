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
  const language=({py:'python',ts:'typescript',tsx:'typescript',css:'css',java:'java',html:'html'} as Record<string,string>)[ext]||'javascript'
  const ed=editor.create(host.current!,{value:text,language,ariaLabel:'Source editor',automaticLayout:true,
   theme:matchMedia('(prefers-color-scheme:dark)').matches?'vs-dark':'vs',
   minimap:{enabled:false},fontSize:15,scrollBeyondLastLine:false,links:false,wordWrap:'on',readOnly:locked})
  instance.current=ed
  ed.onDidChangeModelContent(()=>dirty(ed.getValue()!==text))
  ed.focus()
  return ()=>{ed.dispose();instance.current=null}
 },[file,text])
 useEffect(()=>instance.current?.updateOptions({readOnly:locked}),[locked])
 return <div className="panel"><div className="canvas" ref={host}/>
 <header><button disabled={locked} onClick={()=>instance.current?.setValue(text)}>Reset draft</button>
 <button disabled={locked} className="primary" onClick={()=>run('manual',instance.current!.getValue())}>Review draft</button></header></div>
}

export type Output={command:string,text:string,code:string}
export function ConsolePanel({result,commands,run,locked}:{result?:Output,commands:string[],run:Action,locked:boolean}){
 const host=useRef<HTMLDivElement>(null)
 const term=useRef<Terminal|null>(null)
 const [line,change]=useState('')
 useEffect(()=>{
  const t=new Terminal({convertEol:true,disableStdin:true,screenReaderMode:true,theme:{background:'#162034'},fontSize:14})
  const fit=new FitAddon()
  t.loadAddon(fit)
  t.open(host.current!)
  term.current=t
  const resize=new ResizeObserver(()=>fit.fit())
  resize.observe(host.current!)
  t.writeln('AbhiForge · Approved commands only')
  return ()=>{resize.disconnect();t.dispose();term.current=null}
 },[])
 useEffect(()=>{
  if(result)term.current?.writeln('$ '+result.command+'\n'+result.text+'\nExit '+result.code)
 },[result])
 return <div className="panel">
 <div className="canvas terminal" ref={host}/>
 <div className="toolbar">{commands.map(c=><button key={c} disabled={locked} onClick={()=>change(c)}>{c}</button>)}</div>
 <header><input aria-label="Terminal command" value={line} disabled={locked} placeholder="Choose a command above" onChange={e=>change(e.target.value)}
 onKeyDown={e=>{if(e.key==='Enter'&&commands.includes(line))run('terminal',line)}}/>
 <button className="primary" disabled={locked||!commands.includes(line)} onClick={()=>run('terminal',line)}>Run command</button></header>
 {result&&<small>{result.command} · Exit {result.code}</small>}</div>
}
