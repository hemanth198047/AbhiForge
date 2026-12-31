const fs=require('node:fs')
const path=require('node:path')

function isRegularFile(file){
 try{
  if(!file||!path.isAbsolute(file))return false
  const stat=fs.lstatSync(file)
  return stat.isFile()&&!stat.isSymbolicLink()
 }catch{return false}
}

function findGit(){
 const candidates=[
  process.env.ProgramFiles&&path.join(process.env.ProgramFiles,'Git','cmd','git.exe'),
  process.env['ProgramFiles(x86)']&&path.join(process.env['ProgramFiles(x86)'],'Git','cmd','git.exe'),
  process.env.LOCALAPPDATA&&path.join(process.env.LOCALAPPDATA,'Programs','Git','cmd','git.exe'),
  ...(process.env.PATH||'').split(path.delimiter).filter(Boolean).map(dir=>path.join(dir,process.platform==='win32'?'git.exe':'git'))
 ]
 for(const candidate of candidates){
  if(isRegularFile(candidate))return fs.realpathSync.native(candidate)
 }
 return null
}

module.exports={findGit}
