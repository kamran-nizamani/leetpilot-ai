import {build} from 'vite'
import {resolve} from 'node:path'
await build({
  base:'./',worker:{format:'es'},
  build:{outDir:'dist/web/runtime',assetsInlineLimit:0,
    rollupOptions:{input:{python:resolve('web/runtime/python.js'),qwen:resolve('web/runtime/qwen.js')},
      preserveEntrySignatures:'strict',output:{entryFileNames:'[name].js'}}}
})
