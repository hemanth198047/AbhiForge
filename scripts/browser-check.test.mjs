import {test} from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import fs from 'node:fs'
import {run,prepare} from './browser-check.mjs'
function fixture(){
 const root=fs.mkdtempSync(path.resolve('.evidence-browser-'))
 const write=(file,data)=>fs.writeFileSync(path.join(root,file),data)
 write('index.html','<link rel="stylesheet" href="ui.css"><input id="name"><button>Save</button><output></output><label><input type="checkbox" id="done">Done</label><script type="module" src="app.js"></script>')
 write('app.js',"import {label} from './format.mjs'; document.querySelector('button').onclick=()=>document.querySelector('output').textContent=label(document.querySelector('#name').value)")
 write('format.mjs',"export const label=name=>'Saved '+name")
 write('ui.css','body{max-width:100%}input,button{display:block}')
 const spec={files:['index.html','app.js','format.mjs','ui.css'],steps:[
  {action:'fill',selector:'#name',value:'demo'},
  {action:'click',selector:'button'},
  {action:'text',selector:'output',value:'Saved demo'},
  {action:'click',selector:'#done'},
  {action:'checked',selector:'#done'}
 ]}
 return {root,spec,write}
}
test('journeys reject traversal, implicit scripts, oversized lists and possible credentials',()=>{
 const {root,spec,write}=fixture()
 for(const file of ['../a.js','http://example.invalid/a.js','a.exe','.env','index.html'])assert.throws(()=>prepare(root,{...spec,files:[...spec.files,file]}))
 assert.throws(()=>prepare(root,{...spec,steps:[{action:'eval',selector:'body'}]}))
 assert.throws(()=>prepare(root,{...spec,steps:Array(31).fill(spec.steps[2])}))
 write('app.js','const password="example-only"')
 assert.throws(()=>prepare(root,spec))
})
test('module journey exercises form and checkbox in two fresh contexts',async()=>{
 const {root,spec}=fixture()
 const results=await run(root,spec)
 assert.deepEqual(results.map(x=>x.width),[1100,390])
 for(const result of results)assert.ok(result.passed&&result.steps===5,JSON.stringify(result))
})
test('unlisted local module stays blocked and failed assertions withhold values',async()=>{
 const {root,spec}=fixture()
 spec.files.splice(2,1)
 spec.steps=[{action:'visible',selector:'#name'}]
 const results=await run(root,spec)
 for(const result of results)assert.ok(result.blocked>0&&!result.passed,JSON.stringify(result))
 assert.doesNotMatch(JSON.stringify(results),/demo|format.mjs/)
})
test('a second page can load only from the manifest and failed checks return the step number',async()=>{
 const {root,spec,write}=fixture()
 write('index.html','<a href="next.html">Next</a>')
 write('next.html','<h1>Private fixture title</h1><input type="checkbox">')
 spec.files=['index.html','next.html']
 spec.steps=[{action:'click',selector:'a'},{action:'visible',selector:'h1'},{action:'checked',selector:'input'}]
 const results=await run(root,spec)
 for(const result of results)assert.equal(result.failedStep,3)
 assert.doesNotMatch(JSON.stringify(results),/Private fixture title/)
})
