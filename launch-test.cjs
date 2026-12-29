const path=require('node:path')
const {_electron}=require('playwright')
function launch(root){
 const executablePath=process.env.ABHIFORGE_PACKAGED==='1'?path.resolve(process.env.ABHIFORGE_TEST_RELEASE||'release','win-unpacked','AbhiForge.exe'):undefined
 const args=['--user-data-dir='+path.join(root,'profile')]
 if(!executablePath)args.push('.')
 return _electron.launch({executablePath,args})
}
module.exports={launch}
