const fs=require('node:fs')
const path=require('node:path')
const {execFileSync}=require('node:child_process')
module.exports=async function({appOutDir}){
 const root=path.dirname(appOutDir)
 for(const name of ['runtime','renderer']){
  execFileSync(process.execPath,[name+'-inventory.mjs',root,appOutDir],{cwd:path.dirname(__dirname),stdio:'inherit'})
  const report=JSON.parse(fs.readFileSync(path.join(root,name+'-inventory.json')))
  if(report.packages.some(p=>p.reviewRequired))throw Error('Unresolved '+name+' notices')
  const file=name+'-notices.txt'
  fs.copyFileSync(path.join(root,file),path.join(appOutDir,'resources',file))
 }
}
