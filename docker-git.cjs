const fs=require('node:fs'),path=require('node:path')
const {once}=require('node:events')
const {launch}=require('./docker-tools.cjs')
const script=[
 'cd /repo',
 'export GIT_ALLOW_PROTOCOL="" GIT_TERMINAL_PROMPT=0 GIT_CONFIG_NOSYSTEM=1',
 // Do not load includes, external filters, hooks or other executable settings.
 'git config --no-includes --file .git/config --name-only --list > /work/keys',
 'if grep -Eiv "^(core\\.(repositoryformatversion|filemode|bare|logallrefupdates|ignorecase|symlinks|autocrlf|hooksPath|fsmonitor)|user\\.(name|email)|remote\\.[^.]+\\.(url|fetch|pushurl)|branch\\..+\\.(remote|merge))$" /work/keys; then exit 2; fi',
 'exec git --no-pager --no-optional-locks --literal-pathspecs -c safe.directory=/repo -c core.hooksPath=/dev/null -c core.fsmonitor=false -c maintenance.auto=false -c gc.auto=0 -c core.filemode=false "$@"'
].join('\n')
module.exports=async function run(root,signal,...args){
 const meta=path.join(root,'.git')
 if(!/^[A-Za-z]:\\/.test(root)||/[,\r\n"]/.test(root)||fs.realpathSync.native(root)!==root||!fs.lstatSync(meta).isDirectory()||fs.realpathSync.native(meta)!==meta)throw Error('Expected a standard local repository')
 const mounts=['--mount','type=bind,source='+root+',target=/repo,readonly']
 if(['add','commit','restore','switch','stash'].includes(args[0]))mounts.push('--mount','type=bind,source='+meta+',target=/repo/.git')
 const proc=launch(['/bin/sh','-ec',script,'git',...args],mounts,signal)
 const done=once(proc,'close')
 proc.stdin.end()
 let output=''
 proc.stdout.setEncoding('utf8')
 proc.stdout.on('data',s=>{output+=s;if(output.length>262144)proc.kill()})
 if((await done)[0]!==0)throw Error('Docker Git failed. Check local repository identity, supported config and pinned tools.')
 return output.trimEnd()
}
