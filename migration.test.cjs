const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const {_electron}=require('playwright')
const {DatabaseSync}=require('node:sqlite')
const {spawnSync}=require('node:child_process')

function history(profile,project,seed=false){
 const file=path.join(profile,'sessions.sqlite')
 const db=new DatabaseSync(file)
 try{
  if(seed){
   db.exec('BEGIN')
   const add=db.prepare('INSERT INTO checkpoints(root,file,original,replacement,created) VALUES(?,?,?,?,?)')
   for(let i=0;i<2500;i++)add.run(project,'history'+i+'.js','a'.repeat(4096),'b'.repeat(4096),i)
   db.exec('COMMIT')
  }
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok')
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM checkpoints WHERE root=? AND length(original)=4096 AND length(replacement)=4096').get(project).n,2500)
 }finally{db.close()}
}

test('0.5.0 history upgrades and a pre-upgrade copy reopens in 0.5.0',{skip:process.env.ABHIFORGE_MIGRATION!=='1'},async()=>{
 const root=fs.mkdtempSync(path.resolve('.evidence-'))
 const project=path.join(root,'project'),profile=path.join(root,'original'),backup=path.join(root,'backup')
 fs.mkdirSync(project)
 const file=path.join(project,'entry.js')
 const before='module.exports = 1\n'
 fs.writeFileSync(file,before)
 async function session(folder,version,data,step){
  const executablePath=path.resolve(folder,'win-unpacked','AbhiForge.exe')
  console.log('Migration fixture',step,version)
  const app=await _electron.launch({executablePath,timeout:120000,args:['--disable-gpu','--user-data-dir='+data]})
  const watchdog=setTimeout(()=>app.process().kill(),120000)
  try{
   assert.equal(await app.evaluate(({app})=>app.getVersion()),version)
   await app.evaluate(({dialog},project)=>{
    dialog.showOpenDialog=async()=>({filePaths:[project]})
    dialog.showMessageBox=async(_,opts)=>({response:opts.message==='Allow Workspace edit?'?1:0})
   },project)
   const page=await app.firstWindow({timeout:60000})
   page.setDefaultTimeout(30000)
   const click=name=>page.getByRole('button',{name,exact:true}).click()
   if(step==='seed'){
    await click('Open project')
    await click('entry.js')
    await page.getByLabel('Project permission').selectOption('Workspace edit')
    await click('Memory')
    await page.getByLabel('Project notes').fill('Before upgrade')
    await click('Save notes')
    await click('Chat')
    await page.evaluate(()=>window.forge.run('manual','module.exports = 2\n'))
   }else{
    await page.getByText('Pending edits (1)',{exact:true}).waitFor()
    assert.equal(await page.getByLabel('Project permission').inputValue(),'Workspace edit')
    await click('Memory')
    await page.getByText(/^1 indexed /).waitFor()
    const notes=page.getByLabel('Project notes')
    assert.equal(await notes.inputValue(),step==='restart'?'After upgrade':'Before upgrade')
    if(step==='upgrade'){
     await notes.fill('After upgrade')
     await click('Save notes')
     await click('Chat')
    }
   }
   assert.equal(fs.readFileSync(file,'utf8'),before)
  }finally{
   try{await app.close()}finally{clearTimeout(watchdog)}
  }
 }
 await session('release','0.5.0',profile,'seed')
 history(profile,project,true)
 fs.cpSync(profile,backup,{recursive:true})
 // Simulate process loss in an uncommitted write on the disposable copy.
 const interrupted=spawnSync(process.execPath,['-e',`
  const db=new (require('node:sqlite').DatabaseSync)(process.argv[1])
  db.exec("PRAGMA cache_size=32; BEGIN IMMEDIATE; UPDATE checkpoints SET original='interrupted'")
  process.exit(73)
 `,path.join(profile,'sessions.sqlite')],{windowsHide:true,timeout:30000})
 assert.equal(interrupted.status,73)
 const current=process.env.ABHIFORGE_TEST_RELEASE||'release/phase52'
 await session(current,'0.7.0',profile,'upgrade')
 history(profile,project)
 await session(current,'0.7.0',profile,'restart')
 history(profile,project)
 const restored=path.join(root,'restored')
 fs.cpSync(backup,restored,{recursive:true})
 assert.deepEqual(fs.readFileSync(path.join(backup,'sessions.sqlite')),fs.readFileSync(path.join(restored,'sessions.sqlite')))
 await session('release','0.5.0',restored,'rollback')
 history(restored,project)
})
