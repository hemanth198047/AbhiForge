const { Client } = require('@modelcontextprotocol/sdk/client/index.js')
const { StdioClientTransport } = require('@modelcontextprotocol/sdk/client/stdio.js')
const { risky } = require('./memory.cjs')

function assertApproved(server) {
 if (!server || !server.enabled || !server.approved) throw Error('MCP server must be enabled and approved before connecting')
 if (!server.command || /[\r\n\0;&|`$<>]/.test(server.command)) throw Error('Invalid MCP executable')
 if (!Array.isArray(server.args)) throw Error('Invalid MCP arguments')
}

async function withClient(server, cwd, fn) {
 assertApproved(server)
 const transport = new StdioClientTransport({
  command: server.command,
  args: server.args,
  cwd,
  stderr: 'ignore',
  env: { SystemRoot: process.env.SystemRoot, ELECTRON_RUN_AS_NODE: '1' }
 })
 const client = new Client({ name: 'abhiforge', version: '1.0.0' })
 try {
  await client.connect(transport, { timeout: 10000 })
  return await fn(client)
 } finally {
  await client.close().catch(() => {})
 }
}

async function discoverTools(server, cwd) {
 return withClient(server, cwd, async client => {
  const res = await client.listTools(undefined, { timeout: 10000 })
  return (res?.tools || []).slice(0, 50).map(t => ({
   name: String(t.name),
   description: String(t.description || '').slice(0, 240),
   inputSchema: t.inputSchema || {}
  }))
 })
}

async function callApprovedTool(server, cwd, toolName, argsObj) {
 if (typeof toolName !== 'string' || !toolName.trim() || toolName.length > 80) throw Error('Invalid tool name')
 const serialized = JSON.stringify(argsObj ?? {})
 if (serialized.length > 16384 || risky(serialized)) throw Error('Invalid or sensitive tool arguments')
 return withClient(server, cwd, async client => {
  const result = await client.callTool({ name: toolName, arguments: argsObj ?? {} }, undefined, { timeout: 15000 })
  const text = (result?.content || []).map(c => c.type === 'text' ? c.text : '[' + c.type + ']').join('\n')
  return {
   isError: !!result?.isError,
   output: risky(text) ? 'Output withheld for possible credentials' : text.slice(0, 16000)
  }
 })
}

module.exports = { discoverTools, callApprovedTool }
