const maxBytes=256*1024
function selection(source,instruction){
 const range=/^@lines\s+(\d+)-(\d+)\s+([\s\S]+)$/.exec(instruction)
 let prefix='',suffix='',text=source
 if(range){
  const lines=source.match(/[^\n]*\n|[^\n]+$/g)||[]
  const start=Number(range[1]),end=Number(range[2])
  if(start<1||end<start||end>lines.length||!range[3].trim())throw Error('Invalid line range')
  prefix=lines.slice(0,start-1).join('')
  suffix=lines.slice(end).join('')
  text=lines.slice(start-1,end).join('')
  instruction='Return only replacement lines for the supplied excerpt. '+range[3]
 }else if(instruction.startsWith('@lines'))throw Error('Use @lines 1-10 followed by a task')
 if(Buffer.byteLength(text)>6000)throw Error('Select a smaller excerpt with @lines 1-10 followed by a task')
 return {text,instruction,merge(answer){
  if(!answer.trim()||answer.includes('\0'))throw Error('Invalid edit')
  const body=range&&!text.endsWith('\n')?answer.replace(/\r?\n$/,''):answer
  const result=prefix+body+suffix
  if(Buffer.byteLength(result)>maxBytes)throw Error('File would exceed 256 KiB')
  return result
 }}
}
module.exports={selection,maxBytes}
