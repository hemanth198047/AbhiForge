const {test}=require('node:test')
const assert=require('node:assert/strict')
const {snapshot,isolated}=require('./isolation.cjs')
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
