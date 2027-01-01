import {catalog,plan} from './catalog.js'
import {$,el,button,icon,paint,syncScroll,visualize,ask,modal,download,notify,diff} from './ui.js'

const web=document.documentElement.hasAttribute('data-hosted')
const hosted=web?await import('../web/hosted.js'):null
const ext=location.protocol==='chrome-extension:'
const base=ext?'http://127.0.0.1:48627':location.origin
const session=ext?chrome.storage.session:null
let token='',demo=false,p=catalog[0],record=null,initial='',level=0,active=null
let status={},page='practice',repoList=[],cursor,searchRequest=0
const dirty=()=>$('code').value!==(record?.code??initial)
const current=()=>record&&!dirty()?record:null
const savedId=()=>record?.id
const close=()=>$('modal').close()
function safe(fn){
  return async(...args)=>{
    try{return await fn(...args)}
    catch(e){notify(e.name==='AbortError'?'Operation stopped.':e.message)}
  }
}
async function api(action,body={},signal=AbortSignal.timeout(15000)){
  if(hosted)return hosted.browserAction(action,body,signal)
  let r
  try{
    r=await fetch(base+'/v1/'+action,{method:'POST',signal,redirect:'error',
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(body)})
  }catch(e){
    if(signal.aborted)throw e
    throw new Error('Start LeetPilot on port 48627 and reconnect in Settings.')
  }
  const data=await r.json()
  if(!r.ok){
    if(r.status===401&&action!=='pair'){token='';pairForm()}
    throw new Error(data.error)
  }
  return data
}
function pairForm(){
  const field=el('input')
  field.type='password'
  field.autocomplete='off'
  field.placeholder='One-time pairing code'
  field.ariaLabel='Pairing code'
  const info=el('p','Start the local service and enter the code from its terminal. You can also request one in a paired window under Settings.')
  const pair=button('Pair',async()=>{
    try{await connect(field.value.trim());close();notify('Paired with local service.')}
    catch(e){info.textContent=e.message}
  },'primary')
  field.onkeydown=e=>{if(e.key==='Enter')pair.click()}
  modal('Pair this window',info,field,pair)
  field.focus()
}
async function connect(code){
  const result=await api('pair',{code})
  token=result.key;demo=result.demo
  if(ext)await session.set({token,demo})
  else sessionStorage.setItem('lp',JSON.stringify(result))
  await services()
}
async function services(){
  if(web){status=hosted.capabilities();return}
  if(!token)return pairForm()
  status=await api('status')
  $('status').classList.add('online')
  $('status').lastElementChild.textContent=demo?'Local preview':'Local service'
  $('storage').textContent=demo?'Temporary session. History clears when the preview server stops.':'Drafts are stored in SQLite on this device. Export or delete individual entries in History.'
  $('foot').textContent=demo?'Temporary local preview · History clears on restart':'Local workspace · Python 3'
  $('model').textContent=status.model+(status.online?' is available locally.':' is offline. Start Ollama and install this model to use AI assistance.')
  $('runtime').textContent=status.runner?'Isolated Python available.':'Unavailable. Running code requires a configured Linux runsc sandbox.'
  $('gitState').textContent=status.github?'Windows credential mode enabled. Connect from Sync.':'Preview only. Uploads are off. See the setup guide for opt-in GitHub sync.'
  $('verify').disabled=!status.runner
  $('verify').title=status.runner?'Run the saved code in isolation':'Sandbox unavailable. See Settings.'
  for(const name of ['generate','explain']){
    $(name).setAttribute('aria-description',status.online?'Local Ollama ready':'Opens setup because Ollama is offline')
  }
  $('generate').title=status.online?'Generate and check in isolation when available':'View local model setup'
  $('connectRow').hidden=!status.github
  updateCases()
}
function tab(name){
  for(const b of document.querySelectorAll('[data-tab]')){
    const on=b.dataset.tab===name
    b.classList.toggle('active',on)
    b.setAttribute('aria-pressed',String(on))
    $(b.dataset.tab).hidden=!on
  }
  if(name==='review')review()
  if(name==='coach')coach()
}
async function navigate(name){
  page=name
  for(const node of document.querySelectorAll('main>section'))node.hidden=node.id!==name
  for(const b of document.querySelectorAll('[data-page]'))b.classList.toggle('active',b.dataset.page===name)
  document.title='LeetPilot AI · '+name[0].toUpperCase()+name.slice(1)
  if(name==='history')await historyList()
  if(name==='sync')await syncView()
  if(name==='settings')await services()
  window.scrollTo(0,0)
}
function guard(fn){
  if(active)return notify('Stop the current operation first.')
  if(dirty())ask('Discard unsaved edits?','Save this draft first to keep your changes.','Discard edits',fn)
  else fn()
}
function load(problem,a=null){
  p=problem;record=a;level=0
  const i=catalog.findIndex(x=>x.id===p.id)
  $('count').textContent=i<0?'Custom':String(i+1).padStart(2,'0')+' / '+catalog.length
  $('labels').replaceChildren(el('span',p.difficulty,'badge '+p.difficulty),el('span',p.tag,'badge'))
  $('title').textContent=p.title
  $('statement').textContent=p.statement
  $('constraints').textContent=p.constraints
  visualize(p)
  const ex=p.cases[0]
  const args=p.signature.split('(')[1].slice(0,-1).split(',').map(s=>s.trim())
  $('example').replaceChildren(el('small','Input'),el('code',ex.args.map((v,k)=>args[k]+' = '+JSON.stringify(v)).join(', ')),
    el('small','Output'),el('code',JSON.stringify(ex.expected)))
  initial='def '+p.signature+':\n    '+(i===0?'"""Maximum sum of k neighbors."""\n\n    ':'')+'# Write your solution here\n    pass\n'
  $('code').value=a?.code??initial
  $('code').scrollTop=$('code').scrollLeft=0
  $('hints').replaceChildren()
  $('progress').textContent=p.hints?'0 / 3':'Local AI'
  $('hint').disabled=false
  $('hint').parentElement.hidden=false
  $('verify').disabled=!status.runner
  paint()
  updateCases()
  tab(a?.guidance?'coach':'cases')
  navigate('practice')
}
function change(step){
  const i=catalog.findIndex(x=>x.id===p.id)
  guard(()=>load(catalog[(i+step+catalog.length)%catalog.length]))
}
function choose(){
  const list=el('div','','choices')
  for(const [i,item] of catalog.entries()){
    const b=button((i+1)+'.  '+item.title,()=>{close();guard(()=>load(item))})
    b.append(el('small',item.tag))
    list.append(b)
  }
  modal('Problem set',list)
}
function custom(){
  const form=el('form')
  const fields=[['title','Title','Example · Longest climb'],['statement','Practice problem','Describe what the function should return.'],
    ['constraints','Constraints','Allowed sizes and values'],['signature','Python signature','climb(nums, k)'],
    ['cases','Examples · JSON','[{"args":[[1,2,3],2],"expected":5}]'],['url','Source URL · optional','https://…']]
  for(const [name,title,hint] of fields){
    const label=el('label',title),input=el(['cases','statement'].includes(name)?'textarea':'input')
    input.name=name;input.placeholder=hint;input.required=name!=='url'
    label.append(input);form.append(label)
  }
  const error=el('p','','error')
  form.append(error,el('button','Open problem','primary'))
  form.onsubmit=async event=>{
    event.preventDefault()
    const obj=Object.fromEntries(new FormData(form))
    try{obj.cases=JSON.parse(obj.cases)}catch{error.textContent='Examples need a JSON list with args and expected.';return}
    try{
      const problem=await api('validate',{problem:obj})
      close();guard(()=>load(problem))
    }catch(e){error.textContent=e.message}
  }
  modal('New practice problem',form)
}
function updateCases(){
  const run=current()?.run,items=run?.cases?.length?run.cases:plan(p)
  const table=el('div','','case-list')
  const header=el('div','','case')
  for(const t of ['Input','Expected',run?.cases?.length?'Actual':'Status'])header.append(el('small',t))
  table.append(header)
  for(const [i,c] of items.entries()){
    const row=el('div','','case')
    const first=el('code',c.args.map(v=>JSON.stringify(v)).join(', '))
    first.title=c.source||'Case '+(i+1)
    const result=el('span',c.status?JSON.stringify(c.actual)+' · '+c.status+' · '+c.ms+' ms':'Not run',c.status==='passed'?'good':c.status?'error':'muted')
    row.append(first,el('code',JSON.stringify(c.expected)),result)
    table.append(row)
  }
  const note=el('div',run?.reason||(run?run.verdict+' · '+run.passed+' of '+run.total+' local checks passed':
    status.runner?'Expected outputs are independent of your code.':web?'Expected outputs only · Python execution requires the desktop runner.':'Sandbox offline · Expected outputs only.'),'case-note')
  if(run?.verdict==='failed'&&record.depth<2)note.append(button('Repair with AI',()=>consent('repair'),'plain'))
  $('cases').replaceChildren(table,note)
}
function coach(){
  const info=current()?.guidance
  const box=el('div','','pad')
  if(web&&!info){
    for(const hint of p.hints?.slice(0,level)||[])box.append(el('p',hint))
    if(p.hints&&level<3)box.append(button('Reveal next hint',()=>{
      $('hint').click()
      coach()
      $('coach').scrollIntoView({block:'nearest'})
    }))
    if(!p.hints)box.append(el('p','Use the hint button for on-device help.'),button('AI settings',safe(()=>navigate('settings'))))
  }else if(info){
    box.append(el('small',info.provider+' · '+info.model))
    for(const [key,label] of Object.entries({strategy:'Strategy',workedExample:'Worked example',correctness:'Correctness',time:'Time',space:'Space',edgeCases:'Edge cases',assumptions:'Assumptions'})){
      if(info[key])box.append(el('h3',label),el('p',info[key]))
    }
  }else{
    box.append(el('p',status.online?'Explain reviews your code. Generate proposes a new solution.':'Local AI is offline. Use the exercise hints or check your model setup.'),
      button('Model settings',safe(()=>navigate('settings'))))
  }
  $('coach').replaceChildren(box)
}
function review(){
  const a=current(),box=el('div','','pad')
  const previous=a?.previous||record?.code||initial
  box.append(el('strong',a?.confirmed?'User-confirmed':a?'Local practice · '+a.source:'Unsaved code'))
  if(previous!==$('code').value)box.append(diff(previous,$('code').value))
  else box.append(el('p','No changes from the saved code.'))
  if(a&&!a.confirmed)box.append(button('Confirm acceptance',()=>ask('Confirm accepted code?',
    'Only confirm if you submitted this exact version during permitted practice and the platform accepted it. This record will be marked User-confirmed.',
    'I confirm acceptance',safe(async()=>{
      record=await api('confirm',{id:a.id,hash:a.code_hash,consent:true,accepted:true})
      review()
    }))))
  if(a)box.append(button('View sync preview',safe(()=>navigate('sync'))))
  else box.append(button('Save for review',safe(save)))
  $('review').replaceChildren(box)
}
async function save(){
  const code=$('code').value,problem=p
  const a=await api('save',{id:savedId(),problem,code})
  if(problem!==p||code!==$('code').value)return
  record=a
  notify('Draft saved locally.')
  updateCases()
  review()
  return a
}
function showHint(hint){
  $('hints').append(el('p',hint))
  $('progress').textContent=(++level)+' / 3'
  if(web)coach()
  $('hint').disabled=level>=3
  $('hints').lastElementChild.scrollIntoView({block:'nearest'})
}
function consent(mode){
  if(!status.online){notify('Ollama is offline. See model setup.');return safe(()=>navigate('settings'))()}
  ask('Personal practice only',web?'Use on-device AI for permitted personal practice only. If Chrome AI is unavailable, Qwen downloads about 1 GB from Hugging Face and GitHub. Your code stays on this device. Continue?':'This sends the problem and code to your local Ollama model. Continue only for permitted practice outside contests, interviews and assessments.',
    'This is permitted practice',()=>perform(mode))
}
const perform=safe(async mode=>{
  if(active)return
  const op=new AbortController()
  active=op
  $('code').readOnly=true
  for(const key of ['save','generate','explain','verify','hint'])$(key).disabled=true
  notify(mode==='verify'?'Running isolated tests…':'Waiting for local model…',true)
  try{
    const attempt=mode==='verify'?(current()||await save()):null
    if(attempt)notify('Running isolated tests…',true)
    const result=attempt?await api('verify',{id:attempt.id},op.signal):
      await api('assist',{id:savedId(),problem:p,code:$('code').value,mode,consent:true,
        language:$('language').value,level:level+1},op.signal)
    $('toast').hidden=true
    if(result.hint)showHint(result.hint)
    else{load(p,result);tab(mode==='verify'||result.run?.verdict==='failed'?'cases':'coach')}
  }finally{
    active=null
    $('code').readOnly=false
    for(const key of ['save','generate','explain'])$(key).disabled=false
    $('verify').disabled=!status.runner
    $('hint').disabled=level>=3
  }
})
async function historyList(more=false){
  const seq=++searchRequest
  const {items,stats}=await api('history',{q:$('search').value,before:more?cursor:undefined})
  if(seq!==searchRequest)return
  $('metrics').replaceChildren(...Object.entries({Saved:stats.drafts,'Locally passed':stats.passed,'User-confirmed':stats.confirmed,'Platform-verified':stats.platform}).map(([k,v])=>el('span',k+' · '+v)))
  if(!more)$('records').replaceChildren()
  if(!more&&!items.length)$('records').append(el('p','No matching drafts. Save a solution in Practice to see it here.'))
  for(const a of items){
    const row=el('div','','record row flow')
    const desc=el('div')
    desc.append(el('strong',a.title),el('small',[new Date(a.stamp).toLocaleString(),'Python',a.difficulty,a.source,a.verdict||'Not run',a.confirmed?'User-confirmed':'Local practice'].join(' · ')))
    row.append(desc,button('Open',()=>guard(safe(async()=>{const data=await api('open',{id:a.id});load(data.problem,data)}))),
      button('Export',safe(async()=>download(a.id+'.json',JSON.stringify(await api('export',{id:a.id}),null,2)))),
      button('Delete',()=>ask('Delete this snapshot?','Local tests and queue entries for this snapshot will also be removed. Synced files are unaffected.','Delete',safe(async()=>{
        await api('delete',{id:a.id})
        if(savedId()===a.id){record=null;updateCases();review()}
        await historyList()
      })),'plain error'))
    $('records').append(row)
  }
  cursor=items.at(-1)?.cursor
  $('more').hidden=items.length<50
}
async function jobs(items){
  const data=items||await api('jobs')
  $('jobs').replaceChildren()
  if(!data.length)$('jobs').append(el('p','No uploads queued.'))
  for(const j of data){
    const row=el('div','','record row flow')
    row.append(el('strong',j.state),el('span',j.repo+' / '+j.branch),el('small',j.error||''))
    if(j.link){const link=el('a','Open on GitHub');link.href=j.link;link.target='_blank';link.rel='noreferrer';row.append(link)}
    else if(j.state!=='Syncing'){
      for(const action of j.state==='Queued'?['cancel']:['retry','cancel'])row.append(button(action,safe(async()=>jobs(await api(action,{key:j.id})))))
    }
    $('jobs').append(row)
  }
}
async function syncView(){
  const a=current()
  $('files').replaceChildren()
  $('syncTitle').textContent=a?a.problem.title+' · '+(a.confirmed?'User-confirmed':'Local practice'):'Save a draft to preview files'
  $('syncNote').textContent=status.connected?'Only reviewed, user-confirmed work can be queued.':'Dry run only. Your code stays local until you connect and approve an upload.'
  $('preview').disabled=!web&&!a
  if(web){
    $('preview').textContent=!a&&dirty()?'Save and preview files':'Preview files'
    if(!a&&dirty())$('syncTitle').textContent=p.title+' · Unsaved edits'
  }
  $('disconnect').hidden=!status.connected
  if(web){
    $('credential').hidden=status.connected
    $('connect').hidden=status.connected
    const picker=$('savedVersion')
    const {items}=await api('history')
    picker.replaceChildren(new Option('Select a saved solution',''))
    for(const item of items)picker.add(new Option(item.title+' · '+(item.confirmed?'User-confirmed':item.verdict||'Draft')+' · '+item.id.slice(-8),item.id))
    if(a&&!items.some(x=>x.id===a.id))picker.add(new Option(a.problem.title,a.id))
    picker.value=a?.id||''
    picker.onchange=()=>{
      const id=picker.value
      picker.value=a?.id||''
      if(id)guard(safe(async()=>{
        const snapshot=await api('open',{id})
        load(snapshot.problem,snapshot)
        await navigate('sync')
      }))
    }
    $('syncNote').textContent=(status.connected?'Connected to GitHub. ':'Preview files locally without connecting GitHub. ')+
      (!a?(dirty()?'Save and preview the current edits or select a saved version.':'Select a saved version or write code in Practice.'):a.confirmed?'Preview the destination and files before approval.':'Local practice. Preview and download available. Confirm only genuine platform acceptance.')
    if(a&&!a.confirmed)$('syncNote').append(button('Review acceptance',safe(async()=>{await navigate('practice');review();tab('review');$('review').scrollIntoView({block:'nearest'})})))
  }
  await jobs()
}
async function preview(){
  let a=current()
  const files=$('files')
  if(web&&!a){
    if(active)return notify('Wait for the current operation to finish.')
    if(!dirty()){
      files.replaceChildren(el('p','Select a saved version above or write a solution in Practice first.'),
        button('Open Practice',safe(()=>navigate('practice'))))
      $('savedVersion').focus()
      return
    }
    try{a=await save()}catch(e){files.replaceChildren(el('p',e.message,'error'));return}
    if(!a)return
    await syncView()
  }
  if(!a)return
  const target={repo:$('repo').value.trim(),branch:$('branch').value.trim(),id:a.id}
  let view
  try{view=await api('preview',target)}
  catch(e){files.replaceChildren(el('p',e.message,'error'));return}
  if(web&&(current()?.id!==a.id||target.repo!==$('repo').value.trim()||target.branch!==$('branch').value.trim()))return
  files.replaceChildren(el('h3',view.localOnly?'Local file preview':view.repo+' · '+view.branch))
  if(view.warning)files.append(el('p','For GitHub upload: '+view.warning,'error'))
  for(const [path,value] of Object.entries(view.files))$('files').append(el('strong',path),el('pre',value))
  if(web){
    const {digest,...bundle}=view
    files.append(button('Download file bundle',()=>download(a.problem.id+'-files.json',JSON.stringify(bundle,null,2)),'primary'))
    files.scrollIntoView({block:'start'})
  }
  if(!view.localOnly&&a.confirmed&&status.connected&&repoList.some(r=>r.repo===view.repo)){
    $('files').append(button('Queue these files',()=>ask('Upload to '+view.repo+'?', 'I have reviewed the code for sensitive information and permit sharing this practice record on '+view.branch+'.','Approve upload',safe(async()=>{
      await jobs(await api('enqueue',{...target,digest:view.digest,publish:true,consent:true}))
    })),'primary'))
  }else $('files').append(el('p','Uploads require a connected private repository and a user-confirmed record.'))
}
function preference(id){
  $(id).value=localStorage.getItem(id)||$(id).value
  $(id).onchange=()=>{localStorage.setItem(id,$(id).value);document.documentElement.dataset.theme=$('theme').value}
  $(id).onchange()
}
function bind(){
  document.querySelectorAll('[data-i]').forEach(b=>icon(b,b.dataset.i))
  document.querySelectorAll('[data-page]').forEach(b=>b.onclick=safe(()=>navigate(b.dataset.page)))
  document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>tab(b.dataset.tab))
  $('code').oninput=()=>{paint();updateCases();review();coach()}
  $('code').onscroll=syncScroll
  $('code').onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==='s'){e.preventDefault();safe(save)()}}
  $('search').oninput=safe(()=>historyList())
  $('repo').oninput=$('branch').oninput=()=>{$('files').replaceChildren()}
  $('repo').onchange=()=>{$('branch').value=repoList.find(r=>r.repo===$('repo').value)?.branch||$('branch').value}
  const actions={
    prev:()=>change(-1),next:()=>change(1),library:choose,custom,save,
    copy:async()=>{await navigator.clipboard.writeText($('code').value);notify('Code copied.')},
    download:()=>download(p.id+'.py',$('code').value,'text/plain'),
    hint:()=>p.hints?showHint(p.hints[level]):consent('hint'),
    explain:()=>consent('explain'),generate:()=>consent('generate'),verify:()=>perform('verify'),stop:()=>active?.abort(),
    more:()=>historyList(true),check:services,newcode:async()=>{$('pairOutput').textContent=(await api('newcode')).code},
    unpair:async()=>{await api('unpair');if(ext)await session.clear();else sessionStorage.removeItem('lp');location.reload()},
    connect:()=>ask('Connect a private repository?',web?'Use the entered token to list your private practice repositories directly from GitHub.':'Resume pending approved jobs and list accessible private repositories using the stored credential.','Connect',safe(async()=>{
      if(web){$('connect').disabled=true;$('syncNote').textContent='Checking GitHub access…'}
      try{repoList=await api('connect',{consent:true})}
      catch(e){if(web)$('syncNote').textContent=e.message;throw e}
      finally{if(web)$('connect').disabled=false}
      $('repos').replaceChildren(...repoList.map(r=>new Option(r.repo,r.repo)))
      if(repoList.length){
        const match=repoList.find(r=>r.repo===$('repo').value)
        $('repo').value=match?.repo||(web&&repoList.length>1?'':repoList[0].repo)
        $('repo').onchange()
      }
      await services();await syncView()
    })),
    disconnect:async()=>{await api('disconnect');repoList=[];$('repos').replaceChildren();await services();await syncView()},
    preview,refresh:()=>jobs()
  }
  for(const [id,fn] of Object.entries(actions))$(id).onclick=safe(()=>fn())
  preference('theme');preference('language')
}
async function start(){
  bind()
  if(web)await services()
  load(catalog[0])
  if(hosted){
    hosted.configure({
      review:()=>{tab('review');$('review').scrollIntoView({block:'nearest'})},
      reset:()=>guard(()=>load(p,record)),
      settings:safe(()=>navigate('settings'))
    })
    if(location.hash==='#settings')await navigate('settings')
    return
  }
  const cached=ext?await session.get(['token','demo']):JSON.parse(sessionStorage.getItem('lp')||'null')
  if(cached?.token||cached?.key){token=cached.token||cached.key;demo=cached.demo;await services()}
  else if(!ext&&(await (await fetch('/health')).json()).demo)await connect('')
  else pairForm()
  if(location.hash==='#settings'&&token)await navigate('settings')
}
start().catch(e=>{if(!web&&!$('modal').open)pairForm();notify(e.message)})
