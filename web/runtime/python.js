import {Monty} from '@pydantic/monty/wasm'
import workerUrl from '@pydantic/monty/wasm/worker?worker&url'

export async function check(code,name,tests,signal){
  const pool=await Monty.create({workerUrl,minProcesses:0,maxProcesses:1,maxCheckoutsPerWorker:1,requestTimeout:3})
  const stop=()=>pool.close()
  signal.addEventListener('abort',stop,{once:true})
  const cases=[]
  let passed=0
  try{
    for(const test of tests){
      signal.throwIfAborted()
      const session=await pool.checkout({limits:{maxMemory:16000000,maxFeedDurationSecs:1,maxRecursionDepth:100},printCallback:()=>{}})
      const start=performance.now()
      try{
        const value=await session.feedRun(code+'\n'+name+'(*_lp_args)',{inputs:{_lp_args:test.args}})
        // JSON.stringify converts NaN, Infinity and undefined array entries to null.
        // None is a valid expected result, so reject lossy conversions first.
        const json=JSON.stringify(value,(_key,item)=>{
          if(item===null||typeof item==='boolean'||typeof item==='string'||
            (typeof item==='number'&&Number.isFinite(item))||Array.isArray(item))return item
          throw Error('Unsupported or oversized result')
        })
        if(!json||json.length>8000)throw Error('Unsupported or oversized result')
        const ok=json===JSON.stringify(test.expected)
        if(ok)passed++
        cases.push({...test,actual:JSON.parse(json),status:ok?'passed':'failed',ms:Math.round(performance.now()-start)})
      }catch(e){
        signal.throwIfAborted()
        return {verdict:'error',reason:String(e.message).slice(0,300),cases,passed,total:tests.length}
      }finally{await session.close()}
    }
    return {cases,passed,total:tests.length,verdict:passed===tests.length?'passed':'failed'}
  }finally{signal.removeEventListener('abort',stop);await pool.close()}
}
