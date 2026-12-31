const {test}=require('node:test')
const assert=require('node:assert/strict')
const {DatabaseSync}=require('node:sqlite')
const {allowed,levels,audit,execute}=require('./controls.cjs')

test('privileged operations fail closed at each level',()=>{
 for(const [action,min] of Object.entries({interactive:2,manual:1,restore:1,apply:1,test:2,terminal:2,propose:3})){
  levels.forEach((level,i)=>assert.equal(allowed(level,action),i>=min))
  assert.equal(allowed('unknown',action),false)
 }
 assert.equal(allowed(levels[3],'shell'),false)
 assert.throws(()=>execute('.', 'git status; node --test'),/not approved/)
})
test('audit stays project scoped and excludes unexpected input',()=>{
 const db=new DatabaseSync(':memory:')
 const log=audit(db)
 log.log('a','terminal','Declined')
 log.log('b','untrusted source text','Blocked')
 assert.deepEqual(log.list('a').map(row=>row.action),['terminal'])
 assert.equal(log.list('b')[0].action,'unknown')
 db.close()
})

test('retention is per project and git is command gated',()=>{
 const db=new DatabaseSync(':memory:')
 const log=audit(db)
 log.log('other','read','Completed')
 for(let i=0;i<1002;i++)log.log('demo','git','Completed')
 assert.equal(db.prepare('SELECT count(*) n FROM audit').get().n,1001)
 assert.equal(log.list('demo').length,100)
 for(const name of ['git','stage','unstage','branch','commit']){
  assert.equal(allowed(levels[1],name),false)
  assert.equal(allowed(levels[2],name),true)
 }
 assert.equal(allowed(levels[0],'benchmark'),false)
 assert.equal(allowed(levels[2],'benchmark'),true)
 assert.ok(require('./git-bin.cjs').findGit())
 db.close()
})

test('git branch validation and unstage reject unsafe inputs',async()=>{
 const repo=require('./repository.cjs')
 await assert.rejects(repo.change(process.cwd(),'a.js','branch',{name:'bad..name',create:true},async()=>true,()=>''),/Invalid branch name/)
 await assert.rejects(repo.change(process.cwd(),'a.js','branch',{name:'-flag',create:false},async()=>true,()=>''),/Invalid branch name/)
})

test('terminal forwards process output while retaining exit status',async()=>{
 let chunks=''
 const result=await execute(process.cwd(),'node --version',undefined,text=>{chunks+=text})
 assert.equal(result.code,'0')
 assert.equal(chunks.trim(),process.version)
})
