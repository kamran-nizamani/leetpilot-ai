import {catalog} from '../extension/catalog.js'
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
// Strings entering the browser WASM boundary must be scalar-value text.
// Legacy JSON can contain isolated UTF-16 surrogates even when JSON syntax is valid.
export function caseStringsWellFormed(value,depth=0){
  if(depth>5)return false
  if(Array.isArray(value))return value.every(item=>caseStringsWellFormed(item,depth+1))
  return typeof value!=='string'||value.isWellFormed()
}
export const caseUnicodeError='Problem examples contain invalid Unicode. Correct the input or expected strings before running.'
export function normalize(p){
  requireThat(p && typeof p==='object','Provide a problem.')
  const title=text(p.title,100,'a title'),statement=text(p.statement,9000,'the problem statement')
  const constraints=text(p.constraints,1500,'the constraints'),signature=text(p.signature,160,'a function signature')
  const match=/^([A-Za-z_]\w*)\(([a-zA-Z_]\w*(?:,\s*[a-zA-Z_]\w*)*)?\)$/.exec(signature)
  requireThat(match,'Use a signature like climb(nums, k).')
  const names=[match[1],...match[2]?.split(/,\s*/)??[]]
  requireThat(!names.includes('__debug__'),'Python reserves __debug__; choose another function or parameter name.')
  requireThat(new Set(names.slice(1)).size===names.length-1 && !names.some(x=>/^(def|and|as|assert|async|await|break|class|continue|del|elif|else|except|False|finally|for|from|global|if|import|in|is|lambda|None|nonlocal|not|or|pass|raise|return|True|try|while|with|yield)$/.test(x)),'Use valid, distinct Python parameters.')
  requireThat(Array.isArray(p.cases)&&p.cases.length>0&&p.cases.length<=12,'Provide 1–12 example cases.')
  const cases=p.cases.map(c=>{
    requireThat(Array.isArray(c?.args)&&c.args.length===names.length-1&&jsonValue(c.args)&&jsonValue(c.expected)&&JSON.stringify(c).length<=4000,'Check the input count and expected JSON value.')
    requireThat(caseStringsWellFormed(c.args)&&caseStringsWellFormed(c.expected),caseUnicodeError)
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
  return data
}
export function codeText(code){
  text(code,16000,'Python code')
  requireThat(code.isWellFormed(),'Python code contains invalid Unicode. Correct the text before saving.')
  requireThat(!/(?:github_pat_|gh[pours]_|sk-proj-|-----BEGIN [A-Z ]*PRIVATE KEY-----)/.test(code),'Remove credentials before saving.')
  return code
}

export function target(repo,branch){
  requireThat(/^kamran-nizamani\/[\w.-]{1,90}$/.test(repo)&&!repo.includes('..')&&
    !/^kamran-nizamani\/(leetpilot-ai|scar[-_]?os|\.)$/i.test(repo),'Select a separate personal solutions repository.')
  requireThat(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,90}$/.test(branch)&&!branch.includes('..')&&!branch.endsWith('.')&&!branch.endsWith('.lock'),'Use a simple branch name.')
  return {repo,branch}
}

export function practiceFiles(a){
  const category=a.confirmed?'User-confirmed':'Local practice'
  const dir=(a.confirmed?'problems':'local-practice')+'/'+a.problem.id+'/'+a.code_hash.slice(0,16)
  const meta={id:a.problem.id,language:'Python',difficulty:a.problem.difficulty,topic:a.problem.tag,
    hash:a.code_hash,source:a.source,model:a.guidance?.model||null,
    verification:a.run?.verdict||'not_run',category,confirmedAt:a.confirmed,created:a.stamp}
  const summary=['# '+a.problem.id,'',category+' · Python · '+a.source,'',
    'Local tests — '+meta.verification,'','[Solution](./solution.py)',''].join('\n')
  const files={[dir+'/solution.py']:a.code,[dir+'/metadata.json']:JSON.stringify(meta,null,2)+'\n',[dir+'/README.md']:summary}
  return {category,dir,files}
}

// The user reviews a destination as well as file contents. Keep the binding
// identical for the desktop digest and the hosted tab's serialized approval.
export function approvalDescriptor({repo,branch,files}){
  return JSON.stringify([repo,branch,files])
}
