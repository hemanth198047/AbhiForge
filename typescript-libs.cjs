const fs=require('node:fs')
const path=require('node:path')
function libraries(){
 // Electron Builder drops .d.ts from dependencies. Load the same compiler
 // inputs from a generated data file in packaged processes and workers.
 if(path.basename(__dirname)==='app.asar')return require('./dist/typescript-libs.json')
 const lib=path.dirname(require.resolve('ts-checker'))
 return fs.readdirSync(lib)
  .filter(name=>/^lib(?:\.[a-z0-9.]+)?\.d\.ts$/.test(name))
  .map(name=>[name,fs.readFileSync(path.join(lib,name),'utf8')])
}
module.exports={libraries}
