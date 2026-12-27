const {test}=require('node:test')
const assert=require('node:assert/strict')
const {DatabaseSync}=require('node:sqlite')
const {allowed,levels,audit,execute}=require('./controls.cjs')

test('privileged operations fail closed at each level',()=>{
 for(const [action,min] of Object.entries({manual:1,restore:1,apply:1,test:2,terminal:2,propose:3})){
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
