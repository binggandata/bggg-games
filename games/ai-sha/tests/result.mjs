import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import {readFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'

// Test only. Inject deterministic end positions into the in-memory client.
// Neither the HTML on disk nor the production game exports these helpers.
const client=readFileSync('src/main.js','utf8')
const scenarios=`
globalThis.finishCase=(name)=>{
 let n=2123
 Math.random=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)
 popup.close();overlay='';series=null;sound=false
 mode=({trial:'trial',failed:'trial',duo:'duo',duel:'duel',equal:'duel',draw:'duel'})[name]||'identity'
 document.body.dataset.mode=mode
 document.body.className='playing';root.className='battle'
 if(mode==='trial'){
  trialIndex=7;cleared.clear();game=newTrial(trialIndex)
  if(name==='trial'){ for(let i=0;i<8;i++)cleared.add(i) }
  game.finish(name==='trial'?0:1,'演武')
 }else{
  const want=name==='loss'?false:true
  for(let t=0;t<1000;t++){
   game=new Battle(mode==='duo'?3:name==='loss'?18:2,mode,mode==='duo'?2:null)
   if(name==='equal'||name==='draw'){
    game.round=game.maxRounds
    if(name==='equal')for(const p of game.players)p.score=3
    game.finish(-1,'体力与战功均相同');break
   }
   for(let k=0;!game.over&&k<550;k++)if(!autoMove(game))throw new Error('bot stopped')
   if((game.over.camp===game.me.camp)===want&&(name!=='fallen'||!game.me.hp))break
  }
  if(mode==='duel')series={used:[],bouts:[['MiniMax','Copilot',0],['DALL·E','Perplexity',1]],points:[1,1],next:null}
 }
 game.fallen=new Set();draw();result()
 return {win:game.me.camp===game.over.camp,n:game.players.length}
}`
const app=(await build({stdin:{contents:client+scenarios,resolveDir:process.cwd()+'/src'},bundle:true,write:false,format:'iife'})).outputFiles[0].text
const b=await chromium.launch({channel:'chrome'})
const errors=[]
const pages=process.argv.length>2?process.argv.slice(2):['780x780','1366x768','320x568','390x844','844x390']
mkdirSync('checks',{recursive:true})
try{
 const p=await b.newPage()
 p.on('pageerror',e=>errors.push(e.stack))
 p.setDefaultTimeout(2800)
 const html=readFileSync('dist/index.html','utf8').replace(/<script>[\s\S]+?<\/script>/,'')
 await p.route('file://**/index.html',r=>r.fulfill({contentType:'text/html',body:html}))
 await p.goto(new URL('../dist/index.html',import.meta.url).href)
 await p.addStyleTag({path:'src/result.css'})
 await p.addStyleTag({content:'*{animation:none!important;transition:none!important}'})
 await p.addScriptTag({content:'const VOICES={},LINES={},SOUND="";'+app})
 await p.evaluate(()=>document.fonts.ready)
 for(const view of pages){
  const [width,height]=view.split('x').map(Number)
  await p.setViewportSize({width,height})
  for(const name of ['duo','identity','loss','fallen','duel','trial','failed','draw','equal']){
   const {n}=await p.evaluate(name=>finishCase(name),name)
   const dialog=p.locator('#popup')
   await dialog.locator('.rd-bar').waitFor()
   await p.evaluate(()=>document.fonts.ready)
   if(name==='draw')assert.match(await dialog.locator('.mvp').innerText(),/无战功/)
   if(name==='equal')assert.match(await dialog.locator('.mvp').innerText(),/并列/)
   if(name==='fallen')assert.match(await dialog.locator('.rd-tags').innerText(),/出局/)
   if(!['trial','failed'].includes(name))assert.equal(await dialog.locator('.rd-row:not(.rd-cols)').count(),n)
   const clips=await dialog.evaluate(d=>{
    const result=[]
    const bad=[...d.querySelectorAll('.rd-bar button,.rd-body,.rd-art,.rd-totals,.rd-head,.rd-personal,.rd-name,.rd-progress,.rd-player,.rd-cause,h1')]
    for(const el of bad){
     const {top,left,bottom,right}=el.getBoundingClientRect()
     if(left<0||right>innerWidth||top<0||bottom>innerHeight||el.scrollWidth>el.clientWidth+2)
      result.push([el.className,el.scrollWidth,el.clientWidth])
    }
    if(d.querySelector('.rd-body').scrollHeight>d.querySelector('.rd-body').clientHeight+1)result.push(['scroll',d.querySelector('.rd-body').scrollHeight-d.querySelector('.rd-body').clientHeight])
    return result
   })
   if(clips.length)console.log(view,name,JSON.stringify(clips))
   if(clips.some(c=>c[0]!=='scroll'))errors.push([view,name,clips])
   if(!['fallen','failed','equal'].includes(name))await p.screenshot({path:'checks/'+view+'-report-'+name+'.jpg',quality:94})
   if(name==='duo'){
    for(const a of ['log','recap']){
     await dialog.locator('[data-act="'+a+'"]').click()
     assert.equal(await dialog.locator('.rd-bar').count(),0)
     await dialog.locator('[data-act=close]').click()
     assert.equal(await dialog.locator('.rd-bar').count(),1)
    }
   }
  }
 }
 assert.deepEqual(errors,[])
 console.log(pages.length,'viewports × 9 results passed')
}finally{await b.close()}
