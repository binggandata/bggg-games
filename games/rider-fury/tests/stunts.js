import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
await mkdir('tests/shots',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const p=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  p.on('pageerror',e=>{errors.push(e.message);console.log(e)})
  p.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())})
  await p.addInitScript(()=>{
    let cb,now=0
    performance.now=()=>now
    window.requestAnimationFrame=f=>{cb=f;return 1}
    window.step=ms=>{for(let t=0;t<ms;t+=40)cb(now+=Math.min(40,ms-t))}
  })
  await p.goto(new URL('../狂飙骑士.html',import.meta.url).href)
  await p.addStyleTag({content:'*{animation:none!important;transition:none!important}'})
  const click=a=>p.evaluate(a=>document.querySelector('[data-do='+a+']').click(),a)
  const step=ms=>p.evaluate(ms=>step(ms),ms)
  const key=p.keyboard
  const snap=async name=>{
    await p.screenshot({path:'tests/shots/'+name+'.jpg',quality:92})
    console.log(name,await p.evaluate(()=>['time','distance','powerName','notice','map'].map(x=>document.getElementById(x).textContent.trim()).join(' ')))
  }
  await click('sound');await click('tracks')
  await snap('venues-new')
  await click('start');await step(3040)
  await key.down('w');await key.down('j')
  await step(3440);await snap('ramp')
  await key.press('v');await step(200);await snap('map-all')
  assert.equal(await p.getAttribute('#map','aria-pressed'),'true')
  await click('map');await step(880)
  await snap('jump')
  assert.equal(await p.getAttribute('#power','data-kind'),'trick')
  await key.press('x');await step(240)
  await snap('spin')
  await step(320);await snap('ring')
  await step(840);await snap('land')
  assert.match(await p.textContent('#notice'),/特技加速/)
  await step(320);await snap('prizes')
  await step(520);await snap('power')
  assert.equal(await p.textContent('#powerName'),'防护罩')
  await click('power');await step(40)
  await snap('shield')
  await step(1000)
  await key.down('d');await key.down('s')
  await step(720);await snap('curve')
  await key.up('s');await step(120)
  await snap('drift')
  assert.match(await p.textContent('#notice'),/漂移加速/)
  await key.up('d')
  for(const [width,height] of [[390,844],[844,390],[320,568]]){
    await p.setViewportSize({width,height});await p.waitForTimeout(160);await step(80);await p.waitForTimeout(80)
    await snap('radar-'+width)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
process.exit(0)
