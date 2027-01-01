import {test} from 'node:test'
import assert from 'node:assert/strict'
import {catalog, oracle, plan} from '../extension/catalog.js'
import {validate, permitted} from '../backend/domain.js'

test('ten independent problem examples and negative controls',()=>{
  const expected=[12,3,2,true,6,3,2,4,5,3]
  assert.equal(catalog.length,expected.length)
  for (const [i,p] of catalog.entries()){
    const result=oracle(p.id,p.cases[0].args)
    assert.deepEqual(result,expected[i],p.title)
    assert.notDeepEqual(result,false,p.title)
    assert.deepEqual(plan(p),plan(p))
    assert.ok(plan(p).length>=5)
    assert.equal(validate(p).id,p.id)
  }
})
test('assessment signals and missing consent fail closed',()=>{
  const p=catalog[0]
  for(const url of ['https://leetcode.com/contest/x','https://example.org/interview/live','https://example.org/%61ssessment']){
    assert.throws(()=>permitted({...p,url},true))
  }
  assert.throws(()=>permitted(p,false))
  assert.throws(()=>validate({...p,constraints:''}))
  assert.throws(()=>validate({...p,cases:[]}))
})

test('custom Python signatures reject assignment to __debug__ but permit soft keywords',()=>{
  const base={title:'Compare integers',statement:'Return the integer value.',constraints:'Safe integers',cases:[{args:[1],expected:1}]}
  for(const signature of ['__debug__(x)','f(__debug__)']){
    assert.throws(()=>validate({...base,signature}),/Python reserves __debug__/)
  }
  assert.equal(validate({...base,signature:'match(case)'}).signature,'match(case)')
  assert.equal(validate({...base,signature:'f(__debug___)'}).signature,'f(__debug___)')
})

test('custom example strings reject isolated UTF-16 surrogates without replacing legitimate Unicode', async t=>{
  const base={title:'Unicode identity',statement:'Return the input.',constraints:'Text values or nested lists.',signature:'identity(x)'}
  for(const c of [
    {args:['\ud800'],expected:'\ufffd'},
    {args:['\udc00'],expected:'\ufffd'},
    {args:[['\ud800']],expected:['\ufffd']},
    {args:['\ufffd'],expected:'\ud800'},
    {args:['Unicode'],expected:['\udfff']},
  ]){
    await t.test(JSON.stringify(c),()=>assert.throws(()=>validate({...base,cases:[c]}),/invalid Unicode/i))
  }
  for(const value of ['\ufffd','😀','سندھی',['😀','سندھی'],null,1]){
    const cases=[{args:[value],expected:value}]
    assert.deepEqual(validate({...base,cases}).cases,cases)
  }
})
