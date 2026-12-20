import {target,practiceFiles} from '../shared/rules.js'
export {target} from '../shared/rules.js'
import {hash,requireThat,Fault} from './domain.js'
import {jsonBody} from './ollama.js'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

export function credential(action='read'){
  if(process.platform!=='win32'||process.env.LEETPILOT_GITHUB!=='1')return ''
  try{
    return execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-File',
      fileURLToPath(new URL('../scripts/credential.ps1',import.meta.url)),action],
      {timeout:5000,encoding:'utf8',windowsHide:true,stdio:['ignore','pipe','ignore']}).trim()
  }catch{throw new Fault('Check the local credential setup.',403)}
}
export function preview(a,repo,branch){
  target(repo,branch)
  const {category,dir,files}=practiceFiles(a)
  const key=hash(JSON.stringify([repo,branch,a.problem.id,a.code_hash,category]))
  return {repo,branch,category,key,dir,files,digest:hash(JSON.stringify(files))}
}
export function github(token,request=fetch){
  async function call(path,method='GET',data){
    const res=await request('https://api.github.com'+path,{method,redirect:'error',signal:AbortSignal.timeout(12000),
      headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2026-03-10',
        'Content-Type':'application/json'},body:data&&JSON.stringify(data)})
    if(!res.ok){
      const h=res.headers
      const rate=res.status===429||h.get('x-ratelimit-remaining')==='0'||h.has('retry-after')
      const next=Math.max(Date.now()+1000*(Number(h.get('retry-after'))||0),
        h.get('x-ratelimit-remaining')==='0'?Number(h.get('x-ratelimit-reset'))*1000:0)
      const error=new Fault(rate?'GitHub rate limit.':'GitHub returned '+res.status,rate?429:res.status)
      error.next=rate?Math.max(next,Date.now()+60000):0
      throw error
    }
    return jsonBody(res.body,2000000)
  }
  async function repositories(){
    requireThat((await call('/user')).login==='kamran-nizamani','Unexpected GitHub account.',403)
    const repos=await call('/user/repos?visibility=private&affiliation=owner&per_page=100')
    return repos.filter(r=>r.private&&r.permissions?.push&&!r.archived&&!/^(?:leetpilot-ai|scar[-_]?os)$/i.test(r.name))
      .map(r=>({repo:r.full_name,branch:r.default_branch}))
  }
  async function sync(p){
    const repos=await repositories()
    requireThat(repos.some(r=>r.repo===p.repo),'Destination unavailable or not private.',403)
    const api='/repos/'+p.repo
    const head=await call(api+'/git/ref/heads/'+p.branch)
    const parent=await call(api+'/git/commits/'+head.object.sha)
    const tree=await call(api+'/git/trees/'+parent.tree.sha+'?recursive=1')
    requireThat(!tree.truncated,'Review large repository manually.',409)
    const items=new Map(tree.tree.map(t=>[t.path,t]))
    const files=Object.entries(p.files)
    const existing=files.filter(([path])=>items.has(path))
    const parts=p.dir.split('/')
    for(let i=1;i<=parts.length;i++){
      const node=items.get(parts.slice(0,i).join('/'))
      requireThat(!node||node.type==='tree','A path is occupied by a file.',409)
    }
    const link='https://github.com/'+p.repo
    if(existing.length){
      requireThat(existing.length===files.length,'Remote record is incomplete.',409)
      for(const [path,content] of existing){
        const item=items.get(path)
        requireThat(item.mode==='100644','Remote file type changed.',409)
        const blob=await call(api+'/git/blobs/'+item.sha)
        requireThat(blob.encoding==='base64'&&Buffer.from(blob.content,'base64').toString()===content,
          'Remote edits require review.',409)
      }
      return link+'/blob/'+head.object.sha+'/'+p.dir+'/solution.py'
    }
    const entries=files.map(([path,content])=>({type:'blob',mode:'100644',path,content}))
    const updated=await call(api+'/git/trees','POST',{base_tree:parent.tree.sha,tree:entries})
    const commit=await call(api+'/git/commits','POST',{tree:updated.sha,parents:[head.object.sha],message:'Record '+p.category+' · '+p.dir})
    const moved=await call(api+'/git/refs/heads/'+p.branch,'PATCH',{sha:commit.sha,force:false})
    requireThat(moved.object.sha===commit.sha,'Review destination head.',409)
    return link+'/commit/'+commit.sha
  }
  return {repositories,sync}
}
