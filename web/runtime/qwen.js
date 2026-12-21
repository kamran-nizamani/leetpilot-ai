import {CreateMLCEngine} from '@mlc-ai/web-llm'
self.onmessage=async({data})=>{
  try{
    const engine=await CreateMLCEngine('Qwen2.5-Coder-1.5B-Instruct-q4f32_1-MLC',{
      initProgressCallback:({text})=>postMessage({progress:text})
    })
    const result=await engine.chat.completions.create({messages:[{role:'user',content:data}],temperature:0.15,max_tokens:1024})
    postMessage({answer:result.choices[0].message.content})
  }catch(e){postMessage({error:String(e.message).slice(0,180)})}
}
