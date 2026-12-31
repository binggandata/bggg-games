import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
await mkdir('tests/shots',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
try{
  const p=await browser.newPage({viewport:{width:1280,height:720}})
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  await p.addInitScript(()=>{
    let cb,now=0
    performance.now=()=>now
    window.requestAnimationFrame=f=>{cb=f;return 1}
    window.step=ms=>{
      for(let t=0;t<ms;t+=50)cb(now+=Math.min(50,ms-t))
    }
  })
  const step=ms=>p.evaluate(t=>step(t),ms)
  const snap=async name=>p.screenshot({path:'tests/shots/'+name+'.jpg',quality:94})
  const click=action=>p.evaluate(a=>document.querySelector('[data-do='+a+']').click(),action)
  const restart=async()=>{
    await click('pause');await click('retry')
    await p.evaluate(()=>{step(3050)})
    await p.keyboard.down('w')
  }
  await p.goto(new URL('../狂飙骑士.html',import.meta.url).href)
  await click('tracks');await click('start')
  await step(3050)
  await p.keyboard.down('w')
  await p.keyboard.press('Digit4')
  await step(675)
  await p.keyboard.press('l')
  await step(185);await snap('side-kick')
  await step(470);await snap('steal-cue')
  await p.keyboard.press('f')
  await step(140);await snap('steal')
  assert.match(await p.innerText('#weapon'),/烈焰锁链/)
  await restart()
  await step(870);await snap('warning')
  await step(200);await snap('their-kick')
  await step(120)
  assert.ok(+await p.innerText('#hpText')<110)
  await restart()
  await p.keyboard.press('Enter');await step(186)
  await snap('enter-kick')
  await step(120)
  await restart()
  await p.keyboard.press('j');await step(230);await snap('real-chain')
  await restart()
  await p.keyboard.press('Digit4');await p.keyboard.press('j')
  await step(325);await snap('hammer')
  await step(440);await snap('fall')
  await step(450);await snap('slide')
  await restart()
  await p.keyboard.down('j')
  for(let i=0;i<200;i++){
    await step(50)
    const time=await p.innerText('#time')
    if(time>'0:07.90')break
  }
  await snap('chase')
  assert.deepEqual(errors,[])
  console.log('PASS melee and incoming attacks')
}finally{await browser.close()}
process.exit(0)
