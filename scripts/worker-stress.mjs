// Explicit live run. Each desktop test creates its own disposable project.
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

const cwd=fileURLToPath(new URL('../',import.meta.url))
const env={...process.env,ABHIFORGE_QUEUE:'1',ABHIFORGE_RETRY:'0'}
function run(...args){
 execFileSync(process.execPath,args,{cwd,env,stdio:'inherit',windowsHide:true})
}
run('--test','worker.test.cjs')
for(let cycle=1;cycle<=3;cycle++){
 console.log('Worker stress cycle',cycle,'of 3')
 run('scripts/worker-order.mjs')
 run('--test','--test-concurrency=2','--test-name-pattern=eight automatic|8 saved tasks',
     'eight-desktop.test.cjs','scheduler.test.cjs')
}
