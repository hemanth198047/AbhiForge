const fs=require('node:fs')
const path=require('node:path')
const {isUtf8}=require('node:buffer')
const ignore=require('ignore')
const {risky}=require('./memory.cjs')
const ts=require('ts-checker')
const lib=path.dirname(require.resolve('ts-checker'))
const base='/project'
const excluded=/^(node_modules|vendor|dist|build|target|coverage|profile|out|bin|obj|cache|tmp|logs|backups|secrets?|credentials?|private|generated)(\.|$)/i

// Keep the compiler on an in-memory filesystem. No plugin loader, config scripts,
// dependency downloads, file emission or implicit access to parent directories.
function snapshot(root){
 const files=new Map(),dirs=new Map()
 let bytes=0,withheld=0,visited=0
 function load(name){
  const stat=fs.lstatSync(name)
  if(!stat.isFile()||stat.nlink!==1||stat.size>4*1024**2||fs.realpathSync.native(name)!==name)return
  const data=fs.readFileSync(name)
  if(!isUtf8(data)||data.includes(0))return
  bytes+=data.length
  if(bytes>64*1024**2)throw Error('size')
  return data.toString('utf8')
 }
 function walk(rel,rules){
  const location=path.join(root,rel)
  if(fs.realpathSync.native(location)!==location)throw Error('directory')
  const virtual=path.posix.join(base,rel)
  const listing={files:[],directories:[]}
  dirs.set(virtual,listing)
  const gitignore=path.join(location,'.gitignore')
  if(fs.existsSync(gitignore)){
   const source=load(gitignore)
   if(source===undefined)throw Error('ignore')
   rules=[...rules,[rel?rel+'/':'',ignore().add(source)]]
  }
  for(const item of fs.readdirSync(location,{withFileTypes:true})){
   if(++visited>100000)throw Error('entries')
   if(item.name.startsWith('.')||excluded.test(item.name)||item.isSymbolicLink()||item.name.includes('\\'))continue
   const name=path.posix.join(rel,item.name)
   if(rules.some(([prefix,matcher])=>matcher.ignores(name.slice(prefix.length)+(item.isDirectory()?'/':''))))continue
   if(item.isDirectory()){
    listing.directories.push(item.name)
    walk(name,rules)
   }else if(item.isFile()&&/^(?:tsconfig(?:\.[\w.-]+)?\.json|.+\.(?:tsx?|mts|cts))$/i.test(item.name)){
    const text=load(path.join(location,item.name))
    if(text===undefined||risky(text)){withheld++;continue}
    if(files.size>=10000)throw Error('files')
    files.set(base+'/'+name,text)
    listing.files.push(item.name)
   }
  }
 }
 walk('',[])
 for(const name of fs.readdirSync(lib)){
  if(name==='lib.d.ts'||/^lib\.[a-z0-9.]+\.d\.ts$/.test(name))files.set('/lib/'+name,fs.readFileSync(path.join(lib,name),'utf8'))
 }
 // Only root manifest dependencies are eligible. Never scan node_modules
 // recursively or let a compiler probe open JS, native modules or scripts.
 const packages=new Set(),probes=new Map()
 const libraryCount=files.size-Array.from(dirs.values()).reduce((n,d)=>n+d.files.length,0)
 const manifest=path.join(root,'package.json')
 if(fs.existsSync(manifest)){
  const source=load(manifest)
  if(source&&!risky(source)){
   const pkg=JSON.parse(source)
   for(const field of ['dependencies','devDependencies','peerDependencies','optionalDependencies']){
    for(const name of Object.keys(pkg[field]||{})){
     if(/^(?:@[\w-]+\/)?[\w-][\w.-]*$/.test(name))packages.add(name)
    }
   }
  }
 }
 function dependency(name,dir=false){
  const prefix=base+'/node_modules/'
  if(typeof name!=='string'||!name.startsWith(prefix))return
  const parts=name.slice(prefix.length).split('/')
  const key=parts.slice(0,parts[0].startsWith('@')?2:1).join('/')
  if(!packages.has(key)||parts.some(p=>!/^@?[\w-][\w.-]*$/.test(p)||p.endsWith('.')||/^(node_modules|secrets?|credentials?|private)$/i.test(p)))return
  if(!dir&&!/\/(package\.json|[^/]+\.d\.[cm]?ts)$/.test(name))return
  const id=dir+' '+name
  if(probes.has(id))return probes.get(id)
  if(probes.size>=50000)throw Error('dependency probes')
  probes.set(id,undefined)
  const location=path.join(root,'node_modules',...parts)
  if(!fs.existsSync(location)||fs.realpathSync.native(location)!==location)return
  if(dir){
   const valid=fs.lstatSync(location).isDirectory()
   probes.set(id,valid)
   return valid
  }
  const text=load(location)
  if(text===undefined||risky(text)){withheld++;return}
  if(files.size-libraryCount>=10000)throw Error('files')
  files.set(name,text)
  probes.set(id,text)
  return text
 }
 return {files,dirs,dependency,withheld:()=>withheld}
}

