const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
test('desktop runs an approved 12-step module journey at both widths',async()=>{
 const root=fs.mkdtempSync(path.resolve('.evidence-journey-'))
 fs.writeFileSync(path.join(root,'index.html'),'<input><button>Save</button><output></output><script type="module" src="app.js"></script>')
 fs.writeFileSync(path.join(root,'app.js'),"import {label} from './label.mjs'; document.querySelector('button').onclick=()=>document.querySelector('output').textContent=label(document.querySelector('input').value)")
 fs.writeFileSync(path.join(root,'label.mjs'),"export const label=value=>'Saved '+value")
 const steps=['one','two','three','four'].flatMap(value=>[
  {action:'fill',selector:'input',value},{action:'click',selector:'button'},
  {action:'text',selector:'output',value:'Saved '+value}
 ])
 const app=await require('./launch-test.cjs').launch(root)
 try{
  await app.evaluate(({dialog},root)=>{
   dialog.showOpenDialog=async()=>({filePaths:[root]})
   dialog.showMessageBox=async(_,opts)=>({response:opts.message==='Allow Approved commands?'||opts.detail?.includes('/label.mjs')?1:0})
  },root)
  const page=await app.firstWindow()
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  await click('Open project')
  await click('Quality')
  await page.getByText('Browser journey',{exact:true}).click()
  await page.getByLabel('Journey JSON').fill(JSON.stringify({files:['index.html','app.js','label.mjs'],steps}))
  assert.ok(await page.getByText('Run journey',{exact:true}).isDisabled())
  await page.getByLabel('Project permission').selectOption('Approved commands')
  await click('Run journey')
  for(const width of [1100,390])await page.getByText(width+' px · Passed 12 steps').waitFor()
 }finally{await app.close()}
})
