import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {listPackage,extractFile} from '@electron/asar'

const root=path.resolve(process.argv[2])
const workspace=path.dirname(fileURLToPath(import.meta.url))
const resources=path.join(root,'win-unpacked','resources')
const archive=path.join(resources,'app.asar')
const entries=listPackage(archive).map(name=>name.replaceAll('\\','/').replace(/^\//,''))
const packages=[]
const noticeText=[]
const read=name=>extractFile(archive,path.normalize(name))
const sha256=data=>createHash('sha256').update(data).digest('hex')
for(const file of entries){
 if(!/(?:^|\/)node_modules\/(?:@[^/]+\/)?[^/]+\/package\.json$/.test(file))continue
 const dir=path.posix.dirname(file)
 const manifest=JSON.parse(read(file))
 const notices=entries.filter(name=>path.posix.dirname(name)===dir&&/^(?:licen[cs]e|notice|copying|third[-_ ]?party[-_ ]?notices?)(?:[. -].*)?$/i.test(path.posix.basename(name)))
 const license=typeof manifest.license==='string'?manifest.license:null
 for(const notice of notices)noticeText.push(manifest.name+' '+manifest.version+' / '+notice+'\n\n'+read(notice).toString('utf8'))
 let readmeEvidence
 if(!notices.length&&['imurmurhash','natural-compare','@humanfs/types'].includes(manifest.name)&&dir==='node_modules/'+manifest.name){
  const installed=path.join(workspace,dir)
  const local=JSON.parse(fs.readFileSync(path.join(installed,'package.json'),'utf8'))
  const file=path.join(installed,'README.md')
  if(local.version===manifest.version&&local.name===manifest.name&&fs.existsSync(file)){
   const text=fs.readFileSync(file,'utf8')
   const start=text.search(/^(?:## )?Licen[cs]e(?: \(MIT\))?\s*$/im)
   if(start>=0){
    readmeEvidence={source:dir+'/README.md',sha256:sha256(text)}
    noticeText.push(manifest.name+' '+manifest.version+' / local README license section (review required)\n\n'+text.slice(start))
   }
  }
 }
 packages.push({dir,name:manifest.name,version:manifest.version,license,notices,readmeEvidence,reviewRequired:!license||!notices.length})
}
if(!packages.length)throw Error('No package manifests found')
const binary='node_modules/opencode-windows-x64/bin/opencode.exe'
const external=path.join(resources,'app.asar.unpacked',binary)
const report={
 version:JSON.parse(read('package.json')).version,
 archiveSha256:sha256(fs.readFileSync(archive)),
 desktopNotices:['LICENSE.electron.txt','LICENSES.chromium.html'].map(file=>({
  file,sha256:sha256(fs.readFileSync(path.join(root,'win-unpacked',file)))
 })),
 platformBinary:{file:binary,sha256:sha256(fs.readFileSync(external))},
 scope:'Package manifests and top-level notice filenames in the desktop archive. Bundled renderer code, binary contents and legal compliance require separate review.',
 packages
}
fs.writeFileSync(path.join(root,'runtime-inventory.json'),JSON.stringify(report,null,2)+'\n')
fs.writeFileSync(path.join(root,'runtime-notices.txt'),noticeText.join('\n\n')+'\n')
console.log(packages.length+' packaged dependencies, '+packages.filter(p=>p.reviewRequired).length+' missing license metadata or top-level notices')
