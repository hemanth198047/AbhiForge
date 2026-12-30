const {test}=require('node:test')
const fs=require('node:fs'),path=require('node:path')
test('desktop quality displays cross-file type findings',async()=>{
 const root=fs.mkdtempSync(path.resolve('.evidence-'))
 fs.writeFileSync(path.join(root,'tsconfig.json'),'{"compilerOptions":{"noImplicitAny":true}}')
 fs.writeFileSync(path.join(root,'c.ts'),'function sample(x){return x}')
 fs.writeFileSync(path.join(root,'a.ts'),'export const x = 1')
 fs.writeFileSync(path.join(root,'b.ts'),"import {x} from './a'; const y:string=x")
 const app=await require('./launch-test.cjs').launch(root)
 try{
  await app.evaluate(({dialog},root)=>{dialog.showOpenDialog=async()=>({filePaths:[root]})},root)
  const page=await app.firstWindow()
  page.setDefaultTimeout(15000)
  for(const name of ['Open project','Quality'])await page.getByRole('button',{name,exact:true}).click()
  await page.getByText(/TS7006/).waitFor()
  await page.getByText(/TS2322 Incompatible assignment/).waitFor()
 }finally{await app.close()}
})
test('root tsconfig filters roots, resolves aliases and enables strict checks',()=>{
 const data={
  'tsconfig.json':'{ "include":["src/**/*.ts"], "exclude":["src/tmp"], "compilerOptions":{"strict":true,"baseUrl":".","paths":{"@/*":["lib/*"]}}, }',
  'src/main.ts':"import {x} from '@/data'; export function f(a){const y:string=x;return a}",
  'lib/data.ts':'export const x=42',
  'src/tmp/bad.ts':'const n: string = 4'
 }
 const check=()=>require('./quality.cjs').inspect(Object.keys(data).map(file=>({file})),file=>data[file])
 const result=check()
 const assert=require('node:assert/strict')
 assert.equal(result.checked,2)
 assert.match(JSON.stringify(result),/TS7006/)
 assert.match(JSON.stringify(result),/TS2322/)
 data['tsconfig.json']='{'
 assert.equal(check().checked,3)
 assert.match(JSON.stringify(check()),/Checking snapshot with defaults/)
})
test('desktop project check cancels and reruns with inherited settings in read-only mode',async()=>{
 const root=fs.mkdtempSync(path.resolve('.evidence-'))
 fs.writeFileSync(path.join(root,'tsconfig.json'),'{"extends":"./tsconfig.base.json"}')
 fs.writeFileSync(path.join(root,'tsconfig.base.json'),'{"compilerOptions":{"strict":true,"skipLibCheck":true}}')
 fs.writeFileSync(path.join(root,'example.ts'),'export function check(n){return n}')
 const app=await require('./launch-test.cjs').launch(root)
 try{
  await app.evaluate(({dialog},root)=>{dialog.showOpenDialog=async()=>({filePaths:[root]})},root)
  const page=await app.firstWindow()
  page.setDefaultTimeout(30000)
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  await click('Open project')
  await click('Quality')
  await click('Check TypeScript project')
  await click('Cancel scan')
  await page.getByText(/Project check cancelled/).waitFor()
  await click('Check TypeScript project')
  await page.getByText(/Files checked 1 .* Diagnostics 1/).waitFor()
  await page.getByText('TS7006',{exact:true}).waitFor()
  require('node:assert/strict').equal(fs.existsSync(path.join(root,'example.js')),false)
 }finally{await app.close()}
})
