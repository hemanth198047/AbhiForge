const {build,Platform,Arch}=require('electron-builder')
const {build:base}=require('../package.json')
const [phase,thumbprint]=process.argv.slice(2)
if(!/^phase[0-9]+$/.test(phase)||!/^[a-f0-9]{40}$/i.test(thumbprint))throw Error('Run sign-release.ps1')
build({
 targets:Platform.WINDOWS.createTarget('nsis',Arch.x64),
 publish:'never',
 config:{
  ...base,directories:{...base.directories,output:'release/'+phase},
  forceCodeSigning:true,
  win:{...base.win,signExecutable:true,signtoolOptions:{
   certificateSha1:thumbprint,signingHashAlgorithms:['sha256'],
   rfc3161TimeStampServer:'http://timestamp.digicert.com'
  }}
 }
}).catch(()=>{console.error('Signed build failed');process.exitCode=1})
