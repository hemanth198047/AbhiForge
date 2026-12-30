import {test} from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import fs from 'node:fs'
import {checkProject} from './check-project.mjs'

function fixture(){
 const root=fs.mkdtempSync(path.resolve('.evidence-'))
 const write=(file,source)=>{
  fs.mkdirSync(path.dirname(path.join(root,file)),{recursive:true})
  fs.writeFileSync(path.join(root,file),typeof source==='string'?source:JSON.stringify(source))
 }
 return {root,write}
}
test('solution configs, local inheritance, ignored sources and late cross-file errors',()=>{
 const {root,write}=fixture()
 write('tsconfig.json',{files:[],references:[{path:'app'},{path:'lib'}]})
 write('tsconfig.base.json',{compilerOptions:{strict:true,target:'ES2022',skipLibCheck:true}})
 write('app/tsconfig.json',{extends:'../tsconfig.base.json',compilerOptions:{baseUrl:'.',paths:{'@/*':['src/*']}}})
 write('lib/tsconfig.json',{extends:'../tsconfig.base.json'})
 write('lib/test.ts','export function read(x){return x}')
 write('app/.gitignore','ignore.ts')
 write('app/ignore.ts','const n:number="ignored"')
 for(let i=0;i<110;i++)write('app/src/a'+i+'.ts','export const value='+i)
 write('app/main.ts',"import {value} from '@/a109'; export const n:string=value")
 const result=checkProject(root)
 assert.equal(result.projects,3)
 assert.equal(result.checked,112)
 assert.deepEqual(result.diagnostics.map(d=>d.code).sort(),['TS2322','TS7006'])
 write('lib/test.ts','export function read(x:number){return x}')
 write('app/main.ts',"import {value} from '@/a109'; export const n:number=value")
 assert.equal(checkProject(root).count,0)
 assert.ok(!fs.existsSync(path.join(root,'app/main.js')))
})
test('outside references, cycles and sensitive inputs fail without exposing text',()=>{
 const {root,write}=fixture()
 write('tsconfig.json',{files:[],references:[{path:'app'},{path:'../outside'}]})
 write('app/tsconfig.json',{references:[{path:'..'}],compilerOptions:{skipLibCheck:true}})
 write('app/auth.ts','const password="sample-value"')
 write('app/demo.ts','export const n:number="private example"')
 const result=checkProject(root)
 assert.equal(result.withheld,1)
 assert.ok(result.diagnostics.some(d=>d.code==='CIRCULAR_REFERENCE'))
 assert.ok(result.diagnostics.some(d=>d.code==='TS5083'))
 assert.doesNotMatch(JSON.stringify(result),/sample-value|private example|outside/)
})
test('declarations stay inside the project and explicit missing imports are reported',()=>{
 const {root,write}=fixture()
 write('tsconfig.json',{compilerOptions:{skipLibCheck:true,types:[],moduleResolution:'bundler',module:'ESNext'}})
 write('types/widget.d.ts','declare module "widget" { export const n:number }')
 write('main.ts','import {n} from "widget"; export const x:number=n')
 write('node_modules/foreign/index.d.ts','export const value:number')
 assert.equal(checkProject(root).count,0)
 write('main.ts','import {value} from "foreign"; export const x:number=value')
 assert.deepEqual(checkProject(root).diagnostics.map(d=>d.code),['TS2307'])
 write('package.json',{dependencies:{foreign:'1'}})
 assert.equal(checkProject(root).count,0)
 write('node_modules/foreign/package.json',{types:'types/public.d.ts'})
 write('node_modules/foreign/types/public.d.ts','export const value:string')
 assert.deepEqual(checkProject(root).diagnostics.map(d=>d.code),['TS2322'])
 write('node_modules/foreign/types/public.d.ts','export const password="sample-value"')
 const result=checkProject(root)
 assert.ok(result.withheld>0)
 assert.doesNotMatch(JSON.stringify(result),/sample-value/)
})
test('composite references supply fresh in-memory declarations without touching disk',()=>{
 const {root,write}=fixture()
 write('tsconfig.json',{references:[{path:'lib'}],files:['main.ts'],compilerOptions:{skipLibCheck:true}})
 write('lib/tsconfig.json',{compilerOptions:{composite:true,outDir:'dist',skipLibCheck:true}})
 write('lib/index.ts','export const n:number=1')
 write('main.ts',"import {n} from './lib/dist'; export const x:number=n")
 assert.deepEqual(checkProject(root).diagnostics,[])
 assert.ok(!fs.existsSync(path.join(root,'lib/dist')))
 write('lib/dist/index.d.ts','export declare const n:number')
 write('lib/index.ts','export const n:string="changed"')
 assert.deepEqual(checkProject(root).diagnostics.map(d=>d.code),['TS2322'])
 assert.equal(fs.readFileSync(path.join(root,'lib/dist/index.d.ts'),'utf8'),'export declare const n:number')
})
test('bundled Zod v4 sources pass a local strict check',{skip:process.env.ABHIFORGE_CORPUS!=='1'},()=>{
 const {root,write}=fixture()
 fs.cpSync(path.resolve('node_modules/zod/src/v4'),path.join(root,'v4'),{
  recursive:true,filter:name=>!['tests','__tests__'].includes(path.basename(name))
 })
 write('tsconfig.json',{compilerOptions:{module:'ESNext',moduleResolution:'bundler',skipLibCheck:true,target:'ES2022',strict:true,allowImportingTsExtensions:true}})
 const result=checkProject(root)
 assert.ok(result.checked>100)
 assert.equal(result.withheld,0)
 assert.equal(result.count,0)
})
