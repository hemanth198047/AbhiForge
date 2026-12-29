const {test}=require('node:test')
const fs=require('node:fs'),path=require('node:path')
test('desktop quality displays cross-file type findings',async()=>{
 const root=fs.mkdtempSync(path.resolve('.evidence-'))
 fs.writeFileSync(path.join(root,'a.ts'),'export const x = 1')
 fs.writeFileSync(path.join(root,'b.ts'),"import {x} from './a'; const y:string=x")
 const app=await require('./launch-test.cjs').launch(root)
 try{
  await app.evaluate(({dialog},root)=>{dialog.showOpenDialog=async()=>({filePaths:[root]})},root)
  const page=await app.firstWindow()
  page.setDefaultTimeout(15000)
  for(const name of ['Open project','Quality'])await page.getByRole('button',{name,exact:true}).click()
  await page.getByText(/TS2322 Incompatible assignment/).waitFor()
 }finally{await app.close()}
})
