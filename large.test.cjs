const {test}=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const {DatabaseSync}=require('node:sqlite')
test('scan over 25k sources totaling over one GiB',{skip:process.env.ABHIFORGE_LARGE!=='1'},async()=>{
 const parent=fs.realpathSync.native(require('node:os').tmpdir())
 const root=fs.mkdtempSync(path.join(parent,'abhiforge-large-'))
 const db=new DatabaseSync(path.join(root,'.inventory.sqlite'))
 try{
  const chunk='sample project documentation\n'.repeat(9000)
  for(let i=0;i<26000;i++){
   const folder=path.join(root,'module'+Math.floor(i/500))
   if(i%500===0)fs.mkdirSync(folder)
   fs.writeFileSync(path.join(folder,i+'.md'),i<4200?chunk:'small')
  }
  fs.writeFileSync(path.join(root,'module51','end.ts'),'export function finalNeedle(){}')
  const index=require('./memory.cjs').memory(db,(r,f)=>fs.readFileSync(path.join(r,f),'utf8'),path.join)
  const stats=await index.scan(root)
  console.log(stats,'RSS',process.memoryUsage().rss)
  assert.equal(stats.total,26001)
  assert.ok(stats.bytes>1024**3)
  assert.equal(index.rows(root).find(r=>r.file.endsWith('/end.ts')).outline,'finalNeedle')
  assert.equal((await index.scan(root)).changed,0)
 }finally{
  db.close()
  if(path.dirname(root)===parent&&path.basename(root).startsWith('abhiforge-large-')&&fs.realpathSync.native(root)===root)fs.rmSync(root,{recursive:true,force:true})
 }
})
