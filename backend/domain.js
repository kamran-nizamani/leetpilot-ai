import {catalog} from '../extension/catalog.js'
import {createHash} from 'node:crypto'
export const hash=value=>createHash('sha256').update(value).digest('hex')
export class Fault extends Error {
  constructor(message,status=400){super(message);this.status=status}
}
export function requireThat(value,message,status){if(!value)throw new Fault(message,status)}
export function text(value,max,label){
  requireThat(typeof value==='string' && value.trim() && value.length<=max && !value.includes('\0'),
    'Enter '+label+' (up to '+max+' characters).')
  return value.trim()
}
export function permitted(p,consent){
  const message='AI and sharing are limited to permitted personal practice.'
  requireThat(consent===true,message,403)
  let context=[p.url,p.title,p.statement,p.context,p.constraints,p.signature,JSON.stringify(p.cases)].join(' ').normalize('NFKC')
  for(let i=0;i<3;i++){try{context=decodeURIComponent(context.replace(/%(?![\da-f]{2})/gi,'%25'))}catch{throw new Fault(message,403)}}
  requireThat(!/(?:contest|assessment|interview|proctor|exam\b|hiring[-_ ]?test|online[-_ ]?test|competition|assessment|challenge\/live)/i.test(context),message,403)
}
function jsonValue(v,d=0){
  if(d>5) return false
  if(Array.isArray(v)) return v.length<=1000 && v.every(x=>jsonValue(x,d+1))
  return v===null || typeof v==='boolean' || Number.isSafeInteger(v) || (typeof v==='string'&&v.length<=2000)
}
export function validate(p){
  requireThat(p && typeof p==='object','Provide a problem.')
  const title=text(p.title,100,'a title'),statement=text(p.statement,9000,'the problem statement')
  const constraints=text(p.constraints,1500,'the constraints'),signature=text(p.signature,160,'a function signature')
  const match=/^([A-Za-z_]\w*)\(([a-zA-Z_]\w*(?:,\s*[a-zA-Z_]\w*)*)?\)$/.exec(signature)
  requireThat(match,'Use a signature like climb(nums, k).')
  const names=[match[1],...match[2]?.split(/,\s*/)??[]]
  requireThat(new Set(names.slice(1)).size===names.length-1 && !names.some(x=>/^(def|and|as|assert|async|await|break|class|continue|del|elif|else|except|False|finally|for|from|global|if|import|in|is|lambda|None|nonlocal|not|or|pass|raise|return|True|try|while|with|yield)$/.test(x)),'Use valid, distinct Python parameters.')
  requireThat(Array.isArray(p.cases)&&p.cases.length>0&&p.cases.length<=12,'Provide 1–12 example cases.')
  const cases=p.cases.map(c=>{
    requireThat(Array.isArray(c?.args)&&c.args.length===names.length-1&&jsonValue(c.args)&&jsonValue(c.expected)&&JSON.stringify(c).length<=4000,'Check the input count and expected JSON value.')
    return {args:c.args,expected:c.expected}
  })
  let url=''
  if(p.url){
    let u
    try{u=new URL(text(p.url,500,'a reference URL'))}catch{throw new Fault('Use an HTTPS source link.')}
    requireThat(u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash,'Use HTTPS without credentials, a query or fragment.')
    url=u.href
  }
  const core={title,statement,constraints,signature,cases}
  const original=catalog.find(x=>x.id===p.id)
  if(original){
    requireThat(!url&&Object.entries(core).every(([k,v])=>JSON.stringify(original[k])===JSON.stringify(v)),'Save modified exercises as custom problems.')
    return original
  }
  const data={...core,url,tag:'Custom',difficulty:'Unrated'}
  return {...data,id:'custom-'+hash(JSON.stringify(data)).slice(0,16)}
}
export function codeText(code){
  text(code,16000,'Python code')
  requireThat(!/(?:github_pat_|gh[pours]_|sk-proj-|-----BEGIN [A-Z ]*PRIVATE KEY-----)/.test(code),'Remove credentials before saving.')
  return code
}
