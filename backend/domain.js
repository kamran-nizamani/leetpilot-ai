import {createHash} from 'node:crypto'
import {normalize} from '../shared/rules.js'
export {Fault,requireThat,text,permitted,codeText} from '../shared/rules.js'
export const hash=value=>createHash('sha256').update(value).digest('hex')

export function validate(p){
  const data=normalize(p)
  return data.id?data:{...data,id:'custom-'+hash(JSON.stringify(data)).slice(0,16)}
}
