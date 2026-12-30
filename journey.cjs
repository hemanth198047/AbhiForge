const fs=require('node:fs'),path=require('node:path')
const {isUtf8}=require('node:buffer')
const {risky}=require('./memory.cjs')
const origin='https://project.invalid'
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript'}
const policy="default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'; frame-src 'none'; object-src 'none'; worker-src 'none'; connect-src 'none'"

function safeRead(file){
 const stat=fs.lstatSync(file)
 if(!stat.isFile()||stat.nlink!==1||stat.size>1048576||fs.realpathSync.native(file)!==file)throw Error('Invalid input')
 const bytes=fs.readFileSync(file)
 if(!isUtf8(bytes)||bytes.includes(0))throw Error('Invalid encoding')
 const text=bytes.toString('utf8')
 if(risky(text))throw Error('Possible credential')
 return text
}

function prepare(folder,spec){
 const root=fs.realpathSync.native(path.resolve(folder))
 if(root===path.parse(root).root)throw Error('Invalid root')
 const {files,steps}=spec
 if(!Array.isArray(files)||!files.length||files.length>32||!Array.isArray(steps)||!steps.length||steps.length>30)throw Error('Invalid journey')
 const routes=new Map()
 let size=0
 for(const file of files){
  if(typeof file!=='string'||file.length>260||!/^([\w-]+\/)*[\w-][\w.-]*\.(html|css|m?js)$/.test(file)||file.includes('..')||risky(file))throw Error('Unsupported path')
  const source=safeRead(path.join(root,file))
  size+=Buffer.byteLength(source)
  if(size>4194304)throw Error('Journey too large')
  routes.set('/'+file,{body:source,contentType:mime[path.extname(file)]+'; charset=utf-8'})
 }
 if(!files[0].endsWith('.html')||routes.size!==files.length)throw Error('Expected unique files beginning with HTML')
 let checks=0
 for(const step of steps){
  if(!['click','fill','visible','text','checked'].includes(step.action)||
   typeof step.selector!=='string'||!step.selector.trim()||step.selector.length>200||risky(step.selector))throw Error('Invalid step')
  if(['fill','text'].includes(step.action)&&(typeof step.value!=='string'||step.value.length>500||risky(step.value)))throw Error('Invalid step value')
  if(['visible','text','checked'].includes(step.action))checks++
 }
 if(!checks)throw Error('Include an assertion')
 return {routes,url:origin+'/'+files[0],steps}
}

async function exercise(browser,journey,width){
 const context=await browser.newContext({viewport:{width,height:720},serviceWorkers:'block',acceptDownloads:false})
 let blocked=0,errors=0,step=0
 try{
  await context.route('**/*',async route=>{
   const request=route.request(),url=new URL(request.url())
   const asset=url.origin===origin&&request.method()==='GET'?journey.routes.get(url.pathname):null
   if(!asset){blocked++;return route.abort()}
   await route.fulfill({...asset,headers:{'Content-Security-Policy':policy,'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}})
  })
  await context.routeWebSocket('**/*',socket=>{blocked++;return socket.close()})
  const page=await context.newPage()
  context.on('page',popup=>{blocked++;popup.close().catch(()=>{})})
  page.on('pageerror',()=>errors++)
  page.on('dialog',dialog=>dialog.dismiss().catch(()=>{}))
  page.setDefaultTimeout(4000)
  await page.goto(journey.url,{waitUntil:'load',timeout:12000})
  for(const item of journey.steps){
   step++
   const node=page.locator('css='+item.selector)
   if(item.action==='click')await node.click()
   else if(item.action==='fill')await node.fill(item.value)
   else{
    await node.waitFor({state:'visible'})
    if(item.action==='checked'&&!await node.isChecked())throw Error('Expected checked')
    if(item.action==='text'){
     await page.waitForFunction(({selector,value})=>document.querySelector(selector)?.textContent?.trim()===value,{selector:item.selector,value:item.value})
    }
   }
  }
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)
  return {width,steps:step,errors,blocked,overflow,passed:!errors&&!blocked&&!overflow}
 }catch{return {width,failedStep:step,errors,blocked,passed:false}}
 finally{await context.close()}
}

async function execute(journey,signal){
 signal?.throwIfAborted()
 const {chromium}=require('playwright-core')
 const browser=await chromium.launch({channel:'msedge',headless:true,chromiumSandbox:true,
  args:['--disable-background-networking','--disable-sync','--disable-extensions','--disable-quic','--host-resolver-rules=MAP * ~NOTFOUND']})
 const stop=()=>browser.close().catch(()=>{})
 signal?.addEventListener("abort",stop,{once:true})
 try{
  signal?.throwIfAborted()
  const results=[]
  for(const width of [1100,390])results.push(await exercise(browser,journey,width))
  return results
 }finally{signal?.removeEventListener("abort",stop);await browser.close()}
}

module.exports={prepare,execute,safeRead}
