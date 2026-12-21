import {mkdirSync,copyFileSync,readFileSync} from 'node:fs'
const root='dist/leetpilot-ai'
const files=['index.html','app.js','ui.js','catalog.js','style.css','mark.svg','manifest.json','background.js']
const manifest=JSON.parse(readFileSync('extension/manifest.json','utf8'))
if(manifest.version!==JSON.parse(readFileSync('package.json','utf8')).version)throw Error('Extension version mismatch')
mkdirSync(root,{recursive:true})
for(const f of files)copyFileSync('extension/'+f,root+'/'+f)
console.log('Unpacked extension at '+root)
