const {McpServer}=require('@modelcontextprotocol/sdk/server/mcp.js')
const {Client}=require('@modelcontextprotocol/sdk/client/index.js')
const {InMemoryTransport}=require('@modelcontextprotocol/sdk/inMemory.js')
const path=require('node:path').posix

async function inspectProject(files,name){
 if(name==='test_inventory'){
  const {StdioClientTransport}=require('@modelcontextprotocol/sdk/client/stdio.js')
  const transport=new StdioClientTransport({
   command:process.execPath,args:[require.resolve('./inventory-server.cjs')],
   env:{ELECTRON_RUN_AS_NODE:'1'},stderr:'ignore',cwd:require('node:path').dirname(process.execPath)
  })
  const client=new Client({name:'abhiforge',version:'1.0.0'})
  try{
   await client.connect(transport,{timeout:10000})
   const found=[]
   let batch=[]
   async function send(){
    const result=await client.callTool({name,arguments:{files:batch}},undefined,{timeout:10000})
    if(result.isError)throw Error('Test inventory failed')
    const text=result.content[0].text
    if(text!=='No matching files')found.push(...text.split('\n'))
    batch=[]
   }
   for(const file of files){
    batch.push(file)
    if(batch.length===500)await send()
    if(found.length>=50)break
   }
   if(batch.length)await send()
   return found.slice(0,50).join('\n')||'No matching files'
  }finally{await client.close()}
 }
 const server=new McpServer({name:'abhiforge-project',version:'1.0.0'})
 const client=new Client({name:'abhiforge',version:'1.0.0'})
 const reply=lines=>({content:[{type:'text',text:lines.slice(0,50).join('\n')||'No matching files'}]})
 const test=/\.(test|spec)\.[^.]+$/i
 server.registerTool('folder_summary',{description:'Count indexed files and tests by top-level folder'},async()=>{
  const folders=new Map()
  for(const file of files){
   const key=file.includes('/')?file.split('/')[0]:'(root)'
   const counts=folders.get(key)||{total:0,tests:0}
   counts.total++
   if(test.test(file))counts.tests++
   folders.set(key,counts)
  }
  return reply([...folders].sort((a,b)=>b[1].total-a[1].total).map(([key,v])=>key+' · '+v.total+' files · '+v.tests+' tests'))
 })
 server.registerTool('test_candidates',{description:'Find JS/TS sources without adjacent test or spec files'},async()=>{
  const tested=new Set(files.filter(f=>test.test(f)).map(f=>f.replace(test,'')))
  return reply(files.filter(f=>/\.[cm]?[jt]sx?$/i.test(f)&&!test.test(f)&&!tested.has(f.slice(0,-path.extname(f).length))))
 })
 const [a,b]=InMemoryTransport.createLinkedPair()
 try{
  await server.connect(a)
  await client.connect(b)
  const {tools}=await client.listTools()
  if(!tools.some(t=>t.name===name))throw Error('Unknown project tool')
  const result=await client.callTool({name,arguments:{}})
  if(result.isError)throw Error('Project tool failed')
  return result.content[0].text
 }finally{await Promise.allSettled([client.close(),server.close()])}
}
module.exports={inspectProject}
