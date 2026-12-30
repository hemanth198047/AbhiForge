const {test}=require('node:test')
const assert=require('node:assert/strict')
const {selection}=require('./ranges.cjs')
const {team}=require('./team.cjs')
test('qualified selections preserve surrounding Zod and node-gyp sources',()=>{
 const fs=require('node:fs'),path=require('node:path')
 const root=fs.mkdtempSync(path.resolve('.evidence-selection-'))
 for(const [file,name,expected,ambiguous] of [
  ['zod/src/v4/core/util.ts','defineLazyInternal.proto','const proto = Object.getPrototypeOf(inst._zod);','proto'],
  ['node-gyp/gyp/pylib/gyp/common.py','WriteOnDiff.Writer.close','def close(self):','Writer.close'],
  ['node-gyp/gyp/pylib/gyp/common.py','GetCompilerPredefines.replace_sep','def replace_sep(s):','replace_sep']
 ]){
  const copy=path.join(root,path.basename(file))
  fs.copyFileSync(path.join('node_modules',file),copy)
  const source=fs.readFileSync(copy,'utf8')
  const pick=key=>selection(source,'change '+key,copy)
  const result=pick(name)
  assert.ok(result.text.trimStart().startsWith(expected))
  assert.equal(result.merge(result.text),source)
  assert.equal(result.merge(result.text.replace(expected,expected+' ')),source.replace(expected,expected+' '))
  assert.throws(()=>pick(ambiguous),/Name one/)
 }
})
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
 const calls=[]
 const worker=team({run:async(root,models)=>{calls.push(models[0]);return {text:'[0]'}}})
 const signal=new AbortController().signal
 assert.deepEqual((await worker.related('demo',rows,'invoice',signal)).matches,['z.js'])
 const task={secondReview:true,role:'Backend engineer',task:'replace',files:rows.slice(0,8).map(r=>r.file)}
 const result=await worker.propose('demo',task,()=> 'old',signal,()=>{})
 assert.equal(result.changes.length,8)
 assert.equal(calls.at(-1),'llama3.2:1b')
 assert.equal(calls.at(-2),'qwen2.5-coder:14b')
 task.files.push('next.js')
 await assert.rejects(worker.propose('demo',task,()=> 'old',signal,()=>{}),/eight/)
})

test('parallel team bounds in-flight work, preserves order and stops on failure',async()=>{
 for(const fail of [false,true]){
  let active=0,peak=0,calls=0
  const worker=team({run:async()=>{
   const id=calls++
   active++
   peak=Math.max(active,peak)
   try{
    await new Promise(resolve=>setTimeout(resolve,id===1?10:2))
    if(fail&&id===2)throw Error('fixture stopped')
    return {text:'const value = '+id}
   }finally{active--}
  }})
  const files=['a.js','b.js','c.js','d.js']
  const job=worker.propose('demo',{files,parallel:true,role:'Backend engineer',task:'update'},()=> 'old',new AbortController().signal,()=>{})
  if(fail){
   await assert.rejects(job,/fixture stopped/)
   assert.equal(calls,3)
  }else{
   const result=await job
   assert.deepEqual(result.changes.map(c=>c.file),files)
   assert.equal(calls,6)
  }
  assert.equal(active,0)
  assert.equal(peak,2)
 }
})

test('multi-megabyte range preserves exact surrounding bytes',()=>{
 const prefix='// line\r\n'.repeat(300000)
 const source=prefix+'old\r\nend'
 const edit=selection(source,'@lines 300001-300001 replace')
 assert.equal(edit.text,'old\r\n')
 assert.equal(edit.merge('new\r\n'),prefix+'new\r\nend')
 assert.throws(()=>selection(source,'@lines 300003-300003 missing'),/Invalid/)
})

test('team edits ranges in distinct large files without changing other lines',async()=>{
 const worker=team({run:async()=>({text:'  return 2'})})
 const signal=new AbortController().signal
 const prefix='// retained\r\n'.repeat(2000)+'function f(){\r\n'
 const read=()=>prefix+'  return 1\r\n}'
 const assignment={parallel:true,role:'Backend engineer',task:'update',files:['one.js @lines 2002-2002','two.js @lines 2002-2002']}
 const result=await worker.propose('demo',assignment,read,signal,()=>{})
 assert.deepEqual(result.changes.map(c=>c.file),['one.js','two.js'])
 for(const c of result.changes)assert.equal(c.after,prefix+'  return 2\r\n}')
 assignment.files[1]='ONE.js @lines 1-2'
 await assert.rejects(worker.propose('demo',assignment,read,signal,()=>{}),/distinct/)
})

test('automatic TS selection keeps exact boundaries and refuses ambiguous targets',()=>{
 const header='// filler\r\n'.repeat(700)
 const fn='export function total(x: number){\r\n return x+1\r\n}\r\n'
 const tail='export const limit=1'
 const source=header+fn+tail
 const choose=task=>selection(source,task,'cart.ts')
 const edit=choose('Fix total')
 assert.equal(edit.automatic,'@lines 701-703')
 assert.equal(edit.text,fn)
 assert.equal(edit.merge('new\r\n'),header+'new\r\n'+tail)
 assert.equal(choose('Change limit').merge('new\r\n'),header+fn+'new')
 assert.throws(()=>choose('fix total and limit'),/Multiple/)
 assert.throws(()=>choose('fix subtotal'),/Name one/)
 assert.throws(()=>selection(header+'let a=1; let b=2','change a','a.js'),/shares/)
 assert.throws(()=>selection('const big="'+ 'x'.repeat(6100)+'"','update big','a.js'),/exceeds/)
 assert.equal(selection(source,'@lines 702-702 fix total and limit','cart.ts').text,' return x+1\r\n')
})

