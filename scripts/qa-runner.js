// Run only on a disposable local Linux engine after the isolation review.
import assert from 'node:assert/strict'
import {sandbox} from '../backend/runner.js'
import {execFileSync} from 'node:child_process'
const runner=sandbox(process.env.LEETPILOT_IMAGE)
assert.ok(await runner.ready(),'Isolated runner unavailable')
const cases=[
  ['return n+1','passed'],
  ['return n-1','wrong answer'],
  ['while True: pass','timeout'],
  ['print("x"*50000)','output limit'],
  ['return bytearray(250000000)','memory or killed','runtime error'],
  ['open("/blocked-write","w")','runtime error'],
  ['import socket; socket.create_connection(("192.0.2.1", 80), 1)','runtime error'],
  ['raise RuntimeError()','runtime error'],
  ['import os; os._exit(5)','runtime error']
]
const problem={id:'custom-test',signature:'inc(n)',cases:[{args:[1],expected:2}]}
for(const [body,...expected] of cases){
  const result=await runner.verify({problem,code:'def inc(n):\n    '+body},new AbortController().signal)
  assert.ok(expected.includes(result.cases[0].status),body)
}
const result=await runner.verify({problem,code:'def inc(n):\n    while True: pass'},AbortSignal.timeout(1200))
assert.equal(result.verdict,'uncertain')
assert.equal(execFileSync('docker',['--host=unix:///var/run/docker.sock','ps','-aq','--filter','name=^/lp-'],{encoding:'utf8'}).trim(),'')
console.log('Configured guest checks passed')
