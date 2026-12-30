import {pathToFileURL} from 'node:url'
import {checkProject} from '../project-check.cjs'
export {checkProject}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const result=checkProject(process.argv[2])
  console.log(JSON.stringify(result,null,2))
  if(result.count||result.withheld||!result.checked)process.exitCode=1
 }catch{
  console.error('Cannot check this project. Verify the folder, ignore files and snapshot limits.')
  process.exitCode=2
 }
}
