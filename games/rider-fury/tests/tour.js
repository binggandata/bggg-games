import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
await mkdir('tests/shots',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
const p=await browser.newPage({viewport:{width:1280,height:740}})
const errors=[]
p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
p.on('pageerror',err=>{console.log(err);errors.push(err)})
p.setDefaultTimeout(3800)
const wait=ms=>p.waitForTimeout(ms)
const snap=async name=>{await wait(315);await p.screenshot({path:'tests/shots/'+name+'.jpg',quality:94})}
const click=action=>p.click('[data-do='+action+']')
const choice=i=>p.click('[data-choice="'+i+'"]')
const tab=id=>p.click('[data-tab='+id+']')
await p.goto(new URL('../狂飙骑士.html',import.meta.url).href)
await click('garage');await snap('garage')
assert.deepEqual(await p.locator('.tabs button').allTextContents(),['车辆','皮肤'])
await tab('bike');await choice(3);await snap('electric')
await tab('skin');await choice(1);await snap('skins')
await click('equip');await p.reload();await snap('outfit')
assert.match(await p.locator('#vehicle').innerText(),/美团外卖/)
await click('tracks');await snap('venues')
for(let i=0;i<4;i++){
  if(i){
    await click('garage');await tab('skin');await choice([1,2,3,0][i]);await tab('bike');await choice([3,3,0,0][i]);await click('equip')
    await click('tracks')
  }
  await choice(i);await click('start')
  await p.keyboard.down('w');await wait(3100);await p.keyboard.down('j');await wait(930)
  await snap('tour'+i)
  await p.keyboard.up('w');await p.keyboard.up('j')
  await p.keyboard.press('Escape');await click('leave')
}
await p.setViewportSize({width:390,height:844})
await click('garage');await tab('skin');await choice(3);await snap('mobile-garage');await click('close')
await click('tracks');await snap('mobile-venues')
assert.deepEqual(errors,[])
console.log('PASS tour')
}finally{await browser.close()}