test('automatic Python ranges include decorators, async definitions and qualified methods',()=>{
 const prefix='# unrelated\r\n'.repeat(700)
 const first='@memoize\r\nasync def get_total(x):\r\n    return x\r\n'
 const method='    @staticmethod\r\n    def cost():\r\n        return 1\r\n'
 const source=prefix+first+'\r\nclass Basket:\r\n'+method+'    def other(self): pass\r\n'
 const choose=task=>selection(source,task,'billing.py')
 const lf=prefix+'def enabled():\n    return False\n# end\n'
 assert.equal(selection(lf,'Fix enabled','a.py').text,'def enabled():\n    return False\n')
 assert.equal(choose('Fix get_total.').text,first)
 assert.equal(choose('Fix Basket.cost').text,method)
 assert.equal(choose('Fix Basket.cost').automatic,'@lines 706-708')
 assert.throws(()=>choose('Fix Basket.cost').merge('def cost(): pass'),/indentation/)
 assert.throws(()=>choose('Fix get_total and Basket.cost'),/Multiple/)
 assert.throws(()=>choose('Fix cost'),/Name one/)
 assert.throws(()=>selection(source+'def broken(:','Fix Basket','a.py'),/syntax/)
 assert.equal(selection(prefix+'def last(): pass','fix last','a.py').merge('def last(): return 1\n'),prefix+'def last(): return 1')
})

test('qualified JS/TS methods select the requested class and reject overloads',()=>{
 const prefix='// context\n'.repeat(800)
 const first='class First {\n  total(){return 1}\n}\n'
 const method='  async total(x: number){\n    return x\n  }\n'
 const source=prefix+first+'export class Second {\n'+method+'}'
 const pick=prompt=>selection(source,prompt,'bill.ts')
 assert.equal(pick('Fix Second.total.').text,method)
 assert.equal(pick('Change First.total').text,'  total(){return 1}\n')
 assert.throws(()=>pick('Change total'),/Name one/)
 assert.throws(()=>pick('Change First.total and Second.total'),/Multiple/)
 assert.throws(()=>selection(prefix+'class A {\n f(x:string):string;\n f(x:any){ return x }\n}', 'fix A.f','a.ts'),/Multiple/)
 assert.throws(()=>selection(prefix+'class A { f(){return 2} }','fix A.f','a.js'),/shares/)
})
test('nested declarations require qualified names and preserve surrounding code',()=>{
 const prefix='// preserved\n'.repeat(600)
 const nested='   function compute(){return 1}\n'
 const source=prefix+'namespace Shop {\n export class Cart {\n  total(){\n'+nested+'   return compute()\n  }\n }\n}\n'
 const choose=task=>require('./ranges.cjs').selection(source,task,'shop.ts')
 assert.equal(choose('fix Shop.Cart.total.compute').text,nested)
 assert.throws(()=>choose('fix compute'),/top-level/)
 assert.throws(()=>choose('fix Shop.Cart.total and Shop.Cart.total.compute'),/Multiple/)
 const fn=prefix+'const factory=()=>{\n const value=1\n return value\n}\n'
 assert.equal(require('./ranges.cjs').selection(fn,'change factory.value','a.js').text,' const value=1\n')
})
test('explicit overload groups require adjacent signatures and a single implementation',()=>{
 const prefix='// retained\n'.repeat(600)
 const group='function total(x:number):number;\nfunction total(x:string):string;\nfunction total(x:any){return x}\n'
 const pick=(text,task)=>selection(prefix+text,task,'a.ts')
 assert.equal(pick(group,'fix total overloads').text,group)
 assert.throws(()=>pick(group,'fix total'),/Multiple/)
 assert.throws(()=>pick(group.replace('function total(x:any)','const extra=1;\nfunction total(x:any)'),'fix total overloads'),/Multiple/)
 assert.throws(()=>pick(group.split('function total(x:any)')[0],'fix total overloads'),/missing/)
 const methods=group.replaceAll('function ','  ')
 assert.equal(pick('class A {\n'+methods+'}\n','fix A.total overloads').text,methods)
 assert.throws(()=>pick('class A {\n'+methods.replace('total','static total')+'}\n','fix A.total overloads'),/Multiple/)
})
test('qualified Python names include nested classes and decorated inner functions',()=>{
 const inner='            @log\n            def cost():\n                return 1\n'
 const source='# context\n'.repeat(800)+'class Shop:\n    class Cart:\n        def total(self):\n'+inner+'            return cost()\n'
 const pick=task=>selection(source,task,'cart.py')
 assert.equal(pick('fix Shop.Cart.total.cost').text,inner)
 assert.throws(()=>pick('fix cost'),/Name one/)
 assert.throws(()=>pick('fix Shop.Cart.total.cost and Shop.Cart.total'),/Multiple/)
})
