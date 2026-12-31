import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {listPackage,extractFile} from '@electron/asar'

const root=path.resolve(process.argv[2])
const workspace=path.dirname(fileURLToPath(import.meta.url))
const unpacked=process.argv[3]||path.join(root,'win-unpacked')
const resources=path.join(unpacked,'resources')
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
 let supplement
 if(!notices.length&&dir==='node_modules/'+manifest.name){
  const key=manifest.name+'@'+manifest.version
  const local=file=>fs.readFileSync(path.join(workspace,'node_modules',file),'utf8')
  const mit=()=>local('imurmurhash/README.md').split('License (MIT)').at(-1).trim().replace(/^-+\s*/,'')
  let text
  if(key==='@humanfs/types@0.15.0'&&license==='Apache-2.0'){
   text='Author: Nicholas C. Zakas\n'+local('@humanfs/core/LICENSE')
   if(!text.includes('END OF TERMS AND CONDITIONS'))throw Error('Incomplete Apache license')
  }
  if(key==='imurmurhash@0.1.4'&&license==='MIT')text=mit()
  if(key==='natural-compare@1.4.0'&&license==='MIT'){
   const attribution=local('natural-compare/README.md').match(/^Copyright .*Lauri Rooden.*$/m)?.[0]
   if(!attribution)throw Error('Missing natural-compare attribution')
   text=attribution.replace('&lt;','<').replace('&gt;','>')+'\n\n'+mit().split(/\r?\n/).slice(1).join('\n')
  }
  if(text){
   if(license==='MIT'&&(!text.includes('Permission is hereby granted')||!text.includes('DEALINGS IN THE SOFTWARE.')))throw Error('Incomplete MIT notice')
   supplement={sha256:sha256(text),source:key}
   noticeText.push(key+' / supplemental '+license+'\n\n'+text)
  }
 }
 packages.push({dir,name:manifest.name,version:manifest.version,license,notices,supplement,reviewRequired:!license||(!notices.length&&!supplement)})
}
if(!packages.length)throw Error('No package manifests found')
const binary='node_modules/opencode-windows-x64/bin/opencode.exe'
const external=path.join(resources,'app.asar.unpacked',binary)
if(entries.some(n=>n.includes('opencode-windows-x64/')||n.endsWith('/opencode.exe'))||fs.existsSync(external))throw Error('OpenCode binary must stay external')
const report={
 version:JSON.parse(read('package.json')).version,
 archiveSha256:sha256(fs.readFileSync(archive)),
 desktopNotices:['LICENSE.electron.txt','LICENSES.chromium.html'].map(file=>({
  file,sha256:sha256(fs.readFileSync(path.join(unpacked,file)))
 })),
 externalTools:[{name:'opencode-windows-x64',version:'1.19.6',included:false}],
 scope:'Package manifests and top-level notice filenames in the desktop archive. Bundled renderer code, binary contents and legal compliance require separate review.',
 packages
}
fs.writeFileSync(path.join(root,'runtime-inventory.json'),JSON.stringify(report,null,2)+'\n')
fs.writeFileSync(path.join(root,'runtime-notices.txt'),noticeText.join('\n\n')+'\n')
console.log(packages.length+' packaged dependencies, '+packages.filter(p=>p.reviewRequired).length+' missing license metadata or top-level notices')
