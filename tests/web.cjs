const {chromium}=require('playwright')
const {createServer}=require('node:http')
const {readFileSync,existsSync}=require('node:fs')
const assert=require('node:assert/strict')
const {once}=require('node:events')
const {headers}=require('../vercel.json')
const security=Object.fromEntries(headers[0].headers.map(h=>[h.key,h.value]))
const types={html:'text/html',css:'text/css',js:'text/javascript',svg:'image/svg+xml'}
const server=createServer((req,res)=>{
  const url=req.url==='/'?'/index.html':req.url
  if(url.includes('..')||!/^\/[a-zA-Z0-9_./-]+\.(html|css|js|svg|wasm)$/.test(url)||!existsSync('dist/web'+url)){
    res.writeHead(404);res.end();return
  }
  res.writeHead(200,{'Content-Type':url.endsWith('.wasm')?'application/wasm':types[url.split('.').at(-1)]+'; charset=utf-8',...security,...(url.startsWith('/runtime/assets/')&&url.endsWith('.js')?Object.fromEntries(headers[1].headers.map(h=>[h.key,h.value])):{})})
  res.end(readFileSync('dist/web'+url))
})
async function main(){
  const browser=await chromium.launch({headless:true,executablePath:process.env.LP_CHROME||undefined,
    channel:process.env.LP_CHROME?undefined:'chromium'})
  try{
    server.listen(0,'127.0.0.1')
    await once(server,'listening')
    const origin='http://127.0.0.1:'+server.address().port+'/'
    const page=await browser.newPage()
    const failures=[]
    page.on('pageerror',e=>failures.push(e.message))
    page.on('request',r=>{
      if(r.method()==='GET'&&r.url().startsWith(origin+'runtime/assets/')&&r.url().endsWith('.wasm'))return
      if(!r.url().startsWith('blob:')&&(!r.url().startsWith(origin)||r.method()!=='GET'||['fetch','xhr'].includes(r.resourceType())))failures.push(r.url())
    })
    page.setDefaultTimeout(8000)
    const click=selector=>page.locator(selector).click()
    const nav=key=>click('nav [data-page="'+key+'"]')
    const ready=async current=>current.getByText('Browser mode',{exact:true}).waitFor()
    await page.goto(origin)
    await ready(page)
    assert.equal(await page.locator('dialog[open]').count(),0)
    await click('#hint')
    await click('[data-tab=coach]')
    await page.getByText('Reveal next hint').click()
    assert.equal(await page.locator('#hints p').count(),2)
    const code='def peak_window(nums, k):\n    return min(nums)'
    await page.locator('#code').fill(code)
    await nav('sync')
    await page.getByText('Save and preview files',{exact:true}).click()
    await page.getByText('Local file preview',{exact:true}).waitFor()
    for(const file of ['solution.py','metadata.json','README.md'])assert.ok((await page.locator('#files').innerText()).includes(file))
    assert.equal(await page.getByText('Queue these files').count(),0)
    await page.reload()
    await ready(page)
    await nav('sync')
    await page.locator('#savedVersion option').nth(1).waitFor({state:'attached'})
    await page.locator('#savedVersion').selectOption({index:1})
    await page.locator('#syncTitle').filter({hasText:'Peak Window'}).waitFor()
    await nav('history')
    await page.locator('#records .record').waitFor()
    await page.locator('#records').getByText('Open',{exact:true}).click()
    await page.getByRole('button',{name:'Review code'}).waitFor()
    assert.equal(await page.locator('#code').inputValue(),code)
    await page.getByRole('button',{name:'Review code'}).click()
    await page.getByText('View sync preview').click()
    await page.locator('#repo').fill('invalid')
    await click('#preview')
    await page.getByText('Local file preview',{exact:true}).waitFor()
    assert.match(await page.locator('#files').innerText(),/return min/)
    await page.locator('#repo').fill('kamran-nizamani/practice-test')
    await click('#preview')
    await page.getByText('Download file bundle').waitFor()
    assert.match(await page.locator('#files').innerText(),/return min/)
    await nav('practice')
    await click('#custom')
    const fields={title:'Two hills',statement:'Add heights',constraints:'Integers',signature:'hills(a, b)',cases:'[{"args":[3,4],"expected":7}]'}
    for(const [name,value] of Object.entries(fields))await page.locator('form [name='+name+']').fill(value)
    for(const signature of ['__debug__(a, b)','hills(__debug__, b)']){
      await page.locator('form [name=signature]').fill(signature)
      await click('form .primary')
      await page.getByText('Python reserves __debug__; choose another function or parameter name.',{exact:true}).waitFor()
      assert.equal(await page.locator('dialog[open]').count(),1)
    }
    await page.locator('form [name=signature]').fill(fields.signature)
    await click('form .primary')
    await page.getByText('Two hills',{exact:true}).waitFor()
    await click('#save')
    await nav('history')
    await page.locator('#records .record').nth(1).waitFor()
    const other=await browser.newPage()
    await other.goto(origin)
    await ready(other)
    await other.locator('nav [data-page=history]').click()
    await other.getByText('No matching drafts.',{exact:false}).waitFor({timeout:5000})
    await other.close()
    await page.locator('#records .record').first().getByText('Delete',{exact:true}).click()
    await click('dialog .primary')
    await page.locator('#records .record').nth(1).waitFor({state:'detached'})
    await nav('practice')
    await click('#next')
    for(const width of [320,390,768,1024,1440]){
      await page.setViewportSize({width,height:840})
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0)
    }
    await page.reload()
    await ready(page)
    page.setDefaultTimeout(30000)
    await page.locator('#code').fill(code)
    await click('#verify')
    const result=page.locator('#cases .case-note')
    await result.filter({hasText:/failed|error/i}).waitFor()
    assert.match(await result.textContent(),/failed/)
    await page.locator('#code').fill('def peak_window(nums, k):\n    best=sum(nums[:k])\n    for i in range(len(nums)-k+1):\n        best=max(best,sum(nums[i:i+k]))\n    return best')
    await click('#verify')
    await result.filter({hasText:/passed/}).waitFor()
    assert.match(await result.textContent(),/^passed/)
    assert.deepEqual(failures,[])
    await page.reload()
    await ready(page)
    await nav('history')
    await page.locator('#records .record').first().getByText('Open',{exact:true}).click()
    await result.filter({hasText:/^passed/}).waitFor()
    await page.evaluate(()=>{
      Object.defineProperty(globalThis,'LanguageModel',{configurable:true,value:{
        availability:async()=>'available',
        create:async()=>({prompt:async()=>'Fixture explanation',destroy(){}})
      }})
    })
    const blocked=await page.evaluate(async()=>{
      const {browserAction}=await import('/web/store.js')
      const {catalog}=await import('/extension/catalog.js')
      const before=(await browserAction('history',{})).stats.drafts
      let status
      try{
        await browserAction('assist',{problem:{...catalog[0],context:'live assessment'},
          code:'def peak_window(nums, k): return 0',mode:'explain',consent:true},new AbortController().signal)
      }catch(e){status=e.status}
      return {status,before,after:(await browserAction('history',{})).stats.drafts}
    })
    assert.equal(blocked.status,403)
    assert.equal(blocked.after,blocked.before)
    await click('#explain')
    await click('dialog .primary')
    await page.getByText('Fixture explanation').waitFor()
    await click('[data-tab=review]')
    await page.getByText('Confirm acceptance',{exact:true}).click()
    await click('dialog .primary')
    await page.getByText('User-confirmed',{exact:true}).first().waitFor()
    await nav('sync')
    const writes=[]
    let destinationProbe=false
    let releaseUpload,markUploadStarted,releaseConnect,markConnectStarted
    const uploadStarted=new Promise(resolve=>{markUploadStarted=resolve})
    const uploadGate=new Promise(resolve=>{releaseUpload=resolve})
    const connectStarted=new Promise(resolve=>{markConnectStarted=resolve})
    const connectGate=new Promise(resolve=>{releaseConnect=resolve})
    async function reached(promise,label){
      let timer
      try{await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label+' never reached the mock GitHub route')),8000)})])}
      finally{clearTimeout(timer)}
    }
    await page.route('https://api.github.com/**',async route=>{
      const req=route.request()
      const path=new URL(req.url()).pathname
      if(req.method()!=='GET')writes.push(path)
      if(path==='/user'){
        markConnectStarted()
        await connectGate
      }
      if(!destinationProbe&&req.method()==='POST'&&path.endsWith('/git/trees')){
        markUploadStarted()
        await uploadGate
      }
      const json=path==='/user'?{login:'kamran-nizamani'}:
        path==='/user/repos'?[{private:true,permissions:{push:true},name:'practice-test',full_name:'kamran-nizamani/practice-test',default_branch:'main'},...(destinationProbe?[{private:true,permissions:{push:true},name:'other-practice',full_name:'kamran-nizamani/other-practice',default_branch:'main'}]:[])]:
        path.includes('/ref/heads/')?{object:{sha:'head'}}:
        path.endsWith('/commits/head')?{tree:{sha:'base'}}:
        path.endsWith('/trees/base')?{tree:[]}:
        path.endsWith('/trees')?{sha:'tree'}:
        path.endsWith('/commits')?{sha:'commit'}:{object:{sha:'commit'}}
      await route.fulfill({json,headers:{'Access-Control-Allow-Origin':'*'}})
    })
    await page.locator('#credential').fill('github_pat_'+'x'.repeat(40))
    await click('#connect')
    await click('dialog .primary')
    try{
      await reached(connectStarted,'Connection')
      const pending=await page.evaluate(async()=>{
        const {browserAction,capabilities}=await import('/web/hosted.js')
        const errors={}
        for(const action of ['connect','disconnect']){
          try{await browserAction(action,{consent:true})}catch(e){errors[action]=e.message}
        }
        return {errors,connected:capabilities().connected}
      })
      assert.equal(pending.connected,false)
      assert.match(pending.errors.connect,/Disconnect the current GitHub session/)
      assert.match(pending.errors.disconnect,/Wait for the connection check to finish/)
    }finally{releaseConnect()}
    await page.locator('#disconnect').waitFor()
    // A preview for one destination must never authorize another, even
    // when both repositories are private and the reviewed file bytes match.
    destinationProbe=true
    try{
      const rejected=await page.evaluate(async()=>{
        const {browserAction}=await import('/web/hosted.js')
        const id=document.querySelector('#savedVersion').value
        const repo='kamran-nizamani/practice-test',branch='main'
        const reviewed=await browserAction('preview',{id,repo,branch})
        const outcomes=[]
        for(const target of [{repo,branch:'other-branch'},{repo:'kamran-nizamani/other-practice',branch}]){
          const jobs=await browserAction('enqueue',{id,...target,digest:reviewed.digest,publish:true,consent:true})
          outcomes.push({state:jobs.find(j=>j.id===id).state,error:jobs.find(j=>j.id===id).error})
          await browserAction('cancel',{key:id})
        }
        return outcomes
      })
      assert.ok(rejected.every(job=>job.state==='Failed'&&/review/i.test(job.error)),JSON.stringify(rejected))
      assert.equal(writes.length,0,'A changed destination must not reach any GitHub write')
    }finally{destinationProbe=false}
    await click('#preview')
    await page.getByText('Queue these files').click()
    assert.equal(writes.length,0)
    await click('dialog .primary')
    try{
      await reached(uploadStarted,'Upload')
      await click('#disconnect')
      assert.equal(await page.evaluate(async()=> (await import('/web/hosted.js')).capabilities().connected),true,
        'An in-flight upload must keep its connected session')
      await page.getByText('Wait for the upload to finish before disconnecting.',{exact:true}).waitFor({timeout:3000})
      assert.equal(await page.locator('#disconnect').isVisible(),true)
      assert.equal(await page.locator('#credential').isVisible(),false)
      assert.equal(writes.length,1)
      const reconnect=await page.evaluate(async()=>{
        const {browserAction}=await import('/web/hosted.js')
        try{await browserAction('connect',{consent:true});return null}catch(e){return e.message}
      })
      assert.match(reconnect,/Disconnect the current GitHub session/)
    }finally{releaseUpload()}
    await page.getByText('Uploaded',{exact:true}).waitFor()
    assert.equal(writes.length,3)
    await click('#disconnect')
    await page.locator('#credential').waitFor()
    assert.equal(await page.locator('#credential').inputValue(),'')
    assert.equal(await page.evaluate(async()=> (await import('/web/hosted.js')).capabilities().connected),false)
    // The shared adapter must also retain exact byte semantics in Chromium.
    const reconciliation=await page.evaluate(async()=>{
      const {github}=await import('/shared/github.js')
      const repo='kamran-nizamani/practice-test',dir='problems/fixture'
      const file=dir+'/solution.py',content='# �'
      const encode=bytes=>btoa(String.fromCharCode(...bytes))
      const expected=new TextEncoder().encode(content)
      let remote=encode(expected),writes=0
      const adapter=github('synthetic',async(url,options)=>{
        if(options.method!=='GET'){writes++;throw Error('unexpected write')}
        const path=new URL(url).pathname
        const body=path==='/user'?{login:'kamran-nizamani'}:
          path==='/user/repos'?[{private:true,permissions:{push:true},name:'practice-test',full_name:repo}]:
          path.includes('/ref/heads/')?{object:{sha:'base'}}:
          path.endsWith('/commits/base')?{tree:{sha:'root'}}:
          path.endsWith('/trees/root')?{tree:[{path:file,mode:'100644',sha:'blob',type:'blob'}]}:
          {encoding:'base64',content:remote}
        return Response.json(body)
      })
      const payload={repo,branch:'main',dir,files:{[file]:content}}
      const exact=await adapter.sync(payload)
      const conflicts=[]
      for(const bytes of [[0xef,0xbb,0xbf,...expected],[35,32,255]]){
        remote=encode(bytes)
        try{await adapter.sync(payload);conflicts.push(null)}
        catch(e){conflicts.push(e.status)}
      }
      return {exact,conflicts,writes}
    })
    assert.match(reconciliation.exact,/solution.py$/)
    assert.deepEqual(reconciliation.conflicts,[409,409])
    assert.equal(reconciliation.writes,0)
    // A custom problem may legitimately expect JSON null (Python None).
    // JSON.stringify must not silently turn NaN or infinity into null.
    await nav('practice')
    await click('#custom')
    const nullable={title:'Nullable result',statement:'Return no value or a list containing no value.',
      constraints:'Use JSON-compatible results.',signature:'nullable(n)',
      cases:'[{"args":[0],"expected":null},{"args":[1],"expected":[null]}]'}
    for(const [name,value] of Object.entries(nullable))await page.locator('form [name='+name+']').fill(value)
    await click('form .primary')
    await page.getByText('Nullable result',{exact:true}).waitFor()
    const invalid='def nullable(n):\n    return float("nan") if n == 0 else [float("inf")]'
    await page.locator('#code').fill(invalid)
    await click('#verify')
    await result.filter({hasText:/Unsupported or oversized result|^passed|^failed/}).waitFor()
    assert.match(await result.textContent(),/Unsupported or oversized result/,
      'NaN must not pass a case whose expected result is null')
    await page.reload()
    await ready(page)
    await nav('history')
    await page.locator('#records .record').filter({hasText:'Nullable result'}).first().getByText('Open',{exact:true}).click()
    await result.filter({hasText:/Unsupported or oversized result/}).waitFor()
    await page.locator('#code').fill('def nullable(n):\n    return None if n == 0 else [None]')
    await click('#verify')
    await result.filter({hasText:/^passed/}).waitFor()
    assert.match(await result.textContent(),/passed · 2 of 2/)
    // Run real Monty WebAssembly with controlled, local-only fixtures.
    const resultChecks=await page.evaluate(async()=>{
      const {check}=await import('/runtime/python.js')
      const cases=[
        ['float("inf")',null,'error'],
        ['-float("inf")',null,'error'],
        ['[float("nan")]',[null],'error'],
        ['[float("inf")]',[null],'error'],
        ['[{1, 2}]',[null],'error'],
        ['0',null,'failed'],
        ['[None, True, 7, "text"]',[null,true,7,'text'],'passed'],
        ['2.5',2,'failed'],
      ]
      const reports=[]
      for(const [expression,expected,verdict] of cases){
        const report=await check('def probe(): return '+expression,'probe',[{args:[],expected}],new AbortController().signal)
        reports.push({expression,expected:verdict,actual:report.verdict})
      }
      return reports
    })
    for(const row of resultChecks)assert.equal(row.actual,row.expected,row.expression)
    // Monty converts isolated surrogate inputs and Python surrogate escapes
    // to U+FFFD. Neither may earn credit for changed test values.
    const unicodeChecks=await page.evaluate(async()=>{
      const {check}=await import('/runtime/python.js')
      const fixtures=[
        {code:'def probe(x): return x',args:['\ud800'],expected:'\ufffd',verdict:'error'},
        {code:'def probe(x): return x',args:['\udc00'],expected:'\ufffd',verdict:'error'},
        {code:'def probe(x): return x',args:[['\ud800']],expected:['\ufffd'],verdict:'error'},
        {code:'def probe(x): return x',args:['\ufffd'],expected:'\ud800',verdict:'error'},
        {code:'def probe(x): return x',args:['text'],expected:['\udfff'],verdict:'error'},
        {code:String.raw`def probe(): return "\ud800"`,args:[],expected:'\ufffd',verdict:'error'},
        {code:String.raw`def probe(): return "\udc00"`,args:[],expected:'\ufffd',verdict:'error'},
        {code:String.raw`def probe(): return ["\U0000DFFF"]`,args:[],expected:['\ufffd'],verdict:'error'},
        {code:'def probe(x): return x',args:['\ufffd'],expected:'\ufffd',verdict:'passed'},
        {code:'def probe(x): return x',args:[['😀','سندھی']],expected:['😀','سندھی'],verdict:'passed'},
        {code:String.raw`def probe(): return "\U0001F600"`,args:[],expected:'😀',verdict:'passed'},
      ]
      const rows=[]
      for(const f of fixtures){
        const report=await check(f.code,'probe',[{args:f.args,expected:f.expected}],new AbortController().signal)
        rows.push({expected:f.verdict,actual:report.verdict,reason:report.reason,cases:report.cases})
      }
      return rows
    })
    for(const row of unicodeChecks){
      assert.equal(row.actual,row.expected,JSON.stringify(row))
      if(row.expected==='error'){
        assert.match(row.reason,/Unicode/i)
        assert.deepEqual(row.cases,[])
      }
    }
    // Reject malformed examples from the real custom-form path, while
    // permitting ordinary replacement characters and supplementary text.
    await nav('practice')
    await click('#custom')
    const unicodeFields={title:'Unicode identity',statement:'Return the input.',constraints:'Text',signature:'identity(x)',
      cases:String.raw`[{"args":["\ud800"],"expected":"\ufffd"}]`}
    for(const [name,value] of Object.entries(unicodeFields))await page.locator('form [name='+name+']').fill(value)
    await click('form .primary')
    await page.locator('form .error').filter({hasText:/invalid Unicode/i}).waitFor()
    await page.locator('form [name=cases]').fill(JSON.stringify([{args:['😀'],expected:'😀'},{args:['�'],expected:'�'}]))
    await click('form .primary')
    await page.getByText('Unicode identity',{exact:true}).waitFor()
    await page.locator('#code').fill('def identity(x): return x')
    await click('#verify')
    await result.filter({hasText:/^passed/}).waitFor()
    assert.match(await result.textContent(),/passed · 2 of 2/)
    // The judge must not share a fixed helper variable name with submissions.
    const argumentChecks=await page.evaluate(async()=>{
      const {check}=await import('/runtime/python.js')
      const fixtures=[
        {code:'def _lp_args(n): return n + 1',name:'_lp_args',args:[3],expected:4,verdict:'passed'},
        {code:'_lp_args = [9]\ndef probe(n): return n',name:'probe',args:[1],expected:9,verdict:'failed'},
        {code:'_lp_args = [9]\n_lp_args_1 = [8]\ndef probe(n): return n',name:'probe',args:[1],expected:1,verdict:'passed'},
        {code:'def probe(n): return n + 1',name:'probe',args:[3],expected:4,verdict:'passed'}
      ]
      const reports=[]
      for(const fixture of fixtures){
        const {code,name,args,expected,verdict}=fixture
        const report=await check(code,name,[{args,expected}],new AbortController().signal)
        reports.push({name,code,actual:report.verdict,expected:verdict,report})
      }
      return reports
    })
    assert.deepEqual(argumentChecks.map(row=>row.actual),argumentChecks.map(row=>row.expected),JSON.stringify(argumentChecks))
    assert.deepEqual(argumentChecks.map(row=>row.report.cases[0].actual),[4,1,1,4])
    // Exercise the same legitimate function name through the custom form.
    await nav('practice')
    await click('#custom')
    const helperName={title:'Helper name overlap',statement:'Increment the input.',
      constraints:'Use a single integer.',signature:'_lp_args(n)',
      cases:'[{"args":[3],"expected":4},{"args":[7],"expected":8}]'}
    for(const [name,value] of Object.entries(helperName))await page.locator('form [name='+name+']').fill(value)
    await click('form .primary')
    await page.getByText('Helper name overlap',{exact:true}).waitFor()
    await page.locator('#code').fill('def _lp_args(n): return n + 1')
    await click('#verify')
    await result.filter({hasText:/^passed/}).waitFor()
    assert.match(await result.textContent(),/passed · 2 of 2/)
    // IndexedDB IDs hash UTF-8 bytes. A lone surrogate used to hash to
    // the same ID as a genuine replacement character and return another draft.
    const unicode=await page.evaluate(async()=>{
      const {browserAction}=await import('/web/store.js')
      const problem={title:'Unicode fixture',statement:'Return a number.',constraints:'Integer result.',
        signature:'probe()',cases:[{args:[],expected:1}]}
      const valid='def probe(): return 1\n# سنڌي 🚀 �'
      const a=await browserAction('save',{problem,code:valid})
      const before=(await browserAction('history',{})).stats.drafts
      const rejected=[]
      for(const surrogate of ['\uD800','\uDC00']){
        try{await browserAction('save',{problem,code:valid.replace('�',surrogate),id:a.id});rejected.push(false)}
        catch(e){rejected.push(e.status===400)}
      }
      const reopened=await browserAction('open',{id:a.id})
      const repeated=await browserAction('save',{problem,code:valid})
      return {rejected,before,after:(await browserAction('history',{})).stats.drafts,
        codeMatches:reopened.code===valid,repeatMatches:repeated.id===a.id}
    })
    assert.equal(unicode.before,unicode.after)
    assert.ok(unicode.codeMatches&&unicode.repeatMatches)
    // Seed an old malformed record with the same historical UTF-8 hash.
    // A new valid draft must not be reported as saved if that ID is occupied.
    const legacy=await page.evaluate(async()=>{
      const {browserAction}=await import('/web/store.js')
      const problem={title:'Legacy Unicode fixture',statement:'Return a number.',constraints:'Integer result.',
        signature:'probe()',cases:[{args:[],expected:1}]}
      const valid='def probe(): return 1\n# �'
      const a=await browserAction('save',{problem,code:valid})
      const db=await new Promise((resolve,reject)=>{
        const request=indexedDB.open('leetpilot-practice',1)
        request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)
      })
      const malformed=valid.replace('�','\uD800')
      await new Promise((resolve,reject)=>{
        const tx=db.transaction('snapshots','readwrite')
        tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error)
        tx.objectStore('snapshots').put({...a,code:malformed})
      })
      db.close()
      let status
      try{await browserAction('save',{problem,code:valid})}
      catch(e){status=e.status}
      const retained=await browserAction('open',{id:a.id})
      return {status,unchanged:retained.code===malformed}
    })
    assert.deepEqual({rejected:unicode.rejected,legacy:legacy.status},{rejected:[true,true],legacy:409})
    assert.equal(legacy.unchanged,true)
    // Local, mocked model output: editing an assisted draft must preserve
    // provenance, including when the exact edited code already exists as manual.
    const lineage=await page.evaluate(async()=>{
      const {browserAction}=await import('/web/store.js')
      const problem={title:'Provenance fixture',statement:'Return a number.',constraints:'Integer result.',
        signature:'probe()',cases:[{args:[],expected:3}]}
      const original='def probe(): return 1', generated='def probe(): return 2', edited='def probe(): return 3'
      const manual=await browserAction('save',{problem,code:original})
      const independent=await browserAction('save',{problem,code:edited})
      Object.defineProperty(globalThis,'LanguageModel',{configurable:true,value:{
        availability:async()=>'available',
        create:async()=>({prompt:async()=>generated,destroy(){}})
      }})
      const a=await browserAction('assist',{problem,code:original,id:manual.id,mode:'generate',consent:true},new AbortController().signal)
      const changed=await browserAction('save',{problem,code:edited,id:a.id})
      const repeated=await browserAction('save',{problem,code:edited,id:changed.id})
      const originalRecord=await browserAction('open',{id:independent.id})
      const freshEdit=await browserAction('save',{problem,code:'def probe(): return 4',id:a.id})
      // The reverse collision also keeps an independently saved manual record distinct.
      const manualAfter=await browserAction('save',{problem,code:generated})
      // When AI returns exact previously saved manual code, retain both origins.
      Object.defineProperty(globalThis,'LanguageModel',{configurable:true,value:{
        availability:async()=>'available',
        create:async()=>({prompt:async()=>original,destroy(){}})
      }})
      const sameCode=await browserAction('assist',{problem,code:original,id:manual.id,mode:'generate',consent:true},new AbortController().signal)
      const manualBefore=await browserAction('open',{id:manual.id})
      const preview=await browserAction('preview',{id:changed.id,repo:'kamran-nizamani/practice-test',branch:'main'})
      return {a,changed,repeated,originalRecord,freshEdit,manualAfter,sameCode,manualBefore,meta:JSON.parse(Object.entries(preview.files).find(([path])=>path.endsWith('/metadata.json'))[1])}
    })
    assert.equal(lineage.a.source,'AI-assisted')
    assert.equal(lineage.changed.source,'Edited with AI')
    assert.notEqual(lineage.changed.id,lineage.originalRecord.id)
    assert.equal(lineage.originalRecord.source,'Manual')
    assert.equal(lineage.changed.previous,lineage.a.code)
    assert.deepEqual(lineage.changed.guidance,lineage.a.guidance)
    assert.equal(lineage.repeated.id,lineage.changed.id)
    assert.equal(lineage.meta.source,'Edited with AI')
    assert.equal(lineage.freshEdit.source,'Edited with AI')
    assert.equal(lineage.freshEdit.previous,lineage.a.code)
    assert.equal(lineage.freshEdit.run,null)
    assert.equal(lineage.freshEdit.confirmed,null)
    assert.equal(lineage.manualAfter.source,'Manual')
    assert.notEqual(lineage.manualAfter.id,lineage.a.id)
    assert.equal(lineage.sameCode.source,'AI-assisted')
    assert.notEqual(lineage.sameCode.id,lineage.manualBefore.id)
    assert.equal(lineage.manualBefore.source,'Manual')
    await page.reload()
    await ready(page)
    await nav('history')
    await page.locator('#records .record').filter({hasText:'Provenance fixture'}).filter({hasText:'Edited with AI'}).first().waitFor()
    assert.deepEqual(failures.filter(url=>!url.startsWith('https://api.github.com/')),[])
    console.log('Web build passed · restricted network, hints, save, reload, review, file preview, custom entry, isolated profiles, deletion and five widths')
  }finally{
    server.close()
    await browser.close()
  }
}
main().catch(e=>{console.error(e);process.exitCode=1})
