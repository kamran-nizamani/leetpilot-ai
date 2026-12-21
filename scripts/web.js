import {readFileSync,writeFileSync,copyFileSync,mkdirSync} from 'node:fs'
import {dirname} from 'node:path'

const dir='dist/web/'
const publicFiles=['extension/app.js','extension/catalog.js','extension/ui.js','extension/style.css','extension/mark.svg',
  'web/ai.js','shared/github.js','web/store.js','web/hosted.js','shared/rules.js']
for(const file of publicFiles){
  mkdirSync(dirname(dir+file),{recursive:true})
  copyFileSync(file,dir+file)
}
const index=readFileSync('extension/index.html','utf8')
  .replace('<html lang="en">','<html lang="en" data-hosted>')
  .replace('href="mark.svg"','href="/extension/mark.svg"')
  .replace('href="style.css"','href="/extension/style.css"')
  .replace('src="mark.svg"','src="/extension/mark.svg"')
  .replace('src="app.js"','src="/extension/app.js"')
writeFileSync(dir+'index.html',index)
await import('../web/runtime/build.js')
console.log('Web edition built in '+dir)
