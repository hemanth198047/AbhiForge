const fs=require('node:fs')
const path=require('node:path')

// Only bundled standard libraries and filtered editor snapshots are visible.
function checkTypes(sources,issues,config){
 if(!sources.size)return 0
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
 let roots=[...sources.keys()],options={}
 if(config!==undefined){
  const warn=rule=>issues.push({file:'tsconfig.json',rule})
  try{
   const parsed=ts.parseConfigFileTextToJson('tsconfig.json',config)
   if(parsed.error)throw Error()
   const {compilerOptions={},include,exclude,files:explicit,extends:base,references}=parsed.config
   if(base||references)warn('Snapshot ignores inherited configs and project references')
   const supported=['strict','strictNullChecks','noImplicitAny','noImplicitReturns','noUnusedLocals','noUnusedParameters','noUncheckedIndexedAccess','exactOptionalPropertyTypes','baseUrl','paths','allowSyntheticDefaultImports','esModuleInterop','noImplicitOverride','strictFunctionTypes','strictPropertyInitialization','strictBindCallApply','noFallthroughCasesInSwitch']
   const filtered=Object.fromEntries(Object.entries(compilerOptions).filter(([key])=>supported.includes(key)))
   const entries=dir=>{
    const files=[],dirs=new Set()
    for(const name of sources.keys()){
     const rel=path.posix.relative(dir,name)
     if(rel.startsWith('../'))continue
     if(rel.includes('/'))dirs.add(rel.split('/')[0])
     else files.push(rel)
    }
    return {files,directories:[...dirs]}
   }
   const settings=ts.parseJsonConfigFileContent({
    compilerOptions:filtered,...(include===undefined?{}:{include}),...(exclude===undefined?{}:{exclude}),
    ...(explicit===undefined?{}:{files:explicit})
   },{...host,useCaseSensitiveFileNames:true,readDirectory:(dir,extensions,excluded,included,depth)=>
    ts.matchFiles(dir,extensions,excluded,included,true,'/project',depth,entries,x=>x)
   },'/project')
   if(settings.errors.length)throw Error()
   options=settings.options
   roots=settings.fileNames.filter(name=>sources.has(name))
   if(roots.length!==settings.fileNames.length)warn('Some configured files are outside the snapshot')
  }catch{warn('Unable to use configuration. Checking snapshot with defaults')}
 }
 const program=ts.createProgram(roots,{
  target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,moduleResolution:ts.ModuleResolutionKind.Bundler,
  jsx:ts.JsxEmit.Preserve,noEmit:true,types:[],strictNullChecks:options.strict??true,...options,skipLibCheck:true
 },host)
 const labels=new Map([[2322,'Incompatible assignment'],[2345,'Incompatible argument'],[2339,'Unknown property'],[2554,'Wrong argument count'],[2304,'Unknown name']])
 let checked=0
 for(const name of sources.keys()){
  const source=program.getSourceFile(name)
  if(!source)continue
  checked++
  for(const d of program.getSemanticDiagnostics(source)){
   if(d.code===2307||d.code===2688)continue
   const line=source.getLineAndCharacterOfPosition(d.start??0).line+1
   issues.push({file:name.slice('/project/'.length),line,rule:'TS'+d.code+' '+(labels.get(d.code)||'Check types')})
  }
 }
 return checked
}
module.exports=checkTypes
