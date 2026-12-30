const {McpServer}=require('@modelcontextprotocol/sdk/server/mcp.js')
const {StdioServerTransport}=require('@modelcontextprotocol/sdk/server/stdio.js')
const {z}=require('zod')
const path=require('node:path').posix
const server=new McpServer({name:'abhiforge-analysis',version:'1.0.0'})
// One server per approved request. Retain paths across batches so a later
// test file can pair with a source from the first batch.
const files=[]
let active
function register(name,{description},report){
 const inputSchema={files:z.array(z.string().max(1024)).max(500),final:z.boolean()}
 server.registerTool(name,{description,inputSchema},async batch=>{
  if(active&&active!==name||files.length+batch.files.length>100000)throw Error('Invalid batch')
  active=name
  files.push(...batch.files)
  if(!batch.final)return {content:[{type:'text',text:'Received'}]}
  active='finished'
  return report()
 })
}
const reply=lines=>({content:[{type:'text',text:lines.slice(0,50).join('\n')||'No matching files'}]})
const test=/\.(test|spec)\.[^.]+$/i
register('folder_summary',{description:'Count indexed files and tests by top-level folder'},async()=>{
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
register('test_candidates',{description:'Find JS/TS sources without adjacent test or spec files'},async()=>{
 const tested=new Set(files.filter(f=>test.test(f)).map(f=>f.replace(test,'')))
 return reply(files.filter(f=>/\.[cm]?[jt]sx?$/i.test(f)&&!test.test(f)&&!tested.has(f.slice(0,-path.extname(f).length))))
})
server.connect(new StdioServerTransport()).catch(()=>process.exitCode=1)
