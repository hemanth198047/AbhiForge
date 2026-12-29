const maxBytes=4*1024*1024
function selection(source,instruction,file){
 if(file&&!instruction.startsWith('@lines')&&Buffer.byteLength(source)>6000){
  const automatic=require('./locate.cjs').locate(source,file,instruction)
  const excerpt=selection(source,automatic+' '+instruction)
  if(/\.py$/i.test(file)){
   const indent=excerpt.text.match(/^[ \t]*/)[0]
   excerpt.instruction+=' Preserve Python indentation and decorators.'
   const merge=excerpt.merge
   excerpt.merge=answer=>{
    if(answer.match(/^[ \t]*/)[0]!==indent)throw Error('Python indentation changed. Review the requested range.')
    return merge(answer)
   }
  }
  return {...excerpt,automatic}
 }
 const range=/^@lines\s+(\d+)-(\d+)\s+([\s\S]+)$/.exec(instruction)
 let prefix='',suffix='',text=source
 if(range){
  const start=Number(range[1]),end=Number(range[2])
  if(start<1||end<start||!range[3].trim())throw Error('Invalid line range')
  let from=0,to=0
  for(let line=1;line<=end;line++){
   if(to>=source.length)throw Error('Invalid line range')
   if(line===start)from=to
   const newline=source.indexOf('\n',to)
   to=newline<0?source.length:newline+1
  }
  prefix=source.slice(0,from)
  suffix=source.slice(to)
  text=source.slice(from,to)
  instruction='Return only replacement lines for the supplied excerpt. '+range[3]
 }else if(instruction.startsWith('@lines'))throw Error('Use @lines 1-10 followed by a task')
 if(Buffer.byteLength(text)>6000)throw Error('Select a smaller excerpt with @lines 1-10 followed by a task')
 return {text,instruction,merge(answer){
  if(!answer.trim()||answer.includes('\0'))throw Error('Invalid edit')
  const body=range&&!text.endsWith('\n')?answer.replace(/\r?\n$/,''):answer
  const result=prefix+body+suffix
  if(Buffer.byteLength(result)>maxBytes)throw Error('File would exceed 4 MiB')
  return result
 }}
}
module.exports={selection,maxBytes}
