import {seedCommander} from './deals.mjs'
import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import {readFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {cards} from '../src/catalog.js'
mkdirSync('checks',{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try {
 const p=await browser.newPage()
 await p.context().setOffline(true)
 const errors=[]
 p.on('pageerror',err=>errors.push(err.message))
 const html=readFileSync('dist/index.html','utf8').replace(/<script>[\s\S]+?<\/script>/,'')
 await p.route('file://**/index.html',r=>r.fulfill({contentType:'text/html',body:html}))
 await p.goto(new URL('../dist/index.html',import.meta.url).href)
 const client=readFileSync('src/main.js','utf8')+`
 sound=false;start()
 window.dealForLayout=(start,count,fitted)=>{
  Object.assign(game.me,{compute:fitted?26:null,storage:fitted?29:null,link:fitted?31:null,bow:fitted,sandbox:fitted,activation:fitted})
  game.me.hand=Array.from({length:count},(_,i)=>(start+i)%cards.length)
  draw()
 }`
 const code=(await build({stdin:{contents:client,resolveDir:process.cwd()+'/src'},bundle:true,write:false,format:'iife'})).outputFiles[0].text
 await seedCommander(p)
 await p.addScriptTag({content:'const VOICES={},LINES={},SOUND="";'+code})
 await p.addStyleTag({content:'*{animation:none!important;transition:none!important}'})
 await p.evaluate(()=>document.fonts.ready)
 for(const [width,height] of [[1366,768],[390,844],[320,568],[844,390],[780,780],[768,1024]]){
  await p.setViewportSize({width,height})
  for(const fitted of [false,true])for(const count of [5,7,10]){
   for(let start=0;start<cards.length;start+=count){
    const bad=await p.evaluate(([start,count,fitted])=>{
     window.dealForLayout(start,count,fitted)
     const issues=[]
     for(const el of document.querySelectorAll('.handcard')){
      const h=el.querySelector('strong'),s=el.querySelector('small'),box=el.getBoundingClientRect()
      const title=h.getBoundingClientRect(),txt=s.getBoundingClientRect()
      if(title.left<box.left||title.right>box.right||title.bottom>box.bottom+1)issues.push(h.textContent)
      if(txt.bottom>box.bottom+1||s.scrollHeight>s.clientHeight+1)issues.push(h.textContent+'…')
     }
     return issues
    },[start,count,fitted])
    if(bad.length)errors.push([width,count,start,fitted,bad])
    if(count===5&&start===25)await p.screenshot({path:'checks/'+width+(fitted?'-worn':'')+'-processors.jpg',quality:92})
   }
  }
 }
 assert.deepEqual(errors,[])
 console.log('All 33 card labels and summaries fit in 5-, 7- and 10-card hands with empty and full equipment at 6 viewport sizes.')
}finally{await browser.close()}
