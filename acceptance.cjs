const {_electron}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const dir=fs.mkdtempSync(path.resolve('.evidence-')),file=path.join(dir,'sum.cjs')
require('node:child_process').execFileSync('git',['init','--quiet',dir])
const original='module.exports = (a,b) => a - b\n'
fs.writeFileSync(file,original)
fs.writeFileSync(path.join(dir,'sum.test.cjs'),"require('node:assert').equal(require('./sum.cjs')(3,2),5)")
let app,page
async function launch(){
 app=await _electron.launch({args:['--user-data-dir='+path.join(dir,'profile'),'.']})
 page=await app.firstWindow()
 page.setDefaultTimeout(15000);page.on('pageerror',e=>console.log(e.stack))
 await app.evaluate(({dialog},dir)=>{
 dialog.showOpenDialog=async()=>({filePaths:[dir]})
 dialog.showMessageBox=async()=>({response:1})
 },dir)
}
async function click(name){await page.getByRole('button',{name,exact:true}).click()}
async function check(){
 await launch()
 if(process.argv.includes('--gateway')){
  await click('Connect FreeLLMAPI')
  await page.getByText(/FreeLLMAPI .*Connected/).waitFor()
  await page.getByText(/of [0-9]+ available/).waitFor()
 }
 await click('Open project')
 await click('sum.cjs')
 await page.getByRole('button',{name:'Run tests',disabled:false}).waitFor()
 await assert.rejects(page.evaluate(()=>window.forge.run('read','../main.cjs')),/Unsupported file/)
 await click('Run tests')
 await page.locator('[role=status]').filter({hasText:'Tests failed'}).waitFor()
 console.log('Baseline failure')
 await page.locator('textarea').fill('Fix addition. Export a function that adds a and b with + instead of subtraction. Keep CommonJS.')
 await click('Generate edit')
 await page.getByText('Apply changes').waitFor({timeout:180000})
 assert.equal(fs.readFileSync(file,'utf8'),original)
 await app.evaluate(({dialog})=>{dialog.showMessageBox=async()=>({response:0})})
 await click('Apply changes')
 await page.getByRole('button',{name:'Apply changes',disabled:false}).waitFor()
 assert.equal(fs.readFileSync(file,'utf8'),original)
 await app.evaluate(({dialog})=>{dialog.showMessageBox=async()=>({response:1})})
 fs.appendFileSync(file,'// user change')
 await click('Apply changes')
 await page.getByText(/Changed on disk/).waitFor()
 assert.match(fs.readFileSync(file,'utf8'),/user change/)
 fs.writeFileSync(file,original)
 await click('Apply changes')
 await page.getByText(/Applied/).waitFor()
 await click('Run tests')
 await page.locator('[role=status]').filter({hasText:'Tests passed'}).waitFor()
 await app.close()
 await launch()
 await page.locator('[role=status]').filter({hasText:'Tests passed'}).waitFor()
 await page.getByText(/Fix addition/).waitFor()
 if(process.argv.includes('--gateway')){
  await page.getByText(/FreeLLMAPI .*Connected/).waitFor()
  await click('Disconnect')
  await page.getByText(/FreeLLMAPI .*Disconnected/).waitFor()
 }
 console.log('Restart passed',dir)
 for(const width of [1150,390]){
 await page.setViewportSize({width,height:800})
 await page.screenshot({path:path.join(dir,width+'.png')})
 assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
 await page.evaluate(fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8'))
 const issues=await page.evaluate(async()=> (await window.axe.run()).violations.map(v=>v.id))
 console.log(width,issues)
 assert.deepEqual(issues,[])
 }
}
check().catch(async e=>{console.error(e.message,await page?.locator('[role=status]').textContent({timeout:1000}).catch(()=>''));process.exitCode=1}).finally(()=>app?.close())
