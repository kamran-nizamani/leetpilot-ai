import {mkdirSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
import {localServer} from './server.js'
import {storage} from './db.js'
import {service} from './service.js'
import {sandbox} from './runner.js'
import {ollama} from './ollama.js'

const demo=process.argv.includes('--preview')
const pairing=randomBytes(16).toString('hex')
if(!demo)mkdirSync('.data',{recursive:true,mode:0o700})
const store=storage(demo?':memory:':'.data/practice.sqlite')
const ai=ollama(process.env.LEETPILOT_MODEL||'qwen2.5-coder:1.5b')
const api=service(store,ai,sandbox(demo?'':process.env.LEETPILOT_IMAGE),!demo&&process.env.LEETPILOT_GITHUB==='1'&&process.platform==='win32')
const server=localServer(api,{demo,pairing})
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'Port 48627 is busy. Close the other instance first.':'Local server failed.');process.exit(1)})
server.listen(48627,'127.0.0.1',()=>{
  console.log('LeetPilot AI  http://127.0.0.1:48627/')
  if(!demo)console.log('One-time pairing code (keep private):',pairing)
  else console.log('Temporary preview. Closing the server clears its records.')
})
