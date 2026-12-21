import {notify} from '../extension/ui.js'
export async function infer(prompt,signal){
  if(globalThis.LanguageModel && await LanguageModel.availability()==='available'){
    const model=await LanguageModel.create({signal})
    try{return await model.prompt(prompt,{signal})}finally{model.destroy()}
  }
  if(!navigator.gpu||!await navigator.gpu.requestAdapter())throw Error('Enable hardware acceleration in a WebGPU browser or use desktop Ollama.')
  signal.throwIfAborted()
  const worker=new Worker('/runtime/qwen.js',{type:'module'})
  try{
    return await new Promise((resolve,reject)=>{
      signal.addEventListener('abort',()=>reject(signal.reason),{once:true})
      worker.onerror=()=>reject(Error('Model could not load. Check GPU support and network access.'))
      worker.onmessage=({data})=>{
        if(data.progress)notify(data.progress,true)
        else if(data.error)reject(Error(data.error))
        else resolve(data.answer)
      }
      worker.postMessage(prompt)
    })
  }finally{worker.terminate()}
}
