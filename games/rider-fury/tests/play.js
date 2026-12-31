import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
await mkdir('tests/shots',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
try{
const phone=process.argv.includes('--touch')
const fast=process.argv.includes('--fast')&&!phone
const p=await browser.newPage({viewport:phone?{width:844,height:390}:{width:1280,height:720},hasTouch:phone,isMobile:phone})
p.on('pageerror',err=>errors.push(err))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
p.on('request',req=>{if(req.url().startsWith('http'))errors.push('External request '+req.url())})
p.setDefaultTimeout(5000)
const wait=ms=>p.waitForTimeout(ms)
const snap=async name=>{await p.screenshot({path:'tests/shots/'+name+'.jpg',quality:92})}
const click=action=>p.click('[data-do='+action+']')
const choice=i=>p.click('[data-choice="'+i+'"]')
if(fast)await p.addInitScript(()=>{
  // Advance the fixed-step simulation faster while retaining real WebGL rendering.
  const raf=window.requestAnimationFrame.bind(window)
  let now=performance.now()
  window.requestAnimationFrame=fn=>raf(()=>fn(now+=80))
})
await p.goto(new URL('../狂飙骑士.html',import.meta.url).href)
await click('sound')
await click('help');await click('close')
await click('armory');await choice(3);await click('equip')
await click('garage');await choice(1);await wait(360);await click('equip')
await p.reload()
assert.match(await p.locator('#vehicle').innerText(),/S7/)
await click('tracks');await choice(phone?1:0);await click('start')
await wait(1100);await click('pause')
await wait(180);await click('resume')
await p.click('#weapon');await choice(0);await click('equip')
assert.match(await p.locator('#weapon').innerText(),/烈焰锁链/)
if(phone){
  const cdp=await p.context().newCDPSession(p)
  const touch=async key=>{
    const b=await p.locator('[data-key='+key+']').boundingBox()
    return {x:b.x+b.width/2,y:b.y+b.height/2}
  }
  const kick=await touch('kick'),fire=await touch('fire'),nitro=await touch('nitro'),left=await touch('left')
  const press=touchPoints=>cdp.send('Input.dispatchTouchEvent',{type:touchPoints.length?'touchStart':'touchEnd',touchPoints})
  await wait(1860)
  await press([kick,left]);await wait(210);await snap('touched')
  assert.ok(await p.locator('#kickGauge').evaluate(el=>parseFloat(el.style.width)<100))
  await press([]);await press([fire,nitro]);await wait(2350);await snap('lake-touch');await press([])
  assert.ok(+await p.locator('#speed').innerText()>80)
  assert.ok(+await p.locator('#boostText').innerText()<90)
  await click('pause');await click('retry');await wait(350)
  await click('pause');await click('leave')
}else{
  await p.keyboard.down('w');await p.keyboard.down('j')
  await wait(fast?780:4200);await snap('combat')
  await p.keyboard.down('k');await wait(fast?440:2450)
  await p.keyboard.up('k')
  for(let id=1;id<=8;id++){
    await p.keyboard.press('Digit'+id);await wait(fast?325:1950)
    await snap('action'+id)
  }
  await p.keyboard.down('k')
  await p.locator('.result').waitFor({timeout:95000})
  await snap('result')
  console.log(await p.locator('.result').innerText())
  await click('leave');await p.reload();await click('records')
  assert.match(await p.locator('.bottom').innerText(),/已完成 1 场/)
  await snap('records')
  for(const key of ['k','j','w'])await p.keyboard.up(key)
}
await p.context().close()
assert.deepEqual(errors,[])
console.log('PASS',phone?'touch':'complete race')
}finally{await browser.close()}
// Only terminate after every assertion and the browser shutdown have succeeded.
process.exit(0)
