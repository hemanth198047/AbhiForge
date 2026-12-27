const esbuild=require('esbuild')
const common={bundle:true,minify:true,loader:{'.ttf':'file'},define:{'process.env.NODE_ENV':'"production"'}}
esbuild.buildSync({...common,entryPoints:['ui.tsx'],outfile:'dist/ui.js'})
esbuild.buildSync({...common,entryPoints:['node_modules/monaco-editor/esm/vs/editor/editor.worker.js'],outfile:'dist/worker.js'})
