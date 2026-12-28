const {test}=require('node:test')
const assert=require('node:assert/strict')
const {commands,execute}=require('./controls.cjs')
const fs=require('node:fs'),path=require('node:path')
const python='python -m unittest discover'
test('Python tests report failures and pass after repair without bytecode writes',{skip:!commands.has(python)},async()=>{
 const root=fs.mkdtempSync(path.resolve('.evidence-'))
 const file=path.join(root,'test_sample.py')
 for(const expected of [3,2]){
  fs.writeFileSync(file,'import unittest\nclass Sample(unittest.TestCase):\n def test_sum(self): self.assertEqual(1+1,'+expected+')\n')
  const result=await execute(root,python)
  assert.match(result.text,/Ran 1 test/)
  assert.equal(result.ok,expected===2)
 }
 assert.deepEqual(fs.readdirSync(root),['test_sample.py'])
})
test('syntax findings withhold source, MCP lists test paths only',async()=>{
 const data={'demo.ts':'const x: = 2','app.tsx':'const view = <p/>','ui.jsx':'const broken = <'}
 const report=require('./quality.cjs').inspect(Object.keys(data).map(file=>({file})),file=>data[file])
 assert.equal(report.parsed,3)
 assert.deepEqual(report.issues.map(i=>i.file),['demo.ts','ui.jsx'])
 assert.ok(!JSON.stringify(report).includes('broken'))
 const files=['lib/test_bill.py','math_test.go','AppTest.java','x.spec.ts','BillTests.cs']
 assert.equal(await require('./project-tools.cjs').inspectProject([...files,'app.py'],'test_inventory'),files.join('\n'))
})
