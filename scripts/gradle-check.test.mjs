import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {plan,run} from './gradle-check.mjs'
function fixture(){
 const root=fs.mkdtempSync(path.resolve('.evidence-gradle-'))
 function write(name,text){
  const target=path.join(root,name)
  fs.mkdirSync(path.dirname(target),{recursive:true})
  fs.writeFileSync(target,text)
 }
 write('build.gradle',`plugins { id 'java' }
tasks.register('smoke',JavaExec){
 dependsOn classes
 classpath=sourceSets.main.runtimeClasspath
 mainClass='Smoke'
 enableAssertions=true
}
check.dependsOn smoke
`)
 write('settings.gradle',"rootProject.name='fixture'")
 write('src/main/java/Smoke.java','class Smoke { public static void main(String[] args) { assert 1+1==2; }}')
 return {root,write}
}
test('preview rejects competing settings files',async()=>{
 const {root,write}=fixture()
 write('settings.gradle.kts','rootProject.name="other"')
 await assert.rejects(plan(root),/Ambiguous Gradle settings/)
})
test('offline check rejects an omitted subproject even when root assertions pass',{skip:process.env.ABHIFORGE_DOCKER!=='1'},async()=>{
 const {root,write}=fixture()
 write('settings.gradle',"rootProject.name='fixture'\ninclude 'child'")
 write('child/build.gradle',"plugins { id 'java' }")
 write('.gitignore','child/')
 const result=await run(root,new AbortController().signal)
 assert.equal(result.exit,1)
 assert.equal(result.stage,'configuration or compilation')
})
test('two Java subprojects compile and a broken child fails',{skip:process.env.ABHIFORGE_DOCKER!=='1'},async()=>{
 const {root,write}=fixture()
 write('settings.gradle',"include 'lib', 'app'")
 write('lib/build.gradle',"plugins { id 'java' }")
 write('app/build.gradle',"plugins { id 'java' }\ndependencies { implementation project(':lib') }")
 write('lib/src/main/java/Value.java','public class Value {public static int x=1;}')
 write('app/src/main/java/Use.java','class Use { int x=Value.x; }')
 const runCheck=()=>run(root,new AbortController().signal)
 assert.equal((await runCheck()).success,true)
 write('lib/src/main/java/Value.java','public class Value {}')
 assert.equal((await runCheck()).exit,1)
 assert.ok(!fs.existsSync(path.join(root,'app/build')))
})
test('Maven validates only the root POM offline',{skip:process.env.ABHIFORGE_DOCKER!=='1'},async()=>{
 const {root,write}=fixture()
 const check=()=>run(root,new AbortController().signal,true)
 write('pom.xml','<project><modelVersion>4.0.0</modelVersion><groupId>demo</groupId><artifactId>app</artifactId><version>1</version></project>')
 const ok=await check()
 assert.equal(ok.files,1)
 assert.equal(ok.success,true)
 write('pom.xml','<project/>')
 assert.equal((await check()).exit,1)
})
test('Gradle plan excludes ignored sources, properties and wrappers and blocks sensitive inputs',async()=>{
 const {root,write}=fixture()
 write('gradle.properties','dummy=unused')
 write('gradlew','unused')
 write('src/.gitignore','main/java/Omitted.java')
 write('src/main/java/Omitted.java','password="sample-only"')
 assert.equal((await plan(root)).files.length,3)
 write('src/main/java/Bad.java','password="sample-only"')
 await assert.rejects(plan(root),/sensitive/)
 await assert.rejects(run(root,AbortSignal.abort()),/abort/i)
})
test('offline Gradle check handles passing and failing Java assertions without host build files',{skip:process.env.ABHIFORGE_DOCKER!=='1'},async()=>{
 const {root,write}=fixture()
 const signal=new AbortController().signal
 const first=await run(root,signal)
 assert.equal(first.success,true,JSON.stringify(first))
 write('src/main/java/Smoke.java','class Smoke { public static void main(String[] args) { assert false; }}')
 const second=await run(root,signal)
 assert.equal(second.exit,1)
 assert.equal(second.stage,'task')
 for(const name of ['build','.gradle','.gradle-home'])assert.ok(!fs.existsSync(path.join(root,name)))
})
test('nested modules with implicit parents and offline Maven goals',{skip:process.env.ABHIFORGE_DOCKER!=='1'},async()=>{
 const {root,write}=fixture()
 write('settings.gradle',"include(':services:api')")
 write('services/api/build.gradle',"plugins { id 'java' }")
 write('services/api/src/main/java/Api.java','class Api {}')
 const check=goal=>run(root,new AbortController().signal,goal)
 assert.ok((await plan(root)).files.includes('services/api/src/main/java/Api.java'))
 assert.equal((await check()).success,true)
 write('services/api/src/main/java/Api.java','broken')
 assert.equal((await check()).success,false)
 const pom=fs.readFileSync(new URL('./docker/pom.xml',import.meta.url),'utf8')
 write('pom.xml',pom)
 write('src/main/java/Value.java','class Value { static boolean valid(){return org.apache.commons.lang3.StringUtils.isBlank("");}}')
 write('src/test/java/ValueTest.java','class ValueTest { @org.junit.jupiter.api.Test void check(){assert Value.valid();}}')
 assert.equal((await check('compile')).success,true)
 assert.equal((await check('test')).success,true)
 write('src/test/java/ValueTest.java','class ValueTest { @org.junit.jupiter.api.Test void check(){throw new AssertionError();}}')
 assert.equal((await check('test')).success,false)
 write('pom.xml',pom.replace('3.18.0','99.0.0'))
 assert.equal((await check('compile')).success,false)
 assert.ok(!fs.existsSync(path.join(root,'target')))
})
