const esbuild=require('esbuild')
function bundle(write=true){
 const common={bundle:true,minify:true,write,metafile:!write,loader:{'.ttf':'file'},define:{'process.env.NODE_ENV':'"production"'}}
 return [
  esbuild.buildSync({...common,entryPoints:['ui.tsx'],outfile:'dist/ui.js'}),
  esbuild.buildSync({...common,entryPoints:['node_modules/monaco-editor/esm/vs/editor/editor.worker.js'],outfile:'dist/worker.js'})
 ]
}
if(require.main===module){
 bundle()
 const libs=require('./typescript-libs.cjs').libraries()
 if(!libs.some(([name])=>name==='lib.es5.d.ts'))throw Error('Missing TypeScript standard library')
 require('node:fs').writeFileSync('dist/typescript-libs.json',JSON.stringify(libs))
}
module.exports={bundle}
