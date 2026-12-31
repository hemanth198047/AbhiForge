const path=require('node:path')
const fs=require('node:fs')
const exec=require('node:util').promisify(require('node:child_process').execFile)
const {findGit}=require('./git-bin.cjs')
async function hostRun(root,...args){
 const git=findGit()
 if(!git)throw Error('Git executable not found')
 if(!fs.existsSync(path.join(root,'.git'))||fs.realpathSync.native(root)!==root)throw Error('Open the top-level Git repository')
 try{
  const {stdout}=await exec(git,['--no-pager','--no-optional-locks','--literal-pathspecs','-c','core.fsmonitor=false',...args],{
   cwd:root,timeout:15000,windowsHide:true,maxBuffer:262144,
   env:{SystemRoot:process.env.SystemRoot,USERPROFILE:process.env.USERPROFILE,GIT_TERMINAL_PROMPT:'0',GIT_ALLOW_PROTOCOL:''}
  })
  return stdout.trimEnd()
 }catch{throw Error('Git failed. Check access, identity, hooks and conflicts.')}
}
function repository(signal){
const run=signal?(root,...args)=>require("./docker-git.cjs")(root,signal,...args):hostRun
async function inspect(root,file){
 const status=await run(root,'status','--short','--branch','--ignore-submodules=all')
 const log=await run(root,'log','-8','--format=%h %s').catch(()=>'')
 const current=await run(root,'branch','--show-current').catch(()=>'')
 const rawBranches=await run(root,'branch','--list','--format=%(refname:short)').catch(()=>'')
 const branches=rawBranches?rawBranches.split(/\r?\n/).filter(Boolean).slice(0,50):[]
 const conflictRaw=await run(root,'diff','--name-only','--diff-filter=U').catch(()=>'')
 const conflicts=conflictRaw?conflictRaw.split(/\r?\n/).filter(Boolean).slice(0,50):[]
 const worktreeRaw=await run(root,'worktree','list','--porcelain').catch(()=>'')
 const worktrees=worktreeRaw?worktreeRaw.split(/\r?\n/).filter(l=>l.startsWith('worktree ')).map(l=>l.slice(9)).slice(0,20):[]
 const stashRaw=await run(root,'stash','list','-n','10').catch(()=>'')
 const stashes=stashRaw?stashRaw.split(/\r?\n/).filter(Boolean):[]
 const diff=['--no-ext-diff','--no-textconv','--ignore-submodules=all','--',file]
 const changes=file?await run(root,'diff',...diff):''
 const staged=file?await run(root,'diff','--cached',...diff):''
 return {status,log,changes,staged,branch:current.trim(),branches,conflicts,worktrees,stashes}
}
function validBranchName(name){
 return typeof name==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9._\/-]{0,63}$/.test(name)&&!name.includes('..')&&!name.includes('//')&&!name.endsWith('.lock')&&!name.endsWith('/')&&!name.endsWith('.')
}
async function change(root,file,action,value,approve,read){
 if(action==='stash'||action==='stashPop'){
  const args=action==='stash'?['stash','push','-m','AbhiForge checkpoint']:['stash','pop']
  if(!await approve(action==='stash'?'Stash current working tree changes?':'Pop latest stash entry?',root))return false
  await run(root,...args)
  return true
 }
 if(action==='push'){
  if(signal)throw Error('Push is disabled in Docker isolation mode')
  const remote=await run(root,'remote','get-url','origin').catch(()=>'')
  if(!remote)throw Error('No origin remote configured')
  if(!await approve('Push current branch to origin?',root+'\nRemote: '+remote+'\nReview all local commits before pushing.'))return false
  await run(root,'push','origin','HEAD')
  return true
 }
 if(action==='branch'){
  let spec
  try{spec=typeof value==='string'?JSON.parse(value):value}catch{throw Error('Invalid branch request')}
  const name=spec?.name,create=spec?.create===true
  if(!validBranchName(name))throw Error('Invalid branch name')
  const args=create?['switch','-c',name]:['switch',name]
  if(!await approve((create?'Create and switch to branch ':'Switch to branch ')+name+'?',root+(signal?'\nDocker updates the local repository metadata. Hooks are disabled.':'\nOnly use trusted repositories. Uncommitted changes may block switching.')))return false
  await run(root,...args)
  return true
 }
 const before=read(root,file)
 const view=await inspect(root,file)
 let args
 if(action==='stage'){
  if(view.staged)throw Error('Already staged. Review the index first.')
  args=['add','--',file]
 }else if(action==='unstage'){
  if(!view.staged)throw Error('File has no staged changes.')
  args=['restore','--staged','--',file]
 }else if(action==='commit'){
  if(typeof value!=='string'||!value.trim()||value.length>120||/[\r\n\0]/.test(value))throw Error('Enter a one-line commit message')
  if(!view.staged||view.changes||await run(root,'diff','--cached','--name-only')!==file)throw Error('Commit requires exactly this staged file with no further edits')
  args=['commit','-m',value,'--only','--',file]
 }else throw Error('Unknown Git operation')
 const label=action==='stage'?'Stage '+file+'?':action==='unstage'?'Unstage '+file+'?':'Commit '+file+' locally?'
 if(!await approve(label,root+'\n'+(value||'')+(signal?'\nDocker reads the repository and can write Git metadata. Hooks are disabled.':'\nOnly use trusted repositories. Git filters and hooks may execute.')))return false
 if(before!==read(root,file)||JSON.stringify(view)!==JSON.stringify(await inspect(root,file)))throw Error('Repository changed during approval')
 await run(root,...args)
 return true
}
return {inspect,change}
}
module.exports={...repository(),isolated(signal){
 if(!signal?.throwIfAborted)throw Error('Docker Git requires a cancellation signal')
 return repository(signal)
}}
