const {test}=require('node:test')
const assert=require('node:assert/strict')
const {DatabaseSync}=require('node:sqlite')
const {skills,parseSkill}=require('./skills.cjs')
test('skill approval binds content and project, selects by relevance and supports revocation',async()=>{
 const db=new DatabaseSync(':memory:')
 let text='---\nname: billing\ndescription: Pricing invoices\n---\nUse integer cents.'
 const file='guide/SKILL.md',rows=[{file}]
 const manager=skills(db,()=>text)
 const request=enable=>JSON.stringify({file,stamp:parseSkill(file,text).stamp,enable})
 const match=(root='demo',query='billing')=>manager.match(root,rows,query)
 await manager.change('demo',rows,request(true),async()=>false)
 assert.equal(match(),undefined)
 await manager.change('demo',rows,request(true),async()=>true)
 assert.equal(match().body,'Use integer cents.')
 assert.equal(match('other'),undefined)
 assert.equal(match('demo','colors'),undefined)
 text+=' More.'
 assert.equal(match(),undefined)
 await assert.rejects(manager.change('demo',rows,request(true),async()=>{text+='!';return true}),/changed/)
 await manager.change('demo',rows,request(true),async()=>true)
 await manager.change('demo',rows,request(false))
 assert.equal(match(),undefined)
 text+=' password="sample-only"'
 assert.ok(manager.list('demo',rows)[0].invalid)
 db.close()
})
