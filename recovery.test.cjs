const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {DatabaseSync}=require('node:sqlite')
const {recovery}=require('./recovery.cjs')

test('invalid, foreign and interrupted restores preserve current history', t=>{
 const folder=fs.mkdtempSync(path.resolve('.evidence-'))
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 db.exec(`
  CREATE TABLE sessions(root PRIMARY KEY,data);
  CREATE TABLE notes(root PRIMARY KEY,text);
  CREATE TABLE proposals(root,file,before,after);
  CREATE TABLE checkpoints(root,file,original,replacement,head,created,restored);
  INSERT INTO sessions VALUES ('demo','{"root":"demo","permission":"Workspace edit"}');
  INSERT INTO notes VALUES ('demo','initial');
  INSERT INTO proposals VALUES ('demo','a.js','old','new');
 `)
 // Identity adapter for database tests. Windows encryption is covered by release.test.cjs.
 const store=recovery(db,folder,{
  isEncryptionAvailable:()=>true,encryptString:s=>Buffer.from(s),decryptString:b=>b.toString()
 })
 const id=store.backup('demo')
 db.exec("UPDATE notes SET text='latest'; DELETE FROM proposals")
 const note=()=>db.prepare('SELECT text FROM notes').get().text
 assert.throws(()=>store.restore('other',id),/different project/)
 assert.throws(()=>store.restore('demo','../'+id),/unavailable/)
 assert.equal(store.list().length,1)
 db.exec("CREATE TRIGGER reject_insert BEFORE INSERT ON proposals BEGIN SELECT RAISE(ABORT,'interrupted'); END")
 assert.throws(()=>store.restore('demo',id),/interrupted/)
 assert.equal(note(),'latest')
 assert.equal(store.list().length,2)
 db.exec('DROP TRIGGER reject_insert')
 const safety=store.list().find(name=>name!==id)
 assert.equal(store.restore('demo',id).permission,'Read only')
 assert.equal(note(),'initial')
 store.restore('demo',safety)
 assert.equal(note(),'latest')
 fs.writeFileSync(path.join(folder,'backups',id),'corrupt')
 assert.throws(()=>store.restore('demo',id))
 assert.equal(note(),'latest')
})
