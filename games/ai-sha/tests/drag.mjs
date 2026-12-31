import {seedCommander} from './deals.mjs'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
try{
 for(const [width,height] of [[1366,768],[390,844],[320,568],[768,1024],[844,390]]){
  const p=await b.newPage({viewport:{width,height},isMobile:width<1000,hasTouch:width<1000})
  p.setDefaultTimeout(3000)
  await p.goto(new URL('../dist/index.html',import.meta.url).href)
  await seedCommander(p)
  await p.locator('[data-act=start]').click()
  const src=p.locator('.handcard:not(.dim):is([data-card="0"],[data-card="5"],[data-card="9"])').first()
  const dest=p.locator('.rival').last()
  const before=await p.locator('.handcard').count()
  const slot=await dest.locator('.g-slot').first().boundingBox()
  const card=await src.boundingBox()
  await p.mouse.move(card.x+card.width/2,card.y+card.height/2)
  await p.mouse.down()
  await p.mouse.move(slot.x+slot.width/2,slot.y+slot.height/2,{steps:10})
  assert.equal(await p.locator('.aiming').count(),0,'equipment is not a legal drop target')
  await p.mouse.up()
  assert.equal(await p.locator('.handcard').count(),before)
  assert.equal(await p.locator('dialog[open]').count(),0)
  const start=await src.boundingBox(),end=await dest.boundingBox()
  await p.mouse.move(start.x+start.width/2,start.y+start.height/2)
  await p.mouse.down()
  await p.mouse.move(end.x+end.width/2,end.y+end.height/2,{steps:10})
  assert.equal(await p.locator('.aiming').count(),1)
  await p.mouse.up()
  assert.ok(await p.locator('.handcard').count()<before)
  assert.equal(await dest.locator('.hearts .lost').count(),1)
  assert.equal(await p.locator('.floating').count(),0)
  assert.equal(await p.locator('dialog[open]').count(),0)
  console.log('drag ok',width,height)
  await p.close()
 }
}finally{await b.close()}
