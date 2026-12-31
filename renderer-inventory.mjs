import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {extractFile} from '@electron/asar'
import {bundle} from './build.cjs'

// Only attribute source packages after byte-for-byte comparison with the archived renderer.
const root=path.resolve(process.argv[2])
const archive=path.join(process.argv[3]||path.join(root,'win-unpacked'),'resources','app.asar')
const modules=new Map()
const outputs=[]
for(const result of bundle(false)){
 for(const output of result.outputFiles){
  const name=path.relative(process.cwd(),output.path)
  if(!extractFile(archive,name).equals(output.contents))throw Error('Renderer differs from packaged '+name)
  outputs.push(name.replaceAll('\\','/'))
 }
 for(const meta of Object.values(result.metafile.outputs)){
  for(const [input,{bytesInOutput}] of Object.entries(meta.inputs)){
   if(!bytesInOutput)continue
   const match=/^((?:node_modules\/(?:@[^/]+\/)?[^/]+\/)+)/.exec(input)
   if(!match)continue
   const dir=match[1].slice(0,-1)
   modules.set(dir,(modules.get(dir)||0)+bytesInOutput)
  }
 }
}
if(!modules.size)throw Error('Missing renderer dependency inputs')
const packages=[]
const text=[]
for(const [dir,bytes] of modules){
 const manifest=JSON.parse(fs.readFileSync(path.join(dir,'package.json'),'utf8'))
 const {name,version,license}=manifest
 const notices=[]
 for(const file of fs.readdirSync(dir).sort()){
  if(!/^(?:licen[cs]e|notice|copying|third[-_ ]?party[-_ ]?notices?)(?:[. -].*)?$/i.test(file))continue
  const source=path.join(dir,file)
  if(!fs.lstatSync(source).isFile())continue
  const data=fs.readFileSync(source)
  notices.push({file,sha256:createHash('sha256').update(data).digest('hex')})
  text.push(name+' '+version+' / '+file+'\n\n'+data.toString('utf8'))
 }
 packages.push({dir,name,version,license,bytes,notices,reviewRequired:!license||!notices.length})
}
fs.writeFileSync(path.join(root,'renderer-inventory.json'),JSON.stringify({outputs,packages},null,2)+'\n')
fs.writeFileSync(path.join(root,'renderer-notices.txt'),text.join('\n\n')+'\n')
console.log(packages.length+' renderer dependencies, '+packages.filter(p=>p.reviewRequired).length+' require notice review')
