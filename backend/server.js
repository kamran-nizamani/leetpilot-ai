import {createServer} from 'node:http'
import {randomBytes} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {Fault,requireThat} from './domain.js'
import {jsonBody} from './ollama.js'

const assets=new Map(['index.html','style.css','catalog.js','app.js','ui.js','mark.svg'].map(name=>[
  '/'+name,readFileSync(new URL('../extension/'+name,import.meta.url))
]))
const types={html:'text/html',css:'text/css',js:'text/javascript',svg:'image/svg+xml'}
const generate=()=>randomBytes(24).toString('base64url')
export function localServer(service,{demo=false,pairing=generate()}={}){
  let code=pairing,windowStart=Date.now(),count=0
  const sessions=new Map()
  if(demo)code=null
  async function serve(req,res){
    const port=server.address().port
    const host='127.0.0.1:'+port
    requireThat(req.headers.host===host,'Invalid host.',403)
    const url=req.url==='/'?'/index.html':req.url
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'none'")
    if(req.method==='GET'&&assets.has(url)){
      res.writeHead(200,{'Content-Type':types[url.split('.').pop()]+'; charset=utf-8'})
      return res.end(assets.get(url))
    }
    if(req.method==='GET'&&url==='/health')return send(res,{ok:true,version:'0.1.0',demo})
    const origin=req.headers.origin
    const web=origin==='http://'+host
    const extension=/^chrome-extension:\/\/[a-p]{32}$/.test(origin)
    requireThat((web||extension)&&/^\/v1\/[a-z]+$/.test(url),'Use LeetPilot on loopback.',403)
    res.setHeader('Access-Control-Allow-Origin',origin)
    res.setHeader('Vary','Origin')
    if(req.method==='OPTIONS'){
      res.writeHead(204,{'Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'POST'})
      return res.end()
    }
    requireThat(req.method==='POST'&&req.headers['content-type']==='application/json','Expected JSON.',415)
    if(Date.now()-windowStart>60000){windowStart=Date.now();count=0}
    requireThat(++count<=180,'Too many requests. Try in one minute.',429)
    const action=url.slice(4)
    const token=req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1]
    if(action!=='pair')requireThat(sessions.get(token)===origin,'Pair again using the code from your local terminal.',401)
    const body=await jsonBody(req,96000)
    requireThat(body&&typeof body==='object'&&!Array.isArray(body),'Expected an object.')
    if(action==='pair'){
      requireThat(demo&&web||code&&body.code===code,'Enter the current pairing code.',401)
      if(!demo||!web)code=null
      if(sessions.size>=32)sessions.delete(sessions.keys().next().value)
      const key=generate()
      sessions.set(key,origin)
      return send(res,{key,demo})
    }
    if(action==='unpair'){sessions.delete(token);return send(res,{})}
    if(action==='newcode'){code=generate();return send(res,{code})}
    const stop=new AbortController()
    res.on('close',()=>{if(!res.writableEnded)stop.abort()})
    const result=await service.handle(action,body,stop.signal)
    send(res,result)
  }
  const server=createServer({requestTimeout:15000,headersTimeout:8000},(req,res)=>{
    serve(req,res).catch(e=>{
      if(!res.destroyed&&!res.headersSent)send(res,{error:e instanceof Fault?e.message:'Request failed. Check the local service.'},e instanceof Fault?e.status:500)
    })
  })
  server.maxConnections=32
  const timer=setInterval(()=>service.tick().catch(()=>console.error('Queue tick failed. Check local storage.')),4000)
  server.on('close',()=>clearInterval(timer))
  return server
}
function send(res,value,status=200){
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'})
  res.end(JSON.stringify(value))
}
