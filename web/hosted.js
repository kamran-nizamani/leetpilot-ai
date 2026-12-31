import {$,el,button} from '../extension/ui.js'
import {github} from '../shared/github.js'
import {permitted,requireThat,practiceFiles,target,approvalDescriptor} from '../shared/rules.js'
import {browserAction as local} from './store.js'

let client,connecting=false
const jobs=[]
const uploading=()=>jobs.some(job=>job.state==='Syncing')
export const capabilities=()=>({online:true,runner:!!globalThis.WebAssembly&&!!globalThis.Worker,github:true,connected:!!client})

async function upload(job){
  const session=client
  requireThat(session,'Connect GitHub first.')
  requireThat(job&&job.state!=='Syncing'&&!job.link,'Check the pending upload.')
  job.state='Syncing'
  try{
    const a=await local('open',{id:job.id})
    permitted({...a.problem,context:a.code},true)
    requireThat(a.confirmed,'Confirm this solution first.')
    const view=await local('preview',job)
    requireThat(approvalDescriptor(view)===job.digest,'Destination or files changed. Cancel and review them again.')
    job.link=await session.sync(view)
    job.state='Uploaded'
    job.error=''
  }catch(e){job.state='Failed';job.error=e.message}
  return jobs
}
export async function browserAction(action,b,signal){
  const job=jobs.find(j=>j.id===(b.key||b.id))
  switch(action){
    case 'connect':{
      requireThat(!connecting&&!client&&!uploading(),'Disconnect the current GitHub session before connecting again.')
      const field=$('credential')
      const value=field.value.trim()
      field.value=''
      requireThat(value.startsWith('github_pat_'),'Enter a fine-grained token scoped to one private practice repository.')
      connecting=true
      try{
        const session=github(value)
        const repos=await session.repositories()
        requireThat(repos.length,'No writable private practice repository found.')
        client=session
        return repos
      }finally{connecting=false}
    }
    case 'disconnect':
      requireThat(!connecting,'Wait for the connection check to finish.')
      requireThat(!uploading(),'Wait for the upload to finish before disconnecting.')
      client=null;$('credential').value='';return
    case 'jobs':return jobs
    case 'preview':{
      const a=await local('open',b)
      const files=practiceFiles(a)
      if(!b.repo)return {...files,localOnly:true}
      let destination
      try{destination=target(b.repo,b.branch)}
      catch(e){return {...files,localOnly:true,warning:e.message}}
      const view={...destination,...files}
      return {...view,digest:approvalDescriptor(view)}
    }
    case 'enqueue':{
      requireThat(client,'Connect GitHub first.')
      requireThat(b.publish===true&&b.consent===true&&!job,'Check the existing upload first.')
      const item={...b,state:'Queued'}
      jobs.push(item)
      return upload(item)
    }
    case 'retry':return upload(job)
    case 'cancel':
    case 'delete':
      if(job){
        requireThat(job.state!=='Syncing','Wait for the upload to finish.')
        jobs.splice(jobs.indexOf(job),1)
      }
      if(action==='cancel')return jobs
  }
  return local(action,b,signal)
}

export function configure({review,reset}){
  $('status').lastElementChild.textContent='Browser mode'
  $('status').classList.add('online')
  $('foot').textContent='Web edition · Browser storage'
  $('storage').textContent='Export saved drafts from History before clearing site data.'
  $('newcode').parentElement.hidden=true
  $('model').previousElementSibling.textContent='On-device AI'
  $('model').textContent='Uses an installed Chrome language model or Qwen Coder via WebGPU. The first Qwen download is about 1 GB.'
  $('runtime').textContent='Monty runs a Python subset in WebAssembly. Some imports and language features are unavailable.'
  $('gitState').textContent='Connect a private repository from Sync. Approved uploads and retries last for this tab session.'
  $('check').textContent='Check AI support'
  $('check').onclick=async()=>{
    const native=globalThis.LanguageModel&&await LanguageModel.availability()==='available'
    $('model').textContent=native?'Installed Chrome AI available.':await navigator.gpu?.requestAdapter()?'WebGPU available. Qwen needs about 1 GB to download and sufficient GPU memory.':'No compatible GPU or installed model detected. Try desktop Ollama.'
  }
  $('setup').textContent='Settings'
  const field=el('input')
  field.type='password';field.id='credential';field.autocomplete='off'
  field.placeholder='Fine-grained GitHub token'
  field.setAttribute('aria-label',field.placeholder)
  const label=el('label','Saved version')
  const picker=el('select')
  picker.id='savedVersion'
  label.append(picker)
  $('syncTitle').after(label)
  const help=el('div','','row flow')
  for(const [title,url] of [['Create private repository with README ↗','https://github.com/new?name=leetpilot-solutions&visibility=private&auto_init=true'],['Create fine-grained token ↗','https://github.com/settings/personal-access-tokens/new']]){
    const link=el('a',title)
    link.href=url;link.target='_blank';link.rel='noopener noreferrer'
    help.append(link)
  }
  $('connectRow').before(help,el('p','Choose Private and enable Add README. For the token choose Only select repositories, select that repo, and set Contents to Read and write. Sent only to GitHub. Reload to clear the connection and upload list.'),field)
  $('verify').before(button('Review code',review))
  $('copy').before(button('Reset',reset))
}
