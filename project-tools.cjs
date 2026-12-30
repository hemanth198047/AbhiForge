const {Client}=require('@modelcontextprotocol/sdk/client/index.js')

async function inspectProject(files,name){
 if(!['test_inventory','folder_summary','test_candidates'].includes(name))throw Error('Unknown project tool')
 const inventory=name==='test_inventory'
 const {StdioClientTransport}=require('@modelcontextprotocol/sdk/client/stdio.js')
 const transport=new StdioClientTransport({
  command:process.execPath,args:[inventory?require.resolve('./inventory-server.cjs'):require.resolve('./analysis-server.cjs')],
  env:{ELECTRON_RUN_AS_NODE:'1'},stderr:'ignore',cwd:require('node:path').dirname(process.execPath)
 })
 const client=new Client({name:'abhiforge',version:'1.0.0'})
 try{
  await client.connect(transport,{timeout:10000})
  const found=[]
  let batch=[]
  async function send(final=false){
   const result=await client.callTool({name,arguments:inventory?{files:batch}:{files:batch,final}},undefined,{timeout:10000})
   if(result.isError)throw Error('Test inventory failed')
   const text=result.content[0].text
   if((inventory||final)&&text!=='No matching files')found.push(...text.split('\n'))
   batch=[]
  }
  for(const file of files){
   batch.push(file)
   if(batch.length===500)await send()
   if(found.length>=50)break
  }
  if(batch.length||!inventory)await send(true)
  return found.slice(0,50).join('\n')||'No matching files'
 }finally{await client.close()}
}
module.exports={inspectProject}
