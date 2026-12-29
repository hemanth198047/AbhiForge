const {parser}=require('@lezer/python')
function pythonRange(source,task,fallback){
 const tree=parser.parse(source)
 tree.iterate({enter(node){
  if(node.type.isError)throw Error('Python syntax could not be parsed. '+fallback)
 }})
 const names=new Set(task.match(/[\p{ID_Start}_][\p{ID_Continue}]*(?:\.[\p{ID_Start}_][\p{ID_Continue}]*)*/gu)||[])
 let match
 function visit(body,prefix=''){
  for(let item=body.firstChild;item;item=item.nextSibling){
   const node=item.name==='DecoratedStatement'?item.lastChild:item
   if(!node||!['FunctionDefinition','ClassDefinition'].includes(node.name))continue
   const id=node.getChild('VariableName')
   if(!id)continue
   const name=prefix+source.slice(id.from,id.to)
   if(names.has(name)){
    if(match)throw Error('Multiple declarations match. '+fallback)
    match=item
   }
   if(!prefix&&node.name==='ClassDefinition')visit(node.getChild('Body'),name+'.')
  }
 }
 visit(tree.topNode)
 if(!match)throw Error('Name one Python function, class or Class.method exactly. '+fallback)
 const from=source.lastIndexOf('\n',match.from-1)+1
 let end=match.to
 while(end>match.from&&/\s/.test(source[end-1]))end--
 const newline=source.indexOf('\n',end)
 const to=newline<0?source.length:newline+1
 if(source.slice(from,match.from).trim()||source.slice(end,to).trim())throw Error('The declaration shares a line with other text. '+fallback)
 if(Buffer.byteLength(source.slice(from,to))>6000)throw Error('The declaration exceeds 6 KB. '+fallback)
 let first=1,last=1
 for(let pos=source.indexOf('\n');pos>=0&&pos<to-1;pos=source.indexOf('\n',pos+1)){
  if(pos<from)first++
  last++
 }
 return '@lines '+first+'-'+last
}
module.exports={pythonRange}
