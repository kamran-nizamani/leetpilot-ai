import {execFile} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {isDeepStrictEqual} from 'node:util'
import {plan} from '../extension/catalog.js'
import {Fault} from './domain.js'
import {caseStringsWellFormed,caseUnicodeError} from '../shared/rules.js'
const harness=readFileSync(new URL('../runner/judge.py',import.meta.url),'utf8')

export function invocation(image,name){
  return ['run','--name',name,'--rm','--pull=never','--runtime=runsc','--network=none',
    '--read-only','--user=65534:65534','--cap-drop=ALL','--security-opt=no-new-privileges',
    '--memory=128m','--memory-swap=128m','--cpus=0.5','--pids-limit=16','--ulimit=nofile=32:32',
    '--ulimit=fsize=1048576:1048576','--tmpfs=/scratch:rw,noexec,nosuid,nodev,size=4m,mode=1777',
    '--workdir=/scratch','--log-driver=none','--ipc=none','-i','--entrypoint=python3',image,'-I','-B','-c',harness]
}
function docker(args,data='',signal,timeout=5000){
  return new Promise((resolve,reject)=>{
    const child=execFile('docker',['--host=unix:///var/run/docker.sock',...args],{
      signal,timeout,maxBuffer:16384,killSignal:'SIGKILL',windowsHide:true,
      env:{PATH:process.env.PATH,HOME:'/nonexistent',DOCKER_CONFIG:'/nonexistent'}
    },(err,output)=>err?reject(err):resolve(output))
    child.stdin.on('error',err=>{if(err.code!=='EPIPE')reject(err)})
    child.stdin.end(data)
  })
}
export function sandbox(image='',command=docker,os=process.platform){
  let disabled=false
  async function ready(){
    if(disabled||os!=='linux'||!/^python@sha256:[a-f0-9]{64}$/.test(image))return false
    try{
      const info=JSON.parse(await command(['info','--format','{{json .Runtimes}}']))
      const runtime=JSON.parse(await command(['image','inspect',image,'--format','{{json .Config}}']))
      return !!info.runsc&&!runtime.Volumes
    }catch{return false}
  }
  async function one(attempt,c,signal){
    const name='lp-'+randomUUID(),start=performance.now()
    const payload={code:attempt.code,function:attempt.problem.signature.split('(')[0],args:c.args}
    let actual=null,status
    try{
      actual=JSON.parse(await command(invocation(image,name),JSON.stringify(payload),signal))
      status=isDeepStrictEqual(actual,c.expected)?'passed':'wrong answer'
    }catch(e){
      status=signal.aborted?'cancelled':e.code==='ERR_CHILD_PROCESS_STDIO_MAXBUFFER'?'output limit':e.killed?'timeout':e.code===137?'memory or killed':'runtime error'
      if([125,126,127,'ENOENT'].includes(e.code)){disabled=true;status='runner unavailable'}
    }finally{
      try{await command(['rm','-f',name])}
      catch{
        try{
          const remaining=await command(['ps','-aq','--filter','name=^/'+name+'$'])
          if(remaining.trim())throw new Error()
        }catch{disabled=true;throw new Fault('Cleanup could not be verified. Runner disabled.',503)}
      }
    }
    return {...c,actual,status,ms:Math.round(performance.now()-start)}
  }
  async function verify(attempt,signal){
    if(!await ready())return {verdict:'not_run',reason:'Isolated Python runner is unavailable.',cases:[]}
    const cases=[],suite=plan(attempt.problem)
    if(suite.some(test=>!caseStringsWellFormed(test.args)||!caseStringsWellFormed(test.expected)))
      return {verdict:'not_run',reason:caseUnicodeError,cases:[]}
    for(const c of suite){
      if(signal.aborted||disabled)break
      const result=await one(attempt,c,signal)
      cases.push(result)
      if(!['passed','wrong answer'].includes(result.status))break
    }
    const passed=cases.filter(c=>c.status==='passed').length
    const verdict=signal.aborted||disabled?'uncertain':passed===suite.length?'passed':'failed'
    return {verdict,cases,passed,total:suite.length,image,at:new Date().toISOString()}
  }
  return {ready,verify}
}
