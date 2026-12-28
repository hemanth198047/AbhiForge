const {test}=require('node:test')
const assert=require('node:assert/strict')
const {selection}=require('./ranges.cjs')
const {team}=require('./team.cjs')
test('large file range preserves surrounding bytes and missing final newline',()=>{
 const prefix='// sample\r\n'.repeat(1000)
 const source=prefix+'old\r\nlast'
 assert.equal(selection(source,'@lines 1001-1001 fix').merge('new\r\n'),prefix+'new\r\nlast')
 assert.equal(selection(source,'@lines 1002-1002 fix').merge('end\r\n'),prefix+'old\r\nend')
 for(const prompt of ['fix','@lines 0-1 fix','@lines 1-1003 fix','@lines 1-999 fix'])assert.throws(()=>selection(source,prompt))
})
test('relevant late files reach the model and eight proposals remain independent',async()=>{
 const rows=Array.from({length:6000},(_,i)=>({file:i+'.js',outline:''}))
 rows.push({file:'z.js',outline:'invoice'})
 const worker=team({run:async()=>({text:'[0]'})})
 const signal=new AbortController().signal
 assert.deepEqual((await worker.related('demo',rows,'invoice',signal)).matches,['z.js'])
 const task={role:'Backend engineer',task:'replace',files:rows.slice(0,8).map(r=>r.file)}
 const result=await worker.propose('demo',task,()=> 'old',signal,()=>{})
 assert.equal(result.changes.length,8)
 task.files.push('next.js')
 await assert.rejects(worker.propose('demo',task,()=> 'old',signal,()=>{}),/eight/)
})