function checkProject(folder){
 const root=fs.realpathSync.native(path.resolve(folder))
 if(root===path.parse(root).root)throw Error('root')
 const {files,dirs,dependency,withheld}=snapshot(root)
 const outputs=new Map(),outputDirs=new Set()
 let emitted=0
 const read=name=>files.get(name)??outputs.get(name)??dependency(name)
 const diagnostics=[],checked=new Set(),seen=new Set(),active=new Set()
 let count=0
 function issue(file,code,line){
  count++
  if(diagnostics.length<200)diagnostics.push({file:files.has(file)&&file.startsWith(base+'/')?file.slice(base.length+1):'tsconfig.json',code,line})
 }
 function report(d){
  issue(d.file?.fileName||'', 'TS'+d.code,d.file&&d.start!==undefined?d.file.getLineAndCharacterOfPosition(d.start).line+1:undefined)
 }
 const host={
  getCurrentDirectory:()=>base, useCaseSensitiveFileNames:true,
  fileExists:name=>read(name)!==undefined, readFile:read,
  directoryExists:name=>dirs.has(name)||outputDirs.has(name)||name==='/lib'||name===base+'/node_modules'||!!dependency(name,true),
  getDirectories:name=>dirs.get(name)?.directories||[],
  readDirectory:(dir,ext,exclude,include,depth)=>ts.matchFiles(dir,ext,exclude,include,true,base,depth,
   name=>dirs.get(name)||{files:[],directories:[]},name=>name),
  onUnRecoverableConfigFileDiagnostic:report
 }
 function visit(config){
  if(active.has(config)){issue(config,'CIRCULAR_REFERENCE');return}
  if(seen.has(config))return
  if(seen.size>=64)throw Error('projects')
  seen.add(config)
  active.add(config)
  const parsed=ts.getParsedCommandLineOfConfigFile(config,{},host)
  if(parsed){
   parsed.errors.forEach(report)
   for(const ref of parsed.projectReferences||[])visit(ts.resolveProjectReferencePath(ref))
   if(parsed.fileNames.length){
    const options={...parsed.options,noEmit:true,plugins:[],incremental:false,composite:false,tsBuildInfoFile:undefined}
    const compiler={
     ...host,useCaseSensitiveFileNames:()=>true,
     getCanonicalFileName:name=>name,getNewLine:()=>'\n',
     getDefaultLibFileName:o=>'/lib/'+ts.getDefaultLibFileName(o),
     getSourceFile:(name,target)=>{
      const source=read(name)
      return source===undefined?undefined:ts.createSourceFile(name,source,target)
     },
     writeFile:()=>{throw Error('write')}
    }
    if(parsed.options.composite&&!parsed.options.noEmit){
     Object.assign(options,{declaration:true,emitDeclarationOnly:true,noEmit:false,declarationMap:false,
      rootDir:parsed.options.rootDir||path.posix.dirname(config)})
    }
    const program=ts.createProgram(parsed.fileNames,options,compiler)
    for(const source of program.getSourceFiles())if(source.fileName.startsWith(base+'/'))checked.add(source.fileName)
    ts.getPreEmitDiagnostics(program).forEach(report)
    if(!options.noEmit){
     const result=program.emit(undefined,(name,text)=>{
      if(!name.startsWith(base+'/')||name.includes('/node_modules/')||path.posix.normalize(name)!==name||
         !/\.d\.[cm]?ts$/.test(name)||files.has(name)||outputs.has(name)||risky(text)){
       issue(config,'UNSAFE_DECLARATION_OUTPUT')
       return
      }
      emitted+=Buffer.byteLength(text)
      if(emitted>32*1024**2||outputs.size>=10000)throw Error('declarations')
      outputs.set(name,text)
      for(let dir=path.posix.dirname(name);dir!==base;dir=path.posix.dirname(dir))outputDirs.add(dir)
     },undefined,true)
     result.diagnostics.forEach(report)
    }
   }
  }
  active.delete(config)
 }
 visit(base+'/tsconfig.json')
 return {projects:seen.size,checked:checked.size,withheld:withheld(),count,diagnostics}
}

module.exports={checkProject}
