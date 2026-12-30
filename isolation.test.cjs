const {test}=require('node:test')
const assert=require('node:assert/strict')
const {snapshot,isolated}=require('./isolation.cjs')
test('shell runs only Test.sh in the offline container',{skip:process.env.ABHIFORGE_DOCKER!=='1'},async()=>{
 const check=source=>isolated('shell',snapshot([{file:'Test.sh'},{file:'other.sh'}],()=>source,'shell'),new AbortController().signal)
 assert.equal((await check('test "$(id -u)" = 10001\r\n')).ok,true)
 assert.equal((await check('exit 7')).code,'7')
})
test('filtered snapshot rejects unsafe, secret and empty test sets',()=>{
 for(const file of ['../test.js','/test.js','app.js'])assert.throws(()=>snapshot([{file}],()=>'', 'node'))
 assert.throws(()=>snapshot([{file:'test.js'}],()=> 'password="sample-value"','node'))
})
test('Docker Desktop offline Node and Python execution',{skip:process.env.ABHIFORGE_DOCKER!=='1'},async()=>{
 const signal=new AbortController().signal
 for(const [language,file,text] of [
  ['node','test.js',"const a=require('node:assert');a.equal(process.getuid(),10001);a.deepEqual(Object.keys(require('node:os').networkInterfaces()),['lo']);a.throws(()=>require('node:fs').writeFileSync('/forbidden','x')); console.log('passed-isolated')"],
  ['python','test_demo.py','import unittest,os\nclass Example(unittest.TestCase):\n def test_uid(self): self.assertEqual(os.getuid(),10001);print("passed-isolated")']
 ]){
  const result=await isolated(language,snapshot([{file}],()=>text,language),signal)
  assert.equal(result.ok,true,result.text)
  assert.match(result.text,/passed-isolated/)
 }
 const failure=await isolated('node',[['test.js','throw Error("synthetic failure")']],signal)
 assert.equal(failure.code,'1')
})
test('isolated TypeScript requires the exact entry and has no host fallback',()=>{
 const {commands}=require('./controls.cjs')
 assert.equal(commands.has('node --test Test.ts'),false)
 for(const file of ['test.ts','sub/Test.ts','Test.js'])assert.throws(()=>snapshot([{file}],()=>'', 'typescript'))
 assert.throws(()=>snapshot([{file:'Test.ts'}],()=> 'password="sample-value"','typescript'))
})
test('pinned offline Node executes TypeScript imports and propagates failures',{skip:process.env.ABHIFORGE_DOCKER!=='1'},async()=>{
 const signal=new AbortController().signal
 const data={'Test.ts':"import {sum} from './sum.ts'; if(sum(2,3)!==5)throw Error('wrong sum'); console.log('ts-ok')",
  'sum.ts':'export function sum(a:number,b:number):number{return a+b}','ignored.py':'pass'}
 const run=()=>isolated('typescript',snapshot(Object.keys(data).map(file=>({file})),file=>data[file],'typescript'),signal)
 const result=await run()
 assert.equal(result.ok,true,result.text)
 assert.match(result.text,/ts-ok/)
 data['sum.ts']=data['sum.ts'].replace('a+b','a-b')
 assert.equal((await run()).code,'1')
})
test('Terminal exposes Test.ts only with isolation and executes an approved snapshot',{skip:process.env.ABHIFORGE_DOCKER!=='1'},async()=>{
 const fs=require('node:fs'),path=require('node:path')
 const root=fs.mkdtempSync(path.resolve('.evidence-'))
 fs.writeFileSync(path.join(root,'Test.ts'),"const expected:number=10001; if(process.getuid()!==expected)throw Error('unexpected uid')")
 fs.writeFileSync(path.join(root,'Test.java'),'public class Test { public static void main(String[] args) { assert Value.n()==2; }}')
 fs.writeFileSync(path.join(root,'Value.java'),'class Value { static int n(){return 2;} }')
 fs.mkdirSync(path.join(root,'src/main/java'),{recursive:true})
 fs.writeFileSync(path.join(root,'src/main/java/Hello.java'),'class Hello {}')
 fs.writeFileSync(path.join(root,'build.gradle'),"plugins { id 'java' }")
 const app=await require('./launch-test.cjs').launch(root)
 try{
  await app.evaluate(({dialog},root)=>{
   dialog.showOpenDialog=async()=>({filePaths:[root]})
   dialog.showMessageBox=async(_,opts)=>({response:opts.message==='Allow Approved commands?'||opts.detail?.includes('Docker Desktop')?1:0})
  },root)
  const page=await app.firstWindow()
  page.setDefaultTimeout(30000)
  const button=name=>page.getByRole('button',{name,exact:true})
  await button('Open project').click()
  await page.getByLabel('Project permission').selectOption('Approved commands')
  await button('Terminal').click()
  const command=button('node --test Test.ts')
  assert.equal(await command.count(),0)
  assert.equal(await button('gradle --offline check').count(),0)
  assert.equal(await button('javac + java -ea Test').count(),0)
  await button('Chat').click()
  await page.getByLabel('Isolate tests').click()
  await page.getByText('Docker tests',{exact:true}).waitFor()
  await button('Terminal').click()
  await command.click()
  await button('Run command').click()
  await page.getByText(/node --test Test.ts .* Exit 0/).waitFor()
  await button('javac + java -ea Test').click()
  await button('Run command').click()
  await page.getByText(/javac .* Exit 0/).waitFor()
  assert.ok(!fs.existsSync(path.join(root,'Test.class')))
  await button('gradle --offline check').click()
  await button('Run command').click()
  await page.getByText(/gradle --offline check .* Exit 0/).waitFor({timeout:100000})
  assert.ok(!fs.existsSync(path.join(root,'build')))
 }finally{await app.close()}
})
test('isolated Java only accepts filtered sources and requires root Test.java',()=>{
 const {runtimes}=require('./isolation.cjs')
 assert.equal(runtimes.get('java -ea Test.java'),'java')
 const rows=['Test.java','src/Other.java','ignored.js'].map(file=>({file}))
 assert.deepEqual(snapshot(rows,()=>'', 'java'),[['Test.java','']])
 assert.equal(snapshot(rows,()=>'', 'javac').length,2)
 for(const file of ['sub/Test.java','../Test.java','Test.java\nBad.java'])assert.throws(()=>snapshot([{file}],()=>'', 'javac'))
 assert.throws(()=>snapshot(rows,()=> 'password="sample-value"','javac'))
})
test('offline JDK runs standalone assertions and compiles package dependencies',{skip:process.env.ABHIFORGE_DOCKER!=='1'},async()=>{
 const signal=new AbortController().signal
 const data={'Test.java':'class Test { public static void main(String[] args) { assert Test.class.desiredAssertionStatus(); System.out.println("standalone-ok"); }}'}
 const run=language=>isolated(language,snapshot(Object.keys(data).map(file=>({file})),file=>data[file],language),signal)
 let result=await run('java')
 assert.equal(result.ok,true,result.text)
 assert.match(result.text,/standalone-ok/)
 data['Test.java']='public class Test { public static void main(String[] args) { assert helper.Sum.add(2,3)==5; System.out.println("compiled-ok"); }}'
 data['source files/helper/Sum.java']='package helper; public class Sum { public static int add(int a,int b){return a+b;} }'
 result=await run('javac')
 assert.equal(result.ok,true,result.text)
 assert.match(result.text,/compiled-ok/)
 data['source files/helper/Sum.java']=data['source files/helper/Sum.java'].replace('a+b','a-b')
 result=await run('javac')
 assert.equal(result.code,'1')
 assert.match(result.text,/AssertionError/)
})
