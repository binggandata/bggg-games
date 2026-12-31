import {seedCommander} from './deals.mjs'
import {chromium} from 'playwright-core'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
const bad=[]
const file=new URL('../dist/index.html',import.meta.url).href
mkdirSync('checks',{recursive:true})
async function run(width,height){
 const touch=width<900
 const p=await b.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch})
 p.setDefaultTimeout(4800)
 p.on('pageerror',err=>bad.push(String(err)))
 p.on('request',r=>{if(/^https?:/.test(r.url()))bad.push('network request '+r.url())})
 await p.context().setOffline(true)
 await p.addInitScript(()=>{
  const timeout=window.setTimeout
  window.setTimeout=(f,t,...args)=>timeout(f,t>200?t/18:t,...args)
 })
 const el=(a,i)=>p.locator('[data-act="'+a+'"]'+(i!=null?'[data-id="'+i+'"]':'')).filter({visible:true}).last()
 const click=(a,i)=>el(a,i).click()
 const shot=async n=>{await p.waitForTimeout(260);await p.screenshot({path:'checks/'+width+'-'+n+'.jpg',quality:95})}
 await p.goto(file)
 await p.evaluate(()=>document.fonts.ready)
 await p.waitForTimeout(410)
 await shot('lobby')
 await p.locator('.selected .read').click()
 assert.equal(await p.locator('.profile strong').textContent(),'DeepSeek')
 await shot('story')
 await click('tab',0)
 assert.equal(await p.locator('.entry').count(),28)
 await shot('book')
 await click('tab',1)
 assert.equal(await p.locator('.entry').count(),33)
 const all=new Set()
 for(let id=1;id<=5;id++){
  await click('cardFilter',id)
  const ids=await p.locator('.entry').evaluateAll(list=>list.map(el=>el.dataset.id))
  assert.ok(ids.length>0)
  if(id===5){assert.equal(ids.length,8);await shot('hardware')}
  for(const n of ids){assert.ok(!all.has(n));all.add(n)}
 }
 assert.equal(all.size,33)
 await click('cardFilter',0)
 await click('detail',28)
 await click('tab',1)
 await click('tab',2)
 await click('quiz')
 for(let j=0;j<3;j++){
  await click('answer',j)
  assert.equal(await p.locator('.answer.right').count(),1)
  if(!j)await shot('quiz')
  await click('question')
 }
 await click('close')
 await click('rules');await shot('rules');await click('close')
 await click('next')
 assert.match(await p.locator('.hero.selected').innerText(),/Gemini/)
 await click('prev')
 await click('sound');await click('sound')
 await seedCommander(p)
 await click('start')
 await shot('battle')
 await click('skill')
 assert.equal(await p.locator('.target').count(),4)
 await click('fighter',1)
 assert.equal(await p.locator('.handcard').count(),7)
 await p.locator('.handcard:not(.dim):is([data-card="0"],[data-card="5"],[data-card="9"])').first().click()
 await shot('target')
 await click('log')
 await shot('report')
 await click('close')
 // Drive an entire public match with player inputs, varying discard and defense phases.
 await p.evaluate(()=>new Promise((ok,fail)=>{
  let count=0
  function go(){
   const b=s=>document.querySelector(s)
   if(++count>1200)return fail(new Error('match stalled '+b('.field').innerText))
   if(b('dialog[open] .standing'))return ok()
   if(b('[data-act=block]'))b('[data-act=block]').click()
   else if(b('[data-act=drop]')){
    const d=b('[data-act=drop]')
    if(d.disabled)b('.handcard:not(.raised)').click()
    else d.click()
   }else if(b('.target'))b('.target').click()
   else if(b('.end:not(:disabled)')){
    const attack=[...document.querySelectorAll('.handcard:not(.dim)')].find(h=>['0','5'].includes(h.dataset.card))
    if(attack)attack.click()
    else b('.end').click()
   }
   setTimeout(go,20)
  }
  go()
 }))
 await shot('result')
 await click('recap');await click('answer',0);await click('close')
 await click('restart')
 await click('back');await click('lobby')
 assert.ok(await el('start').isVisible())
 if(width>1000){
  for(const id of [0,1,3,4,5,6,7]){
   await click('book');await click('detail',id);await click('use',id)
   await seedCommander(p)
   await click('start')
   if(id===7){
    await p.locator('.handcard:not(.dim):is([data-card="0"],[data-card="5"],[data-card="9"])').first().click()
    await p.locator('.target').first().click()
    while(await el('block').count())await click('block')
   }
   await click('skill')
   if(id===6)await click('fighter',1)
   else await click('apply')
   if([0,1,5,7].includes(id)){
    if(id===5)await shot('experts')
    await click('option',0)
   }
   assert.ok(await p.locator('.power.locked').isVisible())
   await click('back');await click('lobby')
  }
 }
 console.log('OK',width,height)
 await p.close()
}
try{
 await Promise.all([run(1366,768),run(390,844),run(844,390)])
 assert.deepEqual(bad,[])
}finally{console.log('errors:',bad);await b.close()}
