import {pathToFileURL} from 'node:url'
import {plan,run,image} from '../gradle.cjs'
export {plan,run,image}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const [mode,folder]=process.argv.slice(2)
  if(!folder||!['--plan','--run'].includes(mode))throw Error()
  const stop=new AbortController()
  process.once('SIGINT',()=>stop.abort())
  const result=mode==='--run'?await run(folder,stop.signal):await plan(folder)
  console.log(JSON.stringify(result,null,2))
  if(result.success===false)process.exitCode=1
 }catch{
  console.error('Use --plan or --run with a supported Gradle project. Check input limits and local Docker availability.')
  process.exitCode=2
 }
}
