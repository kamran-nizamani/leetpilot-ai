import {$,el,button,icon} from '../extension/ui.js'
export {browserAction} from './store.js'

export function configure({review,reset,settings}){
  const mark=$('status')
  mark.lastElementChild.textContent='Browser mode'
  mark.classList.add('online')
  $('foot').textContent='Web edition · Drafts stay in this browser'
  $('storage').textContent='Saved drafts stay in this browser profile. Export them from History before clearing site data or switching devices.'
  $('newcode').parentElement.hidden=true
  $('language').parentElement.hidden=true
  $('model').textContent='Use the desktop workspace for local Ollama generation and code explanations.'
  $('runtime').textContent='This site displays expected outputs. Running Python requires the separate isolated Linux runner.'
  $('gitState').textContent='Preview and download files here. Only a configured desktop installation can upload them.'
  const link=el('a','Desktop setup and source ↗')
  link.href='https://github.com/kamran-nizamani/leetpilot-ai/tree/feat/initial-mvp#start'
  link.target='_blank'
  link.rel='noopener noreferrer'
  $('check').replaceWith(link)
  $('connectRow').hidden=true
  $('sync').querySelector('h1').textContent='GitHub file preview'
  $('jobs').previousElementSibling.hidden=true
  $('jobs').hidden=true
  $('refresh').hidden=true
  $('setup').textContent='Desktop setup'
  const action=(label,fn,key,cls='')=>{
    const b=button(label,fn,cls)
    icon(b,key)
    return b
  }
  const controls=$('explain').parentElement
  controls.replaceChildren(action('Reset',reset,'history'),action('Local AI',settings,'spark'))
  $('verify').hidden=true
  $('verify').after(action('Review code',review,'diff','primary'))
}
