// Parse only the selected file, without loading project configuration or imports.
function locate(source,file,task){
 const fallback='Use @lines 10-20 followed by the change, or add @lines 10-20 after a Team path.'
 if(/\.py$/i.test(file))return require('./python-range.cjs').pythonRange(source,task,fallback)
 if(!/\.[cm]?[jt]sx?$/i.test(file))throw Error(fallback)
 const names=new Set(task.match(/[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*/g)||[])
 const ts=require('ts-checker')
 const tree=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,false)
 if(tree.parseDiagnostics.length)throw Error('Source has syntax errors. '+fallback)
 let match,final,group
 const overloads=/\boverloads\b/i.test(task)
 function choose(node,siblings){
  if(!match){
   match=final=node
   group=siblings
   return
  }
  const isStatic=n=>n.modifiers?.some(m=>m.kind===ts.SyntaxKind.StaticKeyword)??false
  if(!overloads||!siblings||siblings!==group||final.body||node.kind!==final.kind||
     node.name.text!==final.name.text||isStatic(node)!==isStatic(final)||
     siblings[siblings.indexOf(final)+1]!==node)throw Error('Multiple declarations match. '+fallback)
  final=node
 }
 function visit(entries,prefix){
  for(const entry of entries){
   if(ts.isVariableStatement(entry)){
    const bindings=entry.declarationList.declarations
    for(const binding of bindings){
     if(!ts.isIdentifier(binding.name))continue
     const key=prefix+binding.name.text
     if(names.has(key)){
      if(bindings.length!==1)throw Error('Multiple declarations match. '+fallback)
      choose(entry)
     }
     const fn=binding.initializer
     if(fn&&(ts.isArrowFunction(fn)||ts.isFunctionExpression(fn))&&ts.isBlock(fn.body))visit(fn.body.statements,key+'.')
    }
    continue
   }
   if(!entry.name||!ts.isIdentifier(entry.name))continue
   const key=prefix+entry.name.text
   if(ts.isModuleDeclaration(entry)){
    if(entry.body&&ts.isModuleBlock(entry.body))visit(entry.body.statements,key+'.')
    continue
   }
   if(ts.isClassDeclaration(entry)){
    for(const member of entry.members){
     if(!ts.isMethodDeclaration(member)||!ts.isIdentifier(member.name))continue
     const method=key+'.'+member.name.text
     if(names.has(method))choose(member,entry.members)
     if(member.body)visit(member.body.statements,method+'.')
    }
   }else if(ts.isFunctionDeclaration(entry)){
    if(entry.body)visit(entry.body.statements,key+'.')
   }else if(!ts.isInterfaceDeclaration(entry)&&!ts.isTypeAliasDeclaration(entry)&&!ts.isEnumDeclaration(entry))continue
   if(names.has(key))choose(entry,ts.isFunctionDeclaration(entry)?entries:undefined)
  }
 }
 visit(tree.statements,'')
 if(!match)throw Error('Name one top-level declaration or qualified nested declaration exactly. '+fallback)
 if(match!==final&&!final.body)throw Error('Overload implementation missing. '+fallback)
 const start=match.getStart(tree)
 const first=tree.getLineAndCharacterOfPosition(start)
 const last=tree.getLineAndCharacterOfPosition(final.end-1)
 const from=tree.getPositionOfLineAndCharacter(first.line,0)
 const to=tree.getLineStarts()[last.line+1]??source.length
 if(source.slice(from,start).trim()||source.slice(final.end,to).trim())throw Error('The declaration shares a line with other text. '+fallback)
 if(Buffer.byteLength(source.slice(from,to))>6000)throw Error('The declaration exceeds 6 KB. '+fallback)
 return '@lines '+(first.line+1)+'-'+(last.line+1)
}
module.exports={locate}
