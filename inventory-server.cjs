const {McpServer}=require('@modelcontextprotocol/sdk/server/mcp.js')
const {StdioServerTransport}=require('@modelcontextprotocol/sdk/server/stdio.js')
const {z}=require('zod')
const server=new McpServer({name:'abhiforge-test-discovery',version:'1.0.0'})
server.registerTool('test_inventory',{
 description:'List likely tests from project-relative paths',
 inputSchema:{files:z.array(z.string().max(1024)).max(25000)}
},async({files})=>({
 content:[{type:'text',text:files.filter(file=>/\.(test|spec)\.[^.]+$|(?:^|\/)test_[^/]+\.py$|_test\.(py|go|rs)$|Tests?\.(cs|java)$/i.test(file)).slice(0,50).join('\n')||'No matching files'}]
}))
server.connect(new StdioServerTransport()).catch(()=>{process.exitCode=1})
