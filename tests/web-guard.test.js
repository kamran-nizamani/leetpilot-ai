import {test} from 'node:test'
import assert from 'node:assert/strict'
import {browserAction} from '../web/store.js'
import {catalog} from '../extension/catalog.js'

const form={problem:catalog[0],code:'def peak_window(nums, k):\n    pass',consent:true}
const signal=new AbortController().signal

test('web AI guard rejects explicit assessment context before browser storage or inference',async()=>{
  for (const mode of ['hint','explain','generate','repair']) {
    for (const context of ['live interview','%61ssessment']) {
      await assert.rejects(browserAction('assist',{...form,mode,problem:{...form.problem,context}},signal),
        {status:403,message:'AI and sharing are limited to permitted personal practice.'})
    }
  }
})

test('other browser AI guard checks still reject without side effects',async()=>{
  for (const patch of [{consent:false},{code:form.code+'\n# live contest'},
    {problem:{...form.problem,id:undefined,url:'https://example.org/interview/live'}}]) {
    await assert.rejects(browserAction('assist',{...form,mode:'generate',...patch},signal),{status:403})
  }
})
