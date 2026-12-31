import {seedCommander} from './deals.mjs'
import {chromium} from 'playwright-core'
import {world,cards} from '../src/catalog.js'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
mkdirSync('checks',{recursive:true})
const file=new URL('../dist/index.html',import.meta.url).href
const b=await chromium.launch({channel:'chrome'})
const errors=[]
try{
 const p=await b.newPage({viewport:{width:1366,height:768}})
 p.setDefaultTimeout(4500)
 p.on('pageerror',e=>errors.push(e.message))
 await p.context().setOffline(true)
 await p.addInitScript(()=>{
  localStorage.setItem('ai-sha/mastery2',JSON.stringify([5,19,20,52]))
  window.loops=[]
  const start=AudioBufferSourceNode.prototype.start
  const connect=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(dest,...args){
   if(this instanceof AudioBufferSourceNode)this.bus=dest
   return connect.call(this,dest,...args)
  }
  AudioBufferSourceNode.prototype.start=function(...args){
   if(this.loop)loops.push(this)
   return start.apply(this,args)
  }
 })
 await p.goto(file)
 await p.evaluate(()=>document.fonts.ready)
 const btn=(key,id)=>p.locator('[data-act="'+key+'"]'+(id==null?'':'[data-id="'+id+'"]')).filter({visible:true}).last()
 const click=(...args)=>btn(...args).click()
 const shot=async name=>p.screenshot({path:'checks/media-'+name+'.jpg',type:'jpeg',quality:94})
 await click('book')
 await p.waitForFunction(()=>loops[0]?.buffer.duration>79)
 await click('tab',2)
 assert.deepEqual(await p.locator('.earned span').allTextContents(),['通义千问','DALL·E','幻觉','InfiniBand'])
 await click('close')
 await click('lan')
 assert.match(await p.locator('dialog').innerText(),/启动联机/)
 await click('close')
 await click('music')
 assert.equal(await btn('music').getAttribute('aria-pressed'),'false')
 await p.reload()
 assert.equal(await btn('music').getAttribute('aria-pressed'),'false')
 await click('music')
 await p.waitForFunction(()=>loops.length===1&&loops[0].bus.gain.value>.23)
 await click('next')
 await p.waitForFunction(()=>loops[0].bus.gain.value<.15)
 await click('start')
 await p.waitForFunction(()=>loops.at(-1).buffer.duration>93)
 await click('back');await click('lobby')
 await p.waitForFunction(()=>loops.length===3&&loops.at(-1).buffer.duration<81)
 await click('sound')
 assert.equal(await p.evaluate(()=>loops.at(-1).context.state),'closed')
 await click('sound')
 await p.waitForFunction(()=>loops.length===4)
 for(let i=20;i<28;i++){
  await click('roster')
  await click('filter',i<24?3:4)
  await click('preview',i);await click('confirm')
  await p.waitForTimeout(420)
  await p.evaluate(()=>document.querySelector('#caption').classList.remove('on'))
  await shot('hero-'+i)
  const art=await p.locator('.hero.selected .portrait').evaluate(el=>getComputedStyle(el).backgroundImage.includes('data:image/webp'))
  assert.ok(art)
  assert.equal(await p.locator('.hero.selected strong').innerText(),world.heroes[i].name)
  await seedCommander(p)
  await click('start')
  if(i===23)assert.ok(await p.locator('.handcard .modeTag').evaluateAll(a=>a.filter(e=>e.innerText==='图').length>=2))
  if(i===26){
   const attack=p.locator('.handcard:is([data-card="0"],[data-card="9"],[data-card="5"])').first()
   await attack.click()
   await p.locator('.rival.target .fighter-hit').first().click()
   if(await btn('pass').count())await click('pass')
  }
  await click('skill')
  if([20,23,25,26].includes(i))await click('apply')
  else await p.locator('.rival.target .fighter-hit').first().click()
  if(i===20)await click('option',0)
  assert.ok(await p.locator('.skill-fx').count(),world.heroes[i].name)
  await p.waitForTimeout(370)
  await shot('effect-'+i)
  await click('back');await click('lobby')
 }
 assert.deepEqual(errors,[])
 console.log('Private music setting, speech ducking, two score loops, mastery migration, eight illustrated heroes and their skill effects passed.')
}finally{await b.close()}
