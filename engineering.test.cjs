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

test('snapshot checks local imports and withholds diagnostic values',()=>{
 const data={'src/a.ts':'export const n = 2','src/b.ts':"import {n} from './a'\nconst value: string = n",'ok.tsx':'const a: number = [1].length; const el = <p/>'}
 const report=require('./quality.cjs').inspect(Object.keys(data).map(file=>({file})),file=>data[file])
 assert.equal(report.checked,3)
 assert.deepEqual(report.issues,[{file:'src/b.ts',line:2,rule:'TS2322 Incompatible assignment'}])
})

test('type checks skip withheld files and enforce the file cap',()=>{
 const data={'secret.ts':'const password="sample-only"'}
 for(let i=0;i<101;i++)data[i+'.ts']='export const ok = true'
 const report=require('./quality.cjs').inspect(Object.keys(data).map(file=>({file})),file=>data[file])
 assert.equal(report.checked,100)
 assert.equal(report.skipped,1)
 assert.equal(report.count,1)
 assert.match(report.issues[0].rule,/withheld/)
 assert.doesNotMatch(JSON.stringify(report),/sample-only/)
})

test('Java source runner enables assertions and leaves no class files',{skip:!commands.has('java -ea Test.java')},async()=>{
 const root=fs.mkdtempSync(path.resolve('.evidence-'))
 for(const expected of [3,2]){
  fs.writeFileSync(path.join(root,'Test.java'),'class Test { public static void main(String[] args){ assert 1+1=='+expected+'; } }')
  const result=await execute(root,'java -ea Test.java')
  assert.equal(result.ok,expected===2,result.text)
  if(!result.ok)assert.match(result.text,/AssertionError/)
 }
 assert.deepEqual(fs.readdirSync(root),['Test.java'])
 assert.throws(()=>execute(root,'java -ea Other.java'),/not approved/)
})

test('inventory streams beyond 25000 paths and caps displayed results',async()=>{
 function* paths(){
  for(let i=0;i<25010;i++)yield i+'.js'
  for(let i=0;i<70;i++)yield i+'.test.js'
 }
 const result=await require('./project-tools.cjs').inspectProject(paths(),'test_inventory')
 assert.deepEqual(result.split('\n'),Array.from({length:50},(_,i)=>i+'.test.js'))
})
