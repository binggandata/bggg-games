import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
await mkdir('tests/shots',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const click=k=>page.click('[data-do='+k+']')
  const volume=async(id,v)=>{
    const range=page.locator('[data-volume='+id+']')
    if(v!==undefined)await range.fill(String(v))
    assert.equal(Number(await range.inputValue()),v)
  }
  await page.goto(new URL('../狂飙骑士.html',import.meta.url).href)
  await click('tracks');await click('start');await click('pause')
  await page.waitForTimeout(250)
  await page.screenshot({path:'tests/shots/mixer.jpg',quality:90})
  await volume('motorVolume',49);await volume('fxVolume',87)
  await page.keyboard.press('m')
  await page.getByRole('button',{name:'音效开关',pressed:false}).waitFor()
  await click('resume')
  await page.keyboard.press('m')
  await page.waitForTimeout(320);await page.reload()
  await click('tracks');await click('start');await click('pause')
  await page.getByRole('button',{name:'音效开关',pressed:true}).waitFor()
  assert.deepEqual(await page.locator('.mixer output').allTextContents(),['49','87'])
  for(const [width,height] of [[844,390],[390,844]]){
    await page.setViewportSize({width,height});await page.waitForTimeout(230)
    const rect=await page.locator('.panel').boundingBox()
    assert.ok(rect.x>=0&&rect.x+rect.width<=width)
    assert.ok(rect.y>=0&&rect.y+rect.height<=height)
    await page.screenshot({path:'tests/shots/mixer-'+width+'.jpg',quality:90})
  }
  await click('resume');await page.keyboard.down('w');await page.waitForTimeout(300)
  await click('pause');await click('leave')
  assert.deepEqual(errors,[])
  console.log('PASS audio mute, resume, saved levels and touch layout')
}finally{await browser.close()}
process.exit(0)
