import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {prepare,execute,safeRead} from '../journey.cjs'
export {prepare}
export async function run(folder,spec){return execute(prepare(folder,spec))}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const [mode,folder,config]=process.argv.slice(2)
  if(mode!=='--run'||!folder||!config)throw Error()
  const results=await run(folder,JSON.parse(safeRead(path.resolve(config))))
  console.log(JSON.stringify(results,null,2))
  if(!results.every(row=>row.passed))process.exitCode=1
 }catch{
  console.error('Check the project folder, explicit file list, journey and local Edge installation.')
  process.exitCode=2
 }
}
