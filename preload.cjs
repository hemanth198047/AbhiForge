const {ipcRenderer,contextBridge}=require('electron')
contextBridge.exposeInMainWorld('forge',{
 run:(action,value)=>ipcRenderer.invoke('action',action,value),
 stream:fn=>ipcRenderer.on('stream',(_,text)=>fn(text))
})
