const {test}=require('node:test')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
for(const python of [false,true]){
 const name=python?'options.py':'options.ts'
 test('desktop selects, approves and restores '+name,async()=>{
 const root=fs.mkdtempSync(path.resolve('.evidence-'))
 const file=path.join(root,name)
 const prefix=(python?'# unrelated source\n':'// unrelated source\n').repeat(1000)
 const source=prefix+(python?'def enabled():\n    return False\n# end\n':'export const enabled = false;\n// end\n')
 fs.writeFileSync(file,source)
 const app=await require('./launch-test.cjs').launch(root)
 try{
  await app.evaluate(({dialog},root)=>{
   dialog.showOpenDialog=async()=>({filePaths:[root]})
   dialog.showMessageBox=async()=>({response:1})
  },root)
  const page=await app.firstWindow()
  page.setDefaultTimeout(30000)
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  await click('Open project')
  await page.getByLabel('Project permission').selectOption('Workspace edit')
  await click(name)
  await page.getByLabel('Development instruction').fill(python?'Change enabled to return True. Keep the two-line Python function and four spaces of indentation.':'Set enabled to true. Keep the named export and semicolon.')
  await click('Generate edit')
  await page.getByText(name+' @lines 1001-'+(python?1002:1001),{exact:true}).waitFor({timeout:120000})
  assert.ok(fs.readFileSync(file,'utf8')===source)
  await click('Apply changes')
  await page.getByText(/Checkpoint .*Local/).click()
  assert.ok(fs.readFileSync(file,'utf8')===(python?source.replace('False','True'):source.replace('false','true')))
  await click('Restore checkpoint')
  await page.getByText('Checkpoint restored',{exact:false}).first().waitFor()
  assert.ok(fs.readFileSync(file,'utf8')===source)
 }finally{await app.close()}
})
}
