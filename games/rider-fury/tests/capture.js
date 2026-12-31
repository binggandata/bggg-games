import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
await mkdir('tests/shots',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
const p=await browser.newPage({viewport:{width:1440,height:852}})
p.on('console',m=>console.log(m.type(),m.text()))
p.on('pageerror',e=>console.error(e))
p.setDefaultTimeout(3000)
const wait=ms=>p.waitForTimeout(ms)
const snap=async name=>{await wait(450);await p.screenshot({path:'tests/shots/'+name+'.jpg',quality:91})}
const click=action=>p.click('[data-do='+action+']')
const choice=i=>p.click('[data-choice="'+i+'"]')
await p.goto(new URL('../index.html',import.meta.url).href)
await snap('home')
await click('armory');await snap('armory');await click('close')
await click('garage');await snap('garage');await click('close')
await click('tracks');await snap('tracks')
await click('start');await snap('count')
await p.keyboard.down('w');await p.keyboard.down('j');await wait(4450);await snap('race')
await p.keyboard.press('Digit6');await p.keyboard.down('k');await wait(1350);await snap('nitro')
await p.keyboard.up('k');await wait(2400);await snap('fastrace')
await p.keyboard.press('Escape');await snap('pause')
await click('leave')
await p.setViewportSize({width:393,height:852});await snap('mobile')
await click('tracks');await choice(3);await click('start');await snap('night')
await p.setViewportSize({width:852,height:393});await snap('small')
await p.setViewportSize({width:1280,height:720});await wait(3800);await snap('nightrace')
}finally{await browser.close()}
