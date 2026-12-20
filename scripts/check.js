import {readdirSync,readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
for(const folder of ['backend','scripts','extension','tests','shared','web']){
  for(const file of readdirSync(folder)){
    if(/\.c?js$/.test(file))execFileSync(process.execPath,['--check',folder+'/'+file])
  }
}
const m=JSON.parse(readFileSync('extension/manifest.json','utf8'))
assert.equal(m.manifest_version,3)
assert.deepEqual(m.permissions,['sidePanel','storage'])
assert.deepEqual(m.host_permissions,['http://127.0.0.1/*'])
assert.equal(m.content_scripts,undefined)
console.log('Syntax and manifest checks passed')
