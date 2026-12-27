const path=require('node:path')
const fs=require('node:fs')
const exec=require('node:util').promisify(require('node:child_process').execFile)
const git=path.join(process.env.ProgramFiles,'Git','cmd','git.exe')
async function run(root,...args){
 if(!fs.existsSync(path.join(root,'.git'))||fs.realpathSync.native(root)!==root)throw Error('Open the top-level Git repository')
 try{
  const {stdout}=await exec(git,['--no-pager','--no-optional-locks','--literal-pathspecs','-c','core.fsmonitor=false',...args],{
   cwd:root,timeout:15000,windowsHide:true,maxBuffer:262144,
   env:{SystemRoot:process.env.SystemRoot,USERPROFILE:process.env.USERPROFILE,GIT_TERMINAL_PROMPT:'0',GIT_ALLOW_PROTOCOL:''}
  })
  return stdout.trimEnd()
 }catch{throw Error('Git failed. Check access, identity, hooks and conflicts.')}
}
async function inspect(root,file){
 const status=await run(root,'status','--short','--branch','--ignore-submodules=all')
 const log=await run(root,'log','-8','--format=%h %s').catch(()=>'')
 const diff=['--no-ext-diff','--no-textconv','--ignore-submodules=all','--',file]
 const changes=file?await run(root,'diff',...diff):''
 const staged=file?await run(root,'diff','--cached',...diff):''
 return {status,log,changes,staged}
}
async function change(root,file,action,value,approve,read){
 const before=read(root,file)
 const view=await inspect(root,file)
 let args
 if(action==='stage'){
  if(view.staged)throw Error('Already staged. Review the index first.')
  args=['add','--',file]
 }else if(action==='commit'){
  if(typeof value!=='string'||!value.trim()||value.length>120||/[\r\n\0]/.test(value))throw Error('Enter a one-line commit message')
  if(!view.staged||view.changes||await run(root,'diff','--cached','--name-only')!==file)throw Error('Commit requires exactly this staged file with no further edits')
  args=['commit','-m',value,'--only','--',file]
 }else throw Error('Unknown Git operation')
 if(!await approve(action==='stage'?'Stage '+file+'?':'Commit '+file+' locally?',root+'\n'+(value||'')+'\nOnly use trusted repositories. Git filters and hooks may execute.'))return false
 if(before!==read(root,file)||JSON.stringify(view)!==JSON.stringify(await inspect(root,file)))throw Error('Repository changed during approval')
 await run(root,...args)
 return true
}
module.exports={inspect,change}
