import {requireThat,validate,codeText,permitted} from './domain.js'
import {outbox} from './queue.js'
import {preview,github,credential} from './github.js'
import {plan} from '../extension/catalog.js'

export function service(store,ai,runner,allowGithub=false){
  const queue=outbox(store)
  let remote=null,working=false
  async function work(fn){
    requireThat(!working,'Another operation is running.',429)
    working=true
    try{return await fn()}finally{working=false}
  }
  async function verify(a,signal){
    const result=await runner.verify(a,signal)
    return store.verify(a.id,result)
  }
  async function assist(b,signal){
    const parent=b.id?store.get(b.id):null
    const repair=b.mode==='repair'
    if(repair)requireThat(parent?.run?.verdict==='failed'&&parent.depth<2,'Repair needs a failed run and a remaining repair.')
    const p=repair?parent.problem:validate(b.problem)
    const code=repair?parent.code:codeText(b.code)
    permitted({...p,context:[b.problem?.context,code].join(' ')},b.consent)
    const diagnostics=repair?parent.run.cases.find(c=>c.status!=='passed'):null
    const result=await ai.solve(b.mode,p,code,b.language,signal,diagnostics,Math.min(3,Math.max(1,Number(b.level)||1)))
    if(b.mode==='hint')return {hint:result.hint}
    const {code:candidate,...guidance}=result
    const source=repair?'Repair':b.mode==='explain'?'AI review':'Ollama'
    const a=store.save(p,candidate||code,source,guidance,candidate?code:'',repair?parent:null)
    return candidate?verify(a,signal):a
  }
  async function handle(action,b,signal){
    switch(action){
      case 'status':return {model:ai.model,online:await ai.models(),runner:await runner.ready(),github:allowGithub,connected:!!remote}
      case 'validate':return validate(b.problem)
      case 'plan':return plan(validate(b.problem))
      case 'save':{
        const p=validate(b.problem),code=codeText(b.code)
        const prior=b.id?store.get(b.id):null
        if(prior&&prior.problem.id===p.id&&prior.code===code)return prior
        const related=prior?.problem.id===p.id
        return store.save(p,code,related&&prior.source!=='Manual'?'Edited with AI':'Manual',
          related?prior.guidance:null,related?prior.code:'',related?prior:null)
      }
      case 'assist':return work(()=>assist(b,signal))
      case 'verify':return work(()=>verify(store.get(b.id),signal))
      case 'confirm':{
        const a=store.get(b.id)
        permitted({...a.problem,context:a.code},b.consent)
        requireThat(b.accepted===true&&b.hash===a.code_hash,'Review this exact code and confirm external acceptance.')
        return store.confirm(a.id)
      }
      case 'history':return {items:store.list(b.q,b.before),stats:store.stats()}
      case 'open':return store.get(b.id)
      case 'delete':requireThat(!working,'Wait for the current operation.');store.remove(store.get(b.id).id);return {}
      case 'export':return store.exportOne(b.id)
      case 'preview':return preview(store.get(b.id),b.repo,b.branch)
      case 'connect':return work(async()=>{
        requireThat(allowGithub&&b.consent===true,'GitHub is disabled. Review Settings.',403)
        const token=credential()
        requireThat(token,'Configure the Windows credential first.')
        const adapter=github(token)
        const repos=await adapter.repositories()
        remote=adapter
        return repos
      })
      case 'disconnect':
        requireThat(!working&&!queue.busy(),'Wait for active work to finish.')
        remote=null
        if(allowGithub)credential('forget')
        return {}
      case 'enqueue':{
        requireThat(remote&&b.publish===true,'Connect and approve this upload.',403)
        permitted(store.get(b.id).problem,b.consent)
        return queue.enqueue(b.id,b.repo,b.branch,b.digest)
      }
      case 'jobs':return queue.list()
      case 'retry':case 'cancel':return queue.change(String(b.key),action)
      default:requireThat(false,'Unknown operation.',404)
    }
  }
  return {handle,tick:()=>queue.tick(remote)}
}
