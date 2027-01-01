import {target,practiceFiles,approvalDescriptor} from '../shared/rules.js'
export {target} from '../shared/rules.js'
import {hash,requireThat,Fault} from './domain.js'
export {github} from '../shared/github.js'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

export function credential(action='read'){
  if(process.platform!=='win32'||process.env.LEETPILOT_GITHUB!=='1')return ''
  try{
    return execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-File',
      fileURLToPath(new URL('../scripts/credential.ps1',import.meta.url)),action],
      {timeout:5000,encoding:'utf8',windowsHide:true,stdio:['ignore','pipe','ignore']}).trim()
  }catch{throw new Fault('Check the local credential setup.',403)}
}
export function preview(a,repo,branch){
  target(repo,branch)
  const {category,dir,files}=practiceFiles(a)
  const key=hash(JSON.stringify([repo,branch,a.problem.id,a.code_hash,category]))
  return {repo,branch,category,key,dir,files,digest:hash(approvalDescriptor({repo,branch,files}))}
}
