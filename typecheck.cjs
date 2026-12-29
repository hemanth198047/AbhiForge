const fs=require('node:fs')
const path=require('node:path')

// Only bundled standard libraries and filtered editor snapshots are visible.
function checkTypes(sources,issues){
 if(!sources.size)return
 const ts=require('ts-checker')
 const lib=path.dirname(require.resolve('ts-checker'))
 const files=new Map(sources)
 for(const name of fs.readdirSync(lib)){
  if(/^lib\.[a-z0-9.]+\.d\.ts$/.test(name))files.set('/lib/'+name,fs.readFileSync(path.join(lib,name),'utf8'))
 }
 const host={
  getCurrentDirectory:()=>'/project',
  getCanonicalFileName:name=>name,
  useCaseSensitiveFileNames:()=>true,
  getNewLine:()=>'\n',
  getDefaultLibFileName:()=>'/lib/lib.es2022.full.d.ts',
  fileExists:name=>files.has(name),
  readFile:name=>files.get(name),
  getSourceFile:(name,target)=>files.has(name)?ts.createSourceFile(name,files.get(name),target):undefined,
  writeFile:()=>{}
 }
 const program=ts.createProgram([...sources.keys()],{
  target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,moduleResolution:ts.ModuleResolutionKind.Bundler,
  jsx:ts.JsxEmit.Preserve,noEmit:true,types:[],strictNullChecks:true,skipLibCheck:true
 },host)
 const labels=new Map([[2322,'Incompatible assignment'],[2345,'Incompatible argument'],[2339,'Unknown property'],[2554,'Wrong argument count'],[2304,'Unknown name']])
 for(const name of sources.keys()){
  const source=program.getSourceFile(name)
  for(const d of program.getSemanticDiagnostics(source)){
   if(d.code===2307||d.code===2688)continue
   const line=source.getLineAndCharacterOfPosition(d.start??0).line+1
   issues.push({file:name.slice('/project/'.length),line,rule:'TS'+d.code+' '+(labels.get(d.code)||'Check types')})
  }
 }
}
module.exports=checkTypes
