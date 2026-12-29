const {ipcRenderer,contextBridge}=require('electron')
contextBridge.exposeInMainWorld('forge',{
 search:(root,query)=>ipcRenderer.invoke('search-index',root,query),
 run:(action,value)=>ipcRenderer.invoke('action',action,value),
 terminal:fn=>{
  const handler=(_,text)=>fn(text)
  ipcRenderer.on('terminal',handler)
  return ()=>ipcRenderer.removeListener('terminal',handler)
 },
 stream:fn=>ipcRenderer.on('stream',(_,text)=>fn(text))
})
