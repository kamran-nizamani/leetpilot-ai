import {test} from 'node:test'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {storage} from '../backend/db.js'
import {localServer} from '../backend/server.js'
import {catalog} from '../extension/catalog.js'
import {service} from '../backend/service.js'
import {ollama} from '../backend/ollama.js'
import {sandbox} from '../backend/runner.js'

const problem=catalog[0],code='def peak_window(nums, k):\n    pass'
const signal=new AbortController().signal
test('loopback server enforces origin, one-use code, session revocation, provenance and deletion',async t=>{
  const store=storage(':memory:')
  const server=localServer(service(store,ollama('unavailable',async()=>{throw Error()}),sandbox()),{pairing:'testing'})
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>{server.close();store.db.close()})
  const url='http://127.0.0.1:'+server.address().port
  let key=''
  const post=async(path,data={},origin=url)=>fetch(url+'/v1/'+path,{
    method:'POST',headers:{Origin:origin,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(data)})
  assert.equal((await post('pair',{code:'testing'},'https://example.org')).status,403)
  assert.equal((await post('pair',{code:'bad'})).status,401)
  key=(await (await post('pair',{code:'testing'})).json()).key
  assert.ok(key)
  assert.equal((await post('pair',{code:'testing'})).status,401)
  assert.equal((await post('history',{},'chrome-extension://'+'a'.repeat(32))).status,401)
  assert.equal((await post('connect',{consent:true})).status,403)
  assert.equal((await post('save',{problem,code:'a'.repeat(100000)})).status,413)
  const a=await (await post('save',{problem,code,source:'Platform-verified',accepted:true})).json()
  assert.equal(a.source,'Manual')
  assert.equal(a.confirmed,null)
  assert.equal((await (await post('save',{problem,code})).json()).id,a.id)
  assert.equal((await (await post('verify',{id:a.id})).json()).run.verdict,'not_run')
  assert.equal((await post('confirm',{id:a.id,consent:true,accepted:true,hash:'changed'})).status,400)
  await post('confirm',{id:a.id,consent:true,accepted:true,hash:a.code_hash})
  const edited=await (await post('save',{id:a.id,problem,code:code+'\n'})).json()
  assert.equal(edited.confirmed,null)
  assert.equal(edited.run,null)
  assert.deepEqual((await (await post('history')).json()).stats,{drafts:2,confirmed:1,passed:0,platform:0})
  assert.equal((await (await post('export',{id:a.id})).json()).runs.length,1)
  await post('delete',{id:a.id})
  assert.equal((await post('open',{id:a.id})).status,404)
  await post('unpair')
  assert.equal((await post('history')).status,401)
})
test('loopback save refuses malformed Unicode without rewriting valid code',async t=>{
  const store=storage(':memory:')
  const server=localServer(service(store,ollama('unavailable',async()=>{throw Error()}),sandbox()),{pairing:'unicode'})
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>{server.close();store.db.close()})
  const origin='http://127.0.0.1:'+server.address().port
  let key=''
  const post=(path,data={})=>fetch(origin+'/v1/'+path,{
    method:'POST',headers:{Origin:origin,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(data)})
  key=(await (await post('pair',{code:'unicode'})).json()).key
  const valid=code+'\n# سنڌي 🚀 �'
  const a=await (await post('save',{problem,code:valid})).json()
  assert.equal(a.code,valid)
  const bad=[]
  for(const surrogate of ['\uD800','\uDC00']){
    const response=await post('save',{id:a.id,problem,code:valid.replace('�',surrogate)})
    bad.push(response.status)
  }
  assert.deepEqual(bad,[400,400])
  assert.equal((await (await post('open',{id:a.id})).json()).code,valid)
  assert.equal((await (await post('history')).json()).stats.drafts,1)
  assert.equal((await (await post('save',{problem,code:valid})).json()).id,a.id)
})

test('assessment and missing consent never reach a model',async()=>{
  const db=storage(':memory:')
  let calls=0
  const api=service(db,{solve(){calls++}},sandbox())
  const form={problem,mode:'generate',code,consent:true}
  for(const b of [{...form,consent:false},{...form,problem:{...problem,context:'interview'}},{...form,code:'# https://leetcode.com/contest/x'}]){
    await assert.rejects(api.handle('assist',b,signal),/personal practice/)
  }
  assert.equal(calls,0)
  db.db.close()
})
const response=data=>new Response(JSON.stringify(data))
const model='local:small'
const fakeProvider=value=>ollama(model,async (url,options)=>{
  if(url.endsWith('/tags'))return response({models:[{name:model}]})
  const body=JSON.parse(options.body)
  assert.equal(body.stream,false)
  assert.equal(body.format.additionalProperties,false)
  return response({done:true,response:JSON.stringify(value)})
})
test('provider rejects malformed fields, unexpected authority and code in hints',async()=>{
  for(const result of [{},{hint:'def leaked():'},{hint:'x',accepted:true},{hint:'z'.repeat(2600)}]){
    await assert.rejects(fakeProvider(result).solve('hint',problem,code,'en',signal))
  }
  const result=await fakeProvider({hint:'Look at neighbors.'}).solve('hint',problem,code,'both',signal)
  assert.equal(result.hint,'Look at neighbors.')
  await assert.rejects(ollama('cloud:latest').solve('generate',problem,code,'en',signal),/Ollama/)
  await assert.rejects(ollama('local',async()=>{throw Error('offline')}).solve('generate',problem,code,'en',signal),/Ollama/)
})
test('structured candidate, local verification and repair ceiling retain original expectations',async()=>{
  const db=storage(':memory:')
  const result={code,strategy:'scan',time:'linear',space:'constant',workedExample:'12',correctness:'invariant',assumptions:'valid k',edgeCases:'negative'}
  const api=service(db,fakeProvider(result),{verify:async a=>({verdict:'failed',cases:[{...a.problem.cases[0],status:'wrong answer',actual:0}]})})
  const options={problem,mode:'generate',code,consent:true}
  const first=await api.handle('assist',options,signal)
  let attempt=first
  for(let i=1;i<=2;i++){
    attempt=await api.handle('assist',{id:attempt.id,mode:'repair',consent:true},signal)
    assert.equal(attempt.depth,i)
    assert.equal(attempt.run.cases[0].expected,12)
  }
  await assert.rejects(api.handle('assist',{id:attempt.id,mode:'repair',consent:true},signal),/Repair/)
  assert.equal(db.stats().drafts,3)
  db.db.close()
})
