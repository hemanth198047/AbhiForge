const fs=require('node:fs')
const path=require('node:path')
const {risky}=require('./memory.cjs')
function inspect(files,read){
 const {Linter}=require('eslint')
 const linter=new Linter()
 const issues=[],types={}
 let tests=0,linted=0,parsed=0
 const graph=new Map(),sources=new Map()
 let config,bytes=0,skipped=0
 for(const {file} of files){
  const ext=path.extname(file).slice(1)
  types[ext]=(types[ext]||0)+1
  if(/\.test\.|\.spec\.|^test_|_test\./.test(file))tests++
  let source
  try{source=read(file)}catch{if(file==='tsconfig.json')issues.push({file,rule:'Configuration unavailable. Using snapshot defaults'});continue}
  if(Buffer.byteLength(source)>262144){issues.push({file,rule:"Static analysis skipped above 256 KiB"});continue}
  if(risky(source)){issues.push({file,rule:'Possible credential · value withheld'});continue}
  if(file==='tsconfig.json')config=source
  if(['ts','tsx','jsx'].includes(ext)){
   parsed++
   try{
    require('@babel/parser').parse(source,{sourceType:'unambiguous',plugins:[...(ext!=='jsx'?['typescript']:[]),...(ext!=='ts'?['jsx']:[])]})
    if(ext!=='jsx'){
     const size=Buffer.byteLength(source)
     if(sources.size>=100||bytes+size>1024*1024)skipped++
     else{
      sources.set('/project/'+file,source)
      bytes+=size
     }
    }
   }catch(err){issues.push({file,line:err.loc?.line,rule:'Check '+ext+' syntax'})}
   continue
  }
  if(!/^[cm]?js$/.test(ext))continue
  linted++
  const errors=linter.verify(source,{
   languageOptions:{sourceType:ext==='cjs'?'commonjs':'module'},
   rules:{...require('@eslint/js').configs.recommended.rules,'no-undef':'off','no-eval':'error','no-implied-eval':'error','no-new-func':'error'},
   linterOptions:{noInlineConfig:true}
  })
  for(const err of errors.slice(0,20))issues.push({file,line:err.line,rule:err.ruleId||'Check syntax'})
  const imports=[...source.matchAll(/(?:from\s+|require\(\s*|import\s*)['"](\.[^'"]+)['"]/g)]
  graph.set(file,imports.map(m=>path.posix.join(path.posix.dirname(file),m[1])))
 }
 for(const [file,imports] of graph){
  for(const target of imports){
   const match=graph.has(target)?target:target+'.js'
   if(file<match&&graph.get(match)?.some(t=>t===file||t+'.js'===file))issues.push({file,rule:'Circular import with '+match})
  }
 }
 const checked=require("./typecheck.cjs")(sources,issues,config)
 return {checked,skipped,types,tests,linted,parsed,issues:issues.slice(0,200),count:issues.length}
}
function exerciseControls(){
 const checks=[]
 const selectors=['input[type=checkbox]','details > summary:first-of-type','input[type=text],input:not([type]),textarea']
 for(const selector of selectors){
  const control=Array.from(document.querySelectorAll(selector)).find(el=>
   !el.matches(':disabled,[readonly]')&&!el.closest('[inert]')&&el.checkVisibility({visibilityProperty:true,opacityProperty:true}))
  if(!control)continue
  control.focus()
  const focused=document.activeElement===control
  if(control.type==='checkbox'||control.tagName==='SUMMARY'){
   const toggle=control.type==='checkbox'?control:control.parentElement
   const prop=toggle===control?'checked':'open'
   const before=toggle[prop]
   control.click()
   const changed=toggle[prop]!==before
   control.click()
   checks.push({name:prop==='open'?'Disclosure toggle':'Checkbox toggle',pass:focused&&changed&&toggle[prop]===before})
  }else{
   const before=control.value
   control.value='x'
   const pass=focused&&control.value==='x'
   control.value=before
   checks.push({name:'Text field focus and entry',pass})
  }
 }
 const email=document.querySelector('input[type=email]:required:enabled:not([readonly]):not([pattern])')
 if(email&&email.willValidate&&email.checkVisibility()){
  const before=email.value
  email.value=''
  const missing=email.validity.valueMissing
  email.value='invalid'
  const malformed=email.validity.typeMismatch
  email.value='user@example.org'
  const pass=missing&&malformed&&email.checkValidity()
  email.value=before
  checks.push({name:'Required email validation',pass})
 }
 return checks
}
async function clickCheck(){
 const button=[...document.querySelectorAll('button:enabled')].find(el=>el.checkVisibility()&&!el.closest('[inert]')&&(!el.form||el.type==='button'))
 if(!button)return {name:'Visible non-submit button found',pass:false}
 const state=()=>[document.body.innerText.slice(0,50000),button.getAttribute('aria-expanded'),button.getAttribute('aria-pressed'),button.disabled].join('\n')
 const before=state()
 button.click()
 await new Promise(resolve=>setTimeout(resolve,350))
 return {name:'Button changed text or control state',pass:before!==state()}
}
async function preview(html,interactive=false){
 if(Buffer.byteLength(html)>1024*1024)throw Error('HTML preview supports files up to 1 MiB')
 const {BrowserWindow,session}=require('electron')
 if(risky(html))throw Error('Remove possible credentials before previewing')
 const partition=session.fromPartition('preview-'+require('node:crypto').randomUUID())
 partition.setPermissionCheckHandler(()=>false)
 partition.on('will-download',event=>event.preventDefault())
 partition.setPermissionRequestHandler((w,p,cb)=>cb(false))
 partition.webRequest.onBeforeRequest((details,cb)=>cb({cancel:!details.url.startsWith('data:')}))
 const win=new BrowserWindow({show:false,useContentSize:true,width:1100,height:720,webPreferences:{
  session:partition,sandbox:true,contextIsolation:true,nodeIntegration:false,disableDialogs:true,backgroundThrottling:false}})
 const web=win.webContents
 web.setWindowOpenHandler(()=>({action:'deny'}))
 web.on('will-navigate',e=>e.preventDefault())
 web.on('will-frame-navigate',event=>event.preventDefault())
 const policy=(interactive?"script-src 'unsafe-inline'; ":"")+"default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'; frame-src 'none'"
 const url='data:text/html;charset=utf-8,'+encodeURIComponent('<!doctype html><meta http-equiv="Content-Security-Policy" content="'+policy+'">'+html)
 const script=fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8')
 const views=[]
 const timeout=setTimeout(()=>{if(!win.isDestroyed())win.destroy()},30000)
 try{
  for(const width of [1100,390]){
   win.setContentSize(width,720)
   await win.loadURL(url)
   await web.executeJavaScriptInIsolatedWorld(1001,[{code:script+'\n;void 0'}])
   const data=await web.executeJavaScriptInIsolatedWorld(1001,[{code:'(async()=>{const result=await axe.run();return {width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth,violations:result.violations.map(v=>({help:v.help,count:v.nodes.length}))}})()'}])
   const image=(await web.capturePage()).toDataURL()
   const checks=await web.executeJavaScriptInIsolatedWorld(1001,[{code:'('+exerciseControls.toString()+')()'}])
   if(interactive)checks.push(await web.executeJavaScriptInIsolatedWorld(1001,[{code:'('+clickCheck.toString()+')()'}]))
   views.push({...data,image,checks})
  }
  return views
 }finally{clearTimeout(timeout);if(!win.isDestroyed())win.destroy()}
}
function assetList(value){
 const assets=value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)
 if(assets.length>8||assets.some(file=>file.length>300||file.includes('..')||!/^([\w-][\w .-]*\/)*[\w-][\w.-]*\.(css|js)$/.test(file)))throw Error('Choose up to eight project CSS or JS paths')
 return assets
}
function attach(html,assets,read){
 let styles='',scripts='',size=Buffer.byteLength(html)
 for(const file of assets){
  const source=read(file)
  size+=Buffer.byteLength(source)
  if(size>1024*1024||risky(source)||/<\/(script|style)/i.test(source))throw Error('Unsafe or oversized preview asset')
  if(file.endsWith('.css'))styles+='<style>'+source+'</style>'
  else scripts+='<script>'+source+'\n</script>'
 }
 return styles+html+scripts
}
module.exports={inspect,preview,assetList,attach}
