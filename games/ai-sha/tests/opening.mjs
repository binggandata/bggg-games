// Use the packaged offline game. Only the browser's RNG and clock are seeded.
// GLM is a strategist in seat 0. Kimi is the commander in seat 2 and attacks
// GLM before the player's first turn, then seats 3 and 4 must both act.
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {chromium} from 'playwright-core'
mkdirSync('checks',{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try{
 for(const [width,height] of [[1366,768],[390,844],[320,568],[844,390]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:width<900,isMobile:width<900})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(7000)
  await page.context().setOffline(true)
  await page.addInitScript(()=>{
   localStorage.setItem('ai-sha/sound','off')
   const timer=window.setTimeout
   window.setTimeout=(f,t,...args)=>timer(f,window.compress&&t>200?t/20:t,...args)
  })
  await page.goto(new URL('../dist/index.html',import.meta.url).href)
  await page.evaluate(()=>document.fonts.ready)
  const el=(name,id)=>page.locator('[data-act="'+name+'"]'+(id===undefined?'':'[data-id="'+id+'"]')).filter({visible:true}).last()
  const click=(...args)=>width<900?el(...args).tap():el(...args).click()
  const shot=label=>page.screenshot({path:'checks/first-'+width+'-'+label+'.jpg',quality:94,animations:'disabled'})
  const start=async (seed,action='start')=>{
   await page.evaluate(seed=>{
    window.compress=false
    Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
   },seed)
   await click(action)
  }
  await click('roster');await click('preview',9);await click('confirm')
  await start(6109491)
  const active=page.locator('.fighter.acting')
  const message=page.locator('.field .message')
  assert.equal(await active.getAttribute('data-id'),'2')
  assert.equal(await active.locator('.identity').textContent(),'主帅')
  assert.equal(await message.locator('b').textContent(),'主帅 Kimi 先手')
  assert.equal(await message.locator('span').textContent(),'你是策士 · 第 4 位行动')
  assert.ok(await el('end').isDisabled())
  assert.equal(await page.locator('.mine .identity').textContent(),'策士')
  if(width>900)await page.mouse.move(12,110)
  await shot('kimi')
  await click('objective')
  assert.deepEqual(await page.locator('.turn-order li strong').allTextContents(),['Kimi','DeepSeek','Phi','你','Gemini'])
  assert.equal(await page.locator('.turn-order [aria-current] strong').textContent(),'Kimi')
  assert.ok(await page.locator('.content').evaluate(e=>e.scrollWidth<=e.clientWidth+1))
  await shot('order')
  await page.evaluate(()=>{
   window.compress=true
   window.order=[]
   new MutationObserver(()=>{
    const seat=Number(document.querySelector('.acting')?.dataset.id)
    if(Number.isInteger(seat)&&seat!==window.order.at(-1))window.order.push(seat)
   }).observe(document.getElementById('app'),{childList:true})
  })
  await click('close')
  await el('block').waitFor()
  assert.ok(await el('end').isDisabled())
  assert.match(await message.innerText(),/Kimi/)
  assert.match(await el('block').innerText(),/事实核查/)
  await shot('guard')
  await click('block')
  await page.waitForFunction(()=>{
   const reaction=document.querySelector('[data-act=block]')
   if(reaction)reaction.click()
   return !!document.querySelector('.mine.acting')&&!document.querySelector('.end').disabled
  })
  assert.deepEqual(await page.evaluate(()=>window.order),[2,3,4,0])
  assert.match(await page.locator('.scorebar b').textContent(),/第 1 \/ 6 轮/)
  assert.equal(await message.locator('b').textContent(),'你的回合 · 策士')
  await shot('glm')
  await click('objective')
  assert.equal(await page.locator('.turn-order [aria-current] strong').textContent(),'你')
  assert.equal(await page.locator('.turn-order li:first-child strong').textContent(),'Kimi')
  await click('close');await click('log')
  assert.match(await page.locator('.log').innerText(),/Kimi 先出牌/)
  await click('close')
  await click('back');await click('lobby')
  await start(1)
  assert.equal(await active.getAttribute('data-id'),'0')
  assert.equal(await message.locator('b').textContent(),'你是主帅 · 先手')
  assert.ok(await el('end').isEnabled())
  if(width===1366||width===390){
   // Exercise each individual opening seat, including the ally opposite us.
   for(const [mode,seeds] of [[1,[17,400,1034,1490]],[2,[17,1490]]]){
    for(const [lead,seed] of seeds.entries()){
     await click('back');await click('lobby');await click('mode',mode)
     if(mode===1){
      await click('start');await click('preview',3)
      await start(seed,'confirm')
     }else await start(seed)
     assert.equal(+await active.getAttribute('data-id'),lead)
     assert.equal(await el('end').isEnabled(),lead===0)
     assert.match(await message.innerText(),/先手/)
     for(let seat=0;seat<seeds.length;seat++){
      const armor=page.locator('.fighter[data-id="'+seat+'"] .buffs b')
      assert.equal(await armor.count(),(seat+lead)%2)
     }
     if(lead===1)await shot(mode===1?'duo':'duel')
     await click('objective')
     const order=await page.locator('.turn-order li strong').allTextContents()
     assert.equal(order.indexOf('你'),(seeds.length-lead)%seeds.length)
     assert.match(await page.locator('.objective').innerText(),/后手/)
     await click('close')
    }
   }
  }
  assert.deepEqual(errors,[])
  await page.close()
  console.log(width+'×'+height+' Kimi → defensive response → GLM in fourth place, then restart as commander OK')
 }
}finally{await browser.close()}
