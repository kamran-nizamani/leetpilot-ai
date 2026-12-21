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
    await click('#save')
    await page.getByText('Draft saved locally.').waitFor()
    await page.reload()
    await ready(page)
    await nav('history')
    await page.locator('#records .record').waitFor()
    await page.locator('#records').getByText('Open',{exact:true}).click()
    await page.getByRole('button',{name:'Review code'}).waitFor()
    assert.equal(await page.locator('#code').inputValue(),code)
    await page.getByRole('button',{name:'Review code'}).click()
    await page.getByText('View sync preview').click()
    await page.locator('#repo').fill('kamran-nizamani/practice-test')
    await click('#preview')
    await page.getByText('Download file bundle').waitFor()
    assert.match(await page.locator('#files').innerText(),/return min/)
    await nav('practice')
    await click('#custom')
    const fields={title:'Two hills',statement:'Add heights',constraints:'Integers',signature:'hills(a, b)',cases:'[{"args":[3,4],"expected":7}]'}
    for(const [name,value] of Object.entries(fields))await page.locator('form [name='+name+']').fill(value)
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
    console.log('Web build passed · restricted network, hints, save, reload, review, file preview, custom entry, isolated profiles, deletion and five widths')
  }finally{
    server.close()
    await browser.close()
  }
}
main().catch(e=>{console.error(e);process.exitCode=1})
