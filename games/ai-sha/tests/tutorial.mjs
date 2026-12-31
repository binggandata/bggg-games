// Use only the public UI of the packaged, offline game. Check the highlighted
// controls and the resulting battle state without matching the tutorial prose.
import {seedCommander} from './deals.mjs'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync,rmSync} from 'node:fs'

mkdirSync('checks',{recursive:true})
const game=new URL('../dist/index.html',import.meta.url).href
const browser=await chromium.launch({channel:'chrome'})
const errors=[]
const action=name=>'[data-act="'+name+'"]'
const card=id=>'.handcard[data-card="'+id+'"]'
const fighter=i=>'.fighter[data-id="'+i+'"]'
const target=i=>fighter(i)+' .fighter-hit'

async function exercise(width,height){
 const touch=width<950
 const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch})
 p.setDefaultTimeout(8000)
 await p.context().setOffline(true)
 p.on('pageerror',e=>errors.push(width+' '+e.stack))
 p.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(width+' external request')})
 const visible=sel=>p.locator(sel).filter({visible:true}).first()
 const press=async sel=>touch?visible(sel).tap():visible(sel).click()
 const click=name=>press(action(name))
 const shot=async name=>{
  if(name!=='failure')await p.locator('.battle .pop,.battle .fling,.battle .skill-fx').first().waitFor({state:'detached'})
  await p.waitForTimeout(200)
  await p.screenshot({path:'checks/guide-'+width+'-'+name+'.jpg',type:'jpeg',quality:94})
 }
 const hand=()=>p.locator('.handcard').evaluateAll(list=>list.map(c=>+c.dataset.card))
 const health=i=>p.locator(fighter(i)+' .hearts i:not(.lost)').count()
 const identity=i=>p.locator(fighter(i)+' .identity').textContent()
 async function guidance(selector){
  await p.locator('.battle.tutoring .coach').waitFor()
  await p.waitForFunction(sel=>[...document.querySelectorAll(sel)].some(e=>e.closest('.guided')||e.querySelector('.guided')),selector)
  const issues=await p.evaluate(sel=>{
   const problems=[]
   const coach=document.querySelector('.coach')
   if(!coach.innerText.trim())problems.push('empty coach')
   const aim=[...document.querySelectorAll(sel)].find(e=>e.closest('.guided')||e.querySelector('.guided'))
   for(const el of [coach,aim]){
    const box=el.getBoundingClientRect()
    if(!box.width||!box.height||box.left<-1||box.right>innerWidth+1||box.top<-1||box.bottom>innerHeight+1)
     problems.push(el===coach?'coach outside screen':'highlighted action outside screen')
   }
   return problems
  },selector)
  for(const issue of issues)errors.push(width+' '+selector+' '+issue)
 }
 async function step(selector,photo){
  await guidance(selector)
  if(photo)await shot(photo)
  await press(selector)
 }
 // Wrong actions may be disabled by CSS or rejected by the game. Hit their
 // actual position either way, and ensure the intended move remains available.
 async function misclick(selector,expected){
  await guidance(expected)
  const before=await hand()
  const {x,y,width:w,height:h}=await visible(selector).boundingBox()
  if(touch)await p.touchscreen.tap(x+w/2,y+h/2)
  else await p.mouse.click(x+w/2,y+h/2)
  await p.waitForTimeout(100)
  assert.deepEqual(await hand(),before)
  assert.equal(await p.locator('dialog[open]').count(),0)
  await guidance(expected)
 }
 async function fresh(){
  await guidance(action('skill'))
  assert.equal(await p.locator('.fighter').count(),5)
  assert.equal(await p.locator('.mine .fightertext strong').textContent(),'DeepSeek')
  assert.equal(await identity(0),'护军')
  assert.equal(await identity(1),'身份未知')
  assert.equal(await identity(2),'身份未知')
  assert.equal(await p.locator(fighter(1)+' strong').first().textContent(),'豆包')
  assert.equal(await p.locator(fighter(2)+' strong').first().textContent(),'Grok')
  assert.equal(await health(2),1)
  assert.deepEqual(await hand(),[10,0,1,7,6])
  assert.equal(await p.locator('.mine .g-equipped').count(),0)
 }
 async function untouchedLobby(){
  await visible(action('tutorial')).waitFor()
  assert.equal(await p.locator('.tutoring,.guided,.coach').count(),0)
 }
 async function normal(){
  await p.locator('body[data-mode=identity] .battle:not(.tutoring)').waitFor()
  assert.equal(await p.locator('.fighter').count(),5)
  assert.equal(await p.locator('.coach,.guided').count(),0)
  assert.equal(await identity(0),'主帅')
  // A normal identity game allows us to choose our own attack and target.
  const attack=visible('.handcard:not(.dim):is([data-card="0"],[data-card="5"],[data-card="9"])')
  if(touch)await attack.tap()
  else await attack.click()
  await p.locator('.rival.target').first().waitFor()
  await click('cancel')
  assert.equal(await p.locator('.target,.handcard.raised').count(),0)
 }
 try{
  await p.goto(game)
  await p.evaluate(()=>document.fonts.ready)
  await untouchedLobby()
  await shot('lobby')
  await click('tutorial')
  await visible(action('teachStart')).waitFor()
  await shot('intro')
  await click('teachStart')
  await fresh()
  await shot('skill')
  await misclick(card(10),action('skill'))
  await step(action('skill'))
  await misclick(target(1),target(2))
  assert.equal(await identity(1),'身份未知')
  await click('back')
  await visible(action('teachAgain')).waitFor()
  await shot('pause')
  await click('close')
  await step(target(2))
  await guidance(card(10))
  assert.equal(await identity(2),'破军')
  assert.equal((await hand()).length,7)
  await click('back')
  await click('teachAgain')
  await fresh()
  await click('back')
  await click('teachLobby')
  await untouchedLobby()
  await seedCommander(p)
  await click('start')
  await normal()
  await click('back')
  await click('lobby')
  await untouchedLobby()

  await click('tutorial')
  await click('teachStart')
  await fresh()
  await step(action('skill'))
  await step(target(2),'scout')
  await step(card(10),'bow')
  await step(action('apply'),'equip')
  assert.equal(await p.locator('.mine .g-equipped[data-item="10"]').count(),1)
  assert.equal((await hand()).length,6)
  await step(card(0))
  await misclick(target(1),target(2))
  assert.equal(await health(1),2)
  await step(target(2),'attack')
  await guidance(action('end'))
  assert.equal(await health(2),0)
  assert.equal((await hand()).length,5)
  const hp=await health(0)
  await step(action('end'),'end')
  await step(action('block'),'response')
  await guidance(card(7))
  assert.equal(await health(0),hp)
  assert.equal(await p.locator(card(1)).count(),0)
  assert.match(await p.locator('.scorebar b').textContent(),/第\s*2\s*\//)
  await step(card(7),'round2')
  await step(target(1))
  await guidance(card(5))
  assert.equal(await identity(1),'破军')
  await step(card(5))
  await step(target(1),'storm')
  for(const name of ['teachAgain','teachLobby','teachPlay'])await visible(action(name)).waitFor()
  await shot('complete')
  // Exercise all three completion exits across the four viewports.
  if(width===844){
   await click('teachAgain')
   await fresh()
   await click('back')
   await click('teachLobby')
   await untouchedLobby()
  }else if(width===320){
   await click('teachLobby')
   await untouchedLobby()
  }else{
   await seedCommander(p)
   await click('teachPlay')
   await normal()
  }
  rmSync('checks/guide-'+width+'-failure.jpg',{force:true})
  console.log(width+'×'+height+' tutorial passed: mistakes, restart, exit, combat, response and completion.')
 }catch(error){
  await shot('failure').catch(()=>{})
  throw new Error(width+'×'+height+' '+error.message,{cause:error})
 }finally{await p.close()}
}
try{
 const sizes=[[1366,768],[390,844],[844,390],[320,568]]
 for(let i=0;i<sizes.length;i+=2)await Promise.all(sizes.slice(i,i+2).map(size=>exercise(...size)))
 assert.deepEqual(errors,[])
}finally{await browser.close()}
// On macOS a Chrome updater can keep the child's stderr pipe open even
// after browser.close() resolves. All assertions and cleanup have finished.
process.exit()
