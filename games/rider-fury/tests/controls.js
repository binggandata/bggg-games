import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'

const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
    let cb,now=0
    performance.now=()=>now
    window.requestAnimationFrame=f=>{cb=f;return 1}
    // Observe the actual on-screen prompt without exposing game internals.
    const ctx=CanvasRenderingContext2D.prototype,fillText=ctx.fillText,fillRect=ctx.fillRect
    let badge
    ctx.fillRect=function(...args){
      if(this.canvas.id==='effects'&&['#008165','#d71a13'].includes(this.fillStyle))badge=this.fillStyle
      return fillRect.apply(this,args)
    }
    ctx.fillText=function(label,...args){
      if(this.canvas.id==='effects'&&label.includes('夺械'))window.cue={label,badge}
      return fillText.call(this,label,...args)
    }
    window.step=ms=>{
      for(let t=0;t<ms;t+=40){window.cue=null;cb(now+=Math.min(40,ms-t))}
    }
  })
  const file=process.argv[2]?pathToFileURL(process.argv[2]):new URL('../狂飙骑士.html',import.meta.url)
  await page.goto(file.href)
  const click=action=>page.evaluate(a=>document.querySelector('[data-do='+a+']').click(),action)
  const step=ms=>page.evaluate(t=>step(t),ms)
  const speed=async()=>Number(await page.innerText('#speed'))
  const cooldown=()=>page.evaluate(()=>parseFloat(document.querySelector('#weapon i:last-child').style.width))
  const key=page.keyboard
  await click('sound');await click('tracks');await click('start')
  const restart=async()=>{
    await click('pause');await click('retry');await step(3040)
    await key.down('w')
  }
  const runs={}
  for(const type of ['normal','pause','swap','release','blur']){
    await restart();await step(200)
    if(type==='blur')await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
    if(type==='pause'||type==='release')await key.press('Escape')
    if(type==='release')await key.up('w')
    if(type==='swap'){await key.press('r');await click('equip')}
    if(['pause','release','blur'].includes(type))await click('resume')
    await step(400);runs[type]=await speed();await key.up('w')
  }
  assert.equal(runs.pause,runs.normal)
  assert.equal(runs.swap,runs.normal)
  assert.ok(runs.release<runs.normal)
  assert.equal(runs.release,runs.blur)
  for(const type of ['tap','expire','change']){
    await restart()
    await key.press('Digit2');await key.press('j')
    await step(type==='expire'?180:380)
    const charge=await cooldown()
    assert.ok(type==='expire'?charge<60:charge>65&&charge<100,'charge '+charge)
    await key.press('Space')
    if(type==='change')await key.press('e')
    await step(type==='expire'?400:160)
    if(type==='tap')assert.ok(await cooldown()<50)
    else assert.equal(await cooldown(),100)
    await key.up('w')
  }
  await restart()
  await key.press('Digit4');await step(680);await key.press('l');await step(660)
  assert.deepEqual(await page.evaluate(()=>window.cue),{label:'← F 夺械',badge:'#008165'})
  await key.down('d');await step(20)
  assert.deepEqual(await page.evaluate(()=>window.cue),{label:'← F 夺械',badge:'#d71a13'})
  await key.press('f');await step(140)
  assert.match(await page.innerText('#weapon'),/破甲重锤/)
  assert.deepEqual(errors,[])
  console.log('PASS throttle, focus, attack queue, disarm direction',runs)
}finally{await browser.close()}
process.exit(0)
