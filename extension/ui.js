export const $=id=>document.getElementById(id)
export function el(tag,text='',cls=''){
  const node=document.createElement(tag)
  node.className=cls
  node.textContent=text
  return node
}
const icons={
  code:'M7 7 2 12l5 5m10-10 5 5-5 5M14 4l-4 16',
  history:'M3 5v6h6 M3 11a9 9 0 1 1 2 7 M12 7v5l3 2',
  git:'M6 3a2 2 0 1 0 .1 0M6 17a2 2 0 1 0 .1 0M18 3a2 2 0 1 0 .1 0M6 7v10m12-10c0 9-12 3-12 10',
  settings:'M9 4l1-2h4l1 2 3 2 2 0 2 4-2 2v2l1 2-3 4-3-1-2 3H9l-1-3-3 0-2-3 1-3-2-3 2-4 3 0z M12 8a4 4 0 1 0 .01 0',
  book:'M3 4h5q4 0 4 3v14q0-3-4-3H3z M21 4h-5q-4 0-4 3v14q0-3 4-3h5z',
  left:'m15 6-6 6 6 6',right:'m9 6 6 6-6 6',plus:'M12 5v14M5 12h14',
  copy:'M9 9h11v12H9zM5 15H3V3h11v2',
  down:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  save:'M4 3h13l4 4v14H4zM8 3v6h8V3M8 21v-8h9v8',
  spark:'M10 3q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9M19 2v6m-3-3h6',
  explain:'M3 4h18v13H9l-6 4zM7 9h10M7 13h6',
  play:'M6 4v16l13-8z',
  bulb:'M9 17C9 13 5 13 5 9a7 7 0 1 1 14 0c0 4-4 4-4 8zM10 21h4',
  list:'M3 5l2 2 4-4M12 6h9M3 12l2 2 4-4M12 13h9M3 19l2 2 4-4M12 20h9',
  diff:'M8 4H4v16h4m8-16h4v16h-4M12 6v6M9 9h6m-6 7h6'
}
export function icon(node,key){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('viewBox','0 0 24 24')
  svg.setAttribute('aria-hidden','true')
  const path=document.createElementNS(svg.namespaceURI,'path')
  path.setAttribute('d',icons[key])
  svg.append(path)
  node.prepend(svg)
  if(node.ariaLabel)node.title=node.ariaLabel
}
export function button(title,fn,cls=''){
  const b=el('button',title,cls)
  b.onclick=fn
  return b
}
export function notify(message,persistent=false){
  clearTimeout(notify.timer)
  $('toast').hidden=false
  $('toast').firstElementChild.textContent=message
  $('stop').hidden=!persistent
  if(!persistent)notify.timer=setTimeout(()=>$('toast').hidden=true,4200)
}
export function modal(title,...children){
  const close=button('Close',()=>$('modal').close(),'plain')
  const top=el('div','','row between')
  top.append(el('h2',title),close)
  $('dialogBody').replaceChildren(top,...children)
  $('modal').showModal()
}
export function ask(title,message,action,fn){
  modal(title,el('p',message),button(action,()=>{$('modal').close();fn()},'primary'))
}
export function download(name,data,type='application/json'){
  const a=el('a')
  a.href=URL.createObjectURL(new Blob([data],{type}))
  a.download=name
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
export function paint(){
  const src=$('code').value
  $('lines').textContent=src.split('\n').map((_,i)=>i+1).join('\n')
  const parts=src.split(/(#[^\n]*|"""[^\n]*?"""|"[^"\n]*"|'[^'\n]*'|\b(?:def|for|in|if|elif|else|while|return|pass|class|import|from|as|not|is|and|or|True|False|None|break|continue)\b|\b\w+(?=\()|\b\d+\b)/g)
  $('highlight').replaceChildren(...parts.map((v,i)=>i%2?el('span',v,
    v.startsWith('#')?'comment':/^['"]/.test(v)?'str':/^\d/.test(v)?'num':parts[i+1]?.startsWith('(')?'fn':'kw'):document.createTextNode(v)))
  syncScroll()
}
export function syncScroll(){
  $('highlight').scrollTop=$('lines').scrollTop=$('code').scrollTop
  $('highlight').scrollLeft=$('code').scrollLeft
}
export function visualize(p){
  const box=$('visual')
  box.replaceChildren()
  if(p.id!=='peak_window')return
  const [nums,k]=p.cases[0].args
  let index=0
  const head=el('div','','row between'),bars=el('div','','bars')
  const info=el('div','','row between'),position=el('span'),total=el('strong')
  const prev=button('',()=>draw(index-1),'icon'),next=button('',()=>draw(index+1),'icon')
  prev.ariaLabel='Previous window';next.ariaLabel='Next window'
  icon(prev,'left');icon(next,'right')
  const actions=el('div','','row switch')
  actions.append(prev,next)
  head.append(el('strong','Window walkthrough'),actions)
  info.append(position,total)
  box.append(head,bars,info)
  function draw(i){
    index=i
    prev.disabled=!i
    next.disabled=i===nums.length-k
    position.textContent='Window '+(i+1)+' of '+(nums.length-k+1)
    const group=nums.slice(i,i+k)
    total.textContent=group.join(' + ')+' = '+group.reduce((a,b)=>a+b)
    bars.replaceChildren(...nums.map((n,j)=>{
      const item=el('div','',j>=i&&j<i+k?'in':'')
      item.append(el('span',String(n),'bar'+n),el('small',String(j)))
      return item
    }))
  }
  draw(0)
}
export function diff(original,current){
  const a=original.split('\n'),b=current.split('\n')
  let start=0,end=0
  while(start<a.length&&a[start]===b[start])start++
  while(end<Math.min(a.length,b.length)-start&&a.at(-1-end)===b.at(-1-end))end++
  const pre=el('pre','','diff')
  for(const [s,lines,cls] of [['− ',a.slice(start,a.length-end),'removed'],['+ ',b.slice(start,b.length-end),'added']]){
    for(const l of lines)pre.append(el('span',s+l+'\n',cls))
  }
  return pre
}
