import {Fault,requireThat} from './rules.js'
async function jsonBody(stream,limit){
  let size=0,data=''
  const decoder=new TextDecoder()
  for await(const chunk of stream){
    size+=chunk.length
    requireThat(size<=limit,'GitHub response too large.')
    data+=decoder.decode(chunk,{stream:true})
  }
  return JSON.parse(data+decoder.decode())
}
function sameBytes(blob,content){
  if(blob?.encoding!=='base64'||typeof blob.content!=='string')return false
  let remote
  try{remote=atob(blob.content)}catch{return false}
  const expected=new TextEncoder().encode(content)
  return remote.length===expected.length&&expected.every((byte,i)=>byte===remote.charCodeAt(i))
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
      const reason={
        401:'GitHub rejected this token. Check expiration and reconnect.',
        403:'GitHub denied access. Check Contents read/write and branch rules.',
        404:'Repository or branch unavailable. Check token access and branch name.',
        409:'Repository is empty or changed. Initialize it with a README or refresh the branch.',
        422:'GitHub rejected the update. Check the branch name and repository rules.'
      }
      const error=new Fault(rate?'GitHub rate limit.':reason[res.status]||'GitHub returned '+res.status,rate?429:res.status)
      error.next=rate?Math.max(next,Date.now()+60000):0
      throw error
    }
    return jsonBody(res.body,2000000)
  }
  async function repositories(){
    requireThat((await call('/user')).login==='kamran-nizamani','Unexpected GitHub account.',403)
    const repos=[]
    for(let page=1;page<=10;page++){
      const batch=await call('/user/repos?visibility=private&affiliation=owner&per_page=30&page='+page)
      repos.push(...batch)
      if(batch.length<30)break
    }
    return repos.filter(r=>r.private&&r.permissions?.push&&!r.archived&&!/^(?:leetpilot-ai|scar[-_]?os)$/i.test(r.name))
      .map(r=>({repo:r.full_name,branch:r.default_branch}))
  }
  async function sync(p){
    const files=Object.entries(p.files)
    requireThat(files.every(([,content])=>typeof content==='string'&&content.isWellFormed()),
      'Approved files contain invalid Unicode. Review the local draft.',409)
    const repos=await repositories()
    requireThat(repos.some(r=>r.repo===p.repo),'Destination unavailable or not private.',403)
    const api='/repos/'+p.repo
    let head
    try{head=await call(api+'/git/ref/heads/'+p.branch)}
    catch(e){
      if([404,409].includes(e.status))throw new Fault('Branch unavailable. For an empty repository, add a README on GitHub first. Otherwise check branch name and Contents permissions.',e.status)
      throw e
    }
    const parent=await call(api+'/git/commits/'+head.object.sha)
    const tree=await call(api+'/git/trees/'+parent.tree.sha+'?recursive=1')
    requireThat(!tree.truncated,'Review large repository manually.',409)
    const items=new Map(tree.tree.map(t=>[t.path,t]))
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
        requireThat(sameBytes(blob,content),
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
