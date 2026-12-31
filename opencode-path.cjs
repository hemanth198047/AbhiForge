const fs=require('node:fs')
const path=require('node:path')
const {createHash}=require('node:crypto')
const expected='9a735720499bfaed8fc62db6f45123aebff929f33af885038068e8068da51cf5'
const local=path.join(process.env.LOCALAPPDATA,'AbhiForge','tools','1.19.6','opencode.exe')
const source=path.join(__dirname,'node_modules','opencode-windows-x64','bin','opencode.exe')
async function verify(file){
 if(!fs.existsSync(file)||fs.realpathSync.native(file)!==file||!fs.lstatSync(file).isFile())throw Error('Install local OpenCode 1.19.6 using node opencode-path.cjs from the trusted checkout')
 const digest=createHash('sha256')
 for await(const chunk of fs.createReadStream(file))digest.update(chunk)
 if(digest.digest('hex')!==expected)throw Error('Unexpected OpenCode binary')
 return file
}
module.exports={executable:()=>verify(path.basename(__dirname)==='app.asar'?local:source),expected}
if(require.main===module){
 verify(source).then(async()=>{
  fs.mkdirSync(path.dirname(local),{recursive:true})
  if(!fs.existsSync(local))fs.copyFileSync(source,local,fs.constants.COPYFILE_EXCL)
  await verify(local)
  console.log('Verified local OpenCode 1.19.6')
 }).catch(()=>{console.error('Local OpenCode verification failed');process.exitCode=1})
}
