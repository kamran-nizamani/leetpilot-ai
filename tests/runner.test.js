import {test} from 'node:test'
import assert from 'node:assert/strict'
import {sandbox,invocation} from '../backend/runner.js'
import {catalog,plan} from '../extension/catalog.js'

const image='python@sha256:'+'a'.repeat(64)
const signal=new AbortController().signal
test('runner cannot start on unconfigured or unsupported hosts',async()=>{
  for(const runner of [sandbox(),sandbox('python:latest'),sandbox(image,undefined,'win32')]){
    assert.equal((await runner.verify({},signal)).verdict,'not_run')
  }
})
test('fixed invocation has defensive limits and no host mounts',()=>{
  const args=invocation(image,'example')
  for(const opt of ['--network=none','--runtime=runsc','--user=65534:65534','--read-only','--pids-limit=16','--memory=128m','--cap-drop=ALL','--rm','--pull=never']){
    assert.ok(args.includes(opt))
  }
  assert.ok(!args.some(x=>/^(-v|--mount|--privileged|--volume)/.test(x)))
})
function fixture(fn){
  return sandbox(image,async (opts,input)=>{
    switch(opts[0]){
      case 'info':return '{"runsc":{}}'
      case 'image':return '{}'
      case 'run':return fn(JSON.parse(input))
      case 'rm':return ''
      default:throw Error('Unexpected operation')
    }
  },'linux')
}
for(const problem of catalog)test('mock transport checks independent outputs for '+problem.id,async()=>{
  const cases=plan(problem)
  let i=0
  const correct=fixture(payload=>{
    assert.equal('expected' in payload,false)
    return JSON.stringify(cases[i++].expected)
  })
  assert.equal((await correct.verify({problem},signal)).verdict,'passed')
  const wrong=fixture(()=>JSON.stringify(null))
  assert.equal((await wrong.verify({problem},signal)).verdict,'failed')
})
for(const [expected,error] of [['timeout',{killed:true}],['output limit',{code:'ERR_CHILD_PROCESS_STDIO_MAXBUFFER',killed:true}],
  ['runtime error',{code:1}],['memory or killed',{code:137}],['runner unavailable',{code:125}]]){
  test('mock runner classifies '+expected,async()=>{
    const runner=fixture(()=>{throw Object.assign(new Error('private'),error)})
    const report=await runner.verify({problem:catalog[0]},signal)
    assert.equal(report.cases[0].status,expected)
    assert.ok(!JSON.stringify(report).includes('private'))
  })
}
test('cancellation does not start additional containers',async()=>{
  let count=0
  const control=new AbortController()
  const runner=fixture(()=>{count++;control.abort();return '12'})
  assert.equal((await runner.verify({problem:catalog[0]},control.signal)).verdict,'uncertain')
  assert.equal(count,1)
})

test('saved cases with malformed Unicode cannot reach the desktop guest',async()=>{
  const bad={id:'custom-fixture',signature:'identity(x)',cases:[{args:['\ud800'],expected:'\ufffd'}]}
  let calls=0
  const runner=fixture(()=>{calls++;return JSON.stringify('\ufffd')})
  const report=await runner.verify({problem:bad,code:'def identity(x): return x'},signal)
  assert.equal(report.verdict,'not_run')
  assert.match(report.reason,/invalid Unicode/i)
  assert.deepEqual(report.cases,[])
  assert.equal(calls,0)
})
