import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {storage} from '../backend/db.js'
import {catalog} from '../extension/catalog.js'
import {outbox} from '../backend/queue.js'
import {preview,github,target} from '../backend/github.js'
import {Fault,hash} from '../backend/domain.js'

const repo='kamran-nizamani/practice-test',branch='main'
function draft(s){
  const a=s.save(catalog[0],'def peak_window(nums, k):\n    pass')
  return s.confirm(a.id)
}
function approved(s,q){
  const a=draft(s)
  const p=preview(a,repo,branch)
  q.enqueue(a.id,repo,branch,p.digest)
  return p
}
test('preview excludes raw problem input and blocks app/foreign destinations',()=>{
  const s=storage(':memory:')
  const a=s.save(catalog[0],'pass')
  const p=preview(a,repo,branch)
  assert.match(p.dir,/^local-practice\//)
  assert.doesNotMatch(JSON.stringify(p.files),/consecutive numbers/)
  assert.throws(()=>outbox(s).enqueue(a.id,repo,branch,p.digest))
  assert.throws(()=>target('kamran-nizamani/leetpilot-ai',branch))
  assert.throws(()=>target('other/solutions',branch))
  assert.throws(()=>target(repo,'../branch'))
  s.db.close()
})
test('disk migration, restart and duplicate approvals produce one job',async t=>{
  const temp=mkdtempSync(join(tmpdir(),'lp-test-'))
  t.after(()=>rmSync(temp,{recursive:true,force:true}))
  const path=join(temp,'local.sqlite')
  let s=storage(path),q=outbox(s)
  const p=approved(s,q)
  s.db.exec("UPDATE jobs SET state='Syncing'")
  s.db.close()
  s=storage(path)
  q=outbox(s)
  assert.equal(q.list()[0].state,'Queued')
  const id=q.list()[0].attempt
  q.enqueue(id,repo,branch,p.digest)
  let writes=0
  const fake={sync:async payload=>{writes++;assert.deepEqual(payload,p);return 'mock-commit'}}
  await Promise.all([q.tick(fake),q.tick(fake)])
  q.enqueue(id,repo,branch,p.digest)
  await q.tick(fake)
  assert.equal(writes,1)
  assert.equal(q.list().length,1)
  assert.equal(q.list()[0].state,'Synced')
  s.remove(id)
  assert.equal(q.list().length,0)
  s.db.close()
})
for(const code of [401,403,404,409,422,429,503]){
  test('queue handles GitHub '+code,async()=>{
    const s=storage(':memory:'),q=outbox(s)
    const p=approved(s,q)
    const e=new Fault('GitHub error',code)
    if(code===429)e.next=Date.now()+90000
    await q.tick({sync:async()=>{throw e}})
    const job=q.list()[0]
    if([429,503].includes(code)){
      assert.equal(job.state,'Queued')
      if(e.next)assert.ok(job.due>=e.next)
    }else{
      assert.equal(job.state,'Needs review')
      q.change(p.key,'retry')
    }
    q.change(p.key,'cancel')
    assert.equal(q.list()[0].state,'Cancelled')
    s.db.close()
  })
}
test('bounded backoff on network failure never logs credentials',async()=>{
  const s=storage(':memory:'),q=outbox(s)
  approved(s,q)
  for(let i=0;i<5;i++){
    s.db.exec('UPDATE jobs SET due=0')
    await q.tick({sync:async()=>{throw Error('secret')}})
  }
  assert.equal(q.list()[0].state,'Failed')
  assert.doesNotMatch(JSON.stringify(q.list()),/secret/)
  s.db.close()
})
test('REST adapter reconciles ambiguous successful writes and rejects human edits',async()=>{
  const s=storage(':memory:'),p=approved(s,outbox(s))
  let tree=[],writes=0,edited=false
  const adapter=github('test-only',async(url,options)=>{
    const {pathname:path}=new URL(url)
    const body=options.body&&JSON.parse(options.body)
    assert.equal(options.headers['X-GitHub-Api-Version'],'2026-03-10')
    if(path==='/user')return Response.json({login:'kamran-nizamani'})
    if(path==='/user/repos')return Response.json([{private:true,full_name:repo,name:'practice-test',permissions:{push:true}}])
    if(path.endsWith('/git/ref/heads/main'))return Response.json({object:{sha:'base'}})
    if(path.endsWith('/git/commits/base'))return Response.json({tree:{sha:'root'}})
    if(path.endsWith('/git/trees/root'))return Response.json({tree})
    if(path.endsWith('/git/trees')){
      assert.equal(body.base_tree,'root')
      tree=body.tree.map((v,i)=>({...v,sha:i+''}))
      return Response.json({sha:'new-tree'})
    }
    if(path.endsWith('/git/commits'))return Response.json({sha:'new-commit'})
    if(path.endsWith('/git/refs/heads/main')){
      assert.equal(body.force,false)
      writes++
      throw Error('connection dropped after write')
    }
    if(path.includes('/blobs/')){
      const row=tree[Number(path.split('/').at(-1))]
      return Response.json({encoding:'base64',content:Buffer.from(edited?'new human text':row.content).toString('base64')})
    }
    throw Error('unexpected operation')
  })
  await assert.rejects(adapter.sync(p),/connection dropped/)
  assert.match(await adapter.sync(p),/solution.py$/)
  edited=true
  await assert.rejects(adapter.sync(p),/Remote edits/)
  assert.equal(writes,1)
  s.db.close()
})
test('GitHub reset and retry-after are respected',async()=>{
  const time=Date.now()
  const client=github('test-only',async()=>new Response(null,{status:403,headers:{'retry-after':'120','x-ratelimit-remaining':'0','x-ratelimit-reset':String(Math.ceil(time/1000)+150)}}))
  await assert.rejects(client.repositories(),e=>e.status===429 && e.next>=time+150000)
})

test('Private repository discovery continues past the first page',async()=>{
  const client=github('fixture',async url=>{
    if(url.endsWith('/user'))return Response.json({login:'kamran-nizamani'})
    if(url.endsWith('page=1'))return Response.json(Array(30).fill({private:false}))
    return Response.json([{name:'practice',private:true,full_name:'kamran-nizamani/practice',permissions:{push:true},default_branch:'main'}])
  })
  assert.deepEqual(await client.repositories(),[{repo:'kamran-nizamani/practice',branch:'main'}])
})

test('reconcile only exact remote bytes, including BOM and invalid UTF-8 controls',async()=>{
  const s=storage(':memory:')
  try{
    const a=s.confirm(s.save(catalog[0],'# replacement character: �\ndef peak_window(nums, k): return 0').id)
    const p=preview(a,repo,branch)
    const [solution]=Object.keys(p.files)
    const entries=Object.entries(p.files)
    let change=bytes=>bytes, writes=0
    const adapter=github('fixture',async(url,options)=>{
      if(options.method!=='GET'){writes++;throw new Error('unexpected write')}
      const path=new URL(url).pathname
      if(path==='/user')return Response.json({login:'kamran-nizamani'})
      if(path==='/user/repos')return Response.json([{private:true,full_name:repo,name:'practice-test',permissions:{push:true}}])
      if(path.endsWith('/git/ref/heads/main'))return Response.json({object:{sha:'base'}})
      if(path.endsWith('/git/commits/base'))return Response.json({tree:{sha:'root'}})
      if(path.endsWith('/git/trees/root'))return Response.json({tree:entries.map(([path],i)=>({path,sha:String(i),mode:'100644',type:'blob'}))})
      const [file,content]=entries[Number(path.split('/').at(-1))]
      let bytes=Buffer.from(content,'utf8')
      if(file===solution)bytes=change(bytes)
      return Response.json({encoding:'base64',content:Buffer.isBuffer(bytes)?bytes.toString('base64'):bytes})
    })
    assert.match(await adapter.sync(p),/solution.py$/)
    const controls=[
      [bytes=>Buffer.concat([Buffer.from([0xef,0xbb,0xbf]),bytes]),'added BOM'],
      [bytes=>Buffer.concat([bytes.subarray(0,bytes.indexOf(Buffer.from('�'))),Buffer.from([0xff]),bytes.subarray(bytes.indexOf(Buffer.from('�'))+3)]),'malformed UTF-8'],
      [()=>'*not-base64*','invalid base64'],
    ]
    {
      const failures=[]
      for(const [mutate,label] of controls){
        change=mutate
        try{await assert.rejects(adapter.sync(p),{status:409,message:'Remote edits require review.'})}
        catch{failures.push(label)}
      }
      p.files[solution]='\uFEFF'+p.files[solution]
      entries[0][1]=p.files[solution]
      change=bytes=>bytes
      try{assert.match(await adapter.sync(p),/solution.py$/)}
      catch{failures.push('exact BOM')}
      assert.deepEqual(failures,[])
    }
    assert.equal(writes,0)
  }finally{s.db.close()}
})

test('refuse unpaired surrogate in approved files before requesting GitHub',async()=>{
  let calls=0
  const adapter=github('fixture',async()=>{calls++;throw new Error('unexpected request')})
  await assert.rejects(adapter.sync({files:{'solution.py':'# invalid \uD800'}}),
    {status:409,message:'Approved files contain invalid Unicode. Review the local draft.'})
  assert.equal(calls,0)
})

for(const state of ['Queued','Synced','Cancelled'])test('changed preview cannot reuse a '+state+' upload',async()=>{
  const s=storage(':memory:')
  try{
    const q=outbox(s),a=draft(s)
    const original=preview(a,repo,branch)
    q.enqueue(a.id,repo,branch,original.digest)
    if(state==='Synced')await q.tick({sync:async()=> 'fixture-commit'})
    if(state==='Cancelled')q.change(original.key,'cancel')
    assert.deepEqual(q.enqueue(a.id,repo,branch,original.digest),q.list())
    const changed=s.verify(a.id,{verdict:'passed',cases:[]})
    const updated=preview(changed,repo,branch)
    assert.equal(updated.key,original.key)
    assert.notEqual(updated.digest,original.digest)
    assert.throws(()=>q.enqueue(changed.id,repo,branch,updated.digest),{status:409,message:/different approved files/})
    assert.equal(q.list().length,1)
    assert.equal(q.list()[0].state,state)
    const payload=JSON.parse(s.db.prepare('SELECT payload FROM payloads WHERE id=?').get(original.key).payload)
    assert.deepEqual(payload,original)
    if(state==='Queued'){
      const sent=[]
      await q.tick({sync:async p=>{sent.push(p);return 'fixture-commit'}})
      assert.deepEqual(sent,[original])
    }
    const other=preview(changed,repo,'review-branch')
    assert.notEqual(other.key,original.key)
    q.enqueue(changed.id,repo,other.branch,other.digest)
    assert.equal(q.list().length,2)
  }finally{s.db.close()}
})

test('desktop upload approval is bound to the exact repository and branch',()=>{
  const s=storage(':memory:')
  try{
    const q=outbox(s),a=draft(s)
    const reviewed=preview(a,repo,branch)
    const destinations=[['kamran-nizamani/other-practice',branch],[repo,'other-branch']]
    const rejected=[]
    for(const [r,b] of destinations){
      assert.deepEqual(preview(a,r,b).files,reviewed.files)
      try{q.enqueue(a.id,r,b,reviewed.digest);rejected.push(false)}
      catch(e){rejected.push(/up-to-date preview/.test(e.message))}
    }
    assert.deepEqual(rejected,[true,true])
    assert.equal(q.list().length,0)
    // A newly reviewed destination remains eligible.
    const revised=preview(a,repo,'other-branch')
    q.enqueue(a.id,repo,revised.branch,revised.digest)
    q.enqueue(a.id,repo,revised.branch,revised.digest)
    assert.equal(q.list().length,1)
  }finally{s.db.close()}
})

test('legacy desktop payload is retained only after fresh destination-bound approval',async()=>{
  const s=storage(':memory:')
  try{
    const q=outbox(s),a=draft(s),current=preview(a,repo,branch)
    const legacy={...current,digest:hash(JSON.stringify(current.files))}
    q.enqueue(a.id,repo,branch,current.digest)
    s.db.prepare('UPDATE payloads SET payload=? WHERE id=?').run(JSON.stringify(legacy),current.key)
    assert.throws(()=>q.enqueue(a.id,repo,branch,legacy.digest),/up-to-date preview/)
    q.enqueue(a.id,repo,branch,current.digest)
    assert.equal(q.list().length,1)
    assert.equal(s.db.prepare('SELECT payload FROM payloads WHERE id=?').get(current.key).payload,JSON.stringify(legacy))
    const changed=s.verify(a.id,{verdict:'passed',cases:[]}),newView=preview(changed,repo,branch)
    assert.throws(()=>q.enqueue(a.id,repo,branch,newView.digest),{status:409,message:/different approved files/})
    await q.tick({sync:async p=>{assert.deepEqual(p,legacy);return 'fixture'}})
    assert.equal(q.list()[0].state,'Synced')
  }finally{s.db.close()}
})
