// Parse only the selected file, without loading project configuration or imports.
function locate(source,file,task){
 const fallback='Use @lines 10-20 followed by the change, or add @lines 10-20 after a Team path.'
 if(/\.py$/i.test(file))return require('./python-range.cjs').pythonRange(source,task,fallback)
 if(!/\.[cm]?[jt]sx?$/i.test(file))throw Error(fallback)
 const names=new Set(task.match(/[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*/g)||[])
 const ts=require('ts-checker')
 const tree=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,false)
 if(tree.parseDiagnostics.length)throw Error('Source has syntax errors. '+fallback)
 let match
 for(const entry of tree.statements){
  if(ts.isClassDeclaration(entry)&&entry.name){
   for(const member of entry.members){
    if(!ts.isMethodDeclaration(member)||!ts.isIdentifier(member.name))continue
    if(!names.has(entry.name.text+'.'+member.name.text))continue
    if(match)throw Error('Multiple declarations match. '+fallback)
    match=member
   }
  }
  const bindings=ts.isVariableStatement(entry)?entry.declarationList.declarations:
   ts.isFunctionDeclaration(entry)||ts.isClassDeclaration(entry)||ts.isInterfaceDeclaration(entry)||ts.isTypeAliasDeclaration(entry)||ts.isEnumDeclaration(entry)?[entry]:[]
  if(!bindings.some(b=>b.name&&ts.isIdentifier(b.name)&&names.has(b.name.text)))continue
  if(match||bindings.length!==1)throw Error('Multiple declarations match. '+fallback)
  match=entry
 }
 if(!match)throw Error('Name one top-level declaration exactly. '+fallback)
 const start=match.getStart(tree)
 const first=tree.getLineAndCharacterOfPosition(start)
 const last=tree.getLineAndCharacterOfPosition(match.end-1)
 const from=tree.getPositionOfLineAndCharacter(first.line,0)
 const to=tree.getLineStarts()[last.line+1]??source.length
 if(source.slice(from,start).trim()||source.slice(match.end,to).trim())throw Error('The declaration shares a line with other text. '+fallback)
 if(Buffer.byteLength(source.slice(from,to))>6000)throw Error('The declaration exceeds 6 KB. '+fallback)
 return '@lines '+(first.line+1)+'-'+(last.line+1)
}
module.exports={locate}
