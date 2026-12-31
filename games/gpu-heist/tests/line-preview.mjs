// Build the portable casting sheet directly from the in-game art and copy.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const lines=JSON.parse(readFileSync('src/lines.json','utf8'))
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720},offline:true})
  page.on('pageerror',e=>{throw e})
  await page.goto(pathToFileURL('index.html').href)
  await page.waitForSelector('#start:enabled')
  const portraits=await page.locator('#gallery .pic img').evaluateAll(img=>img.map(o=>o.src))
  assert.equal(portraits.length,20)
  const data=lines.map((row,i)=>{
    const audio={}
    for(const k of ['greet','death']){
      const fn='assets/voice/'+i+'-'+k+'.mp3'
      if(existsSync(fn))audio[k]='data:audio/mpeg;base64,'+readFileSync(fn).toString('base64')
    }
    return {...row,portrait:portraits[i],audio}
  })
  const file='preview/角色台词.html'
  writeFileSync(file,readFileSync('tests/line-gallery.html','utf8').replace('/* CAST */',()=>JSON.stringify(data)))
  await page.click('#inspect')
  await page.locator('#foes .pic').first().click()
  await page.click('.origins summary')
  await page.screenshot({path:'preview/台词梗源.jpg',quality:94})
  await page.goto(pathToFileURL(file).href)
  const n=await page.evaluate(async()=>{
    const ctx=new AudioContext()
    const sounds=Array.from(document.querySelectorAll('audio'))
    for(const sound of sounds){
      const bytes=Uint8Array.from(atob(sound.src.split(',')[1]),v=>v.charCodeAt(0))
      const clip=await ctx.decodeAudioData(bytes.buffer)
      if(clip.duration<1||clip.duration>7||!clip.getChannelData(0).some(x=>Math.abs(x)>.15))throw Error('Invalid line')
    }
    await ctx.close()
    return sounds.length
  })
  assert.equal(n,40)
  assert.equal(await page.locator('article').count(),20)
  await page.locator('article button').first().click()
  await page.waitForFunction(()=>document.querySelector('audio').currentTime>0)
  await page.click('[data-tab=foe]')
  assert.equal(await page.locator('article:visible').count(),10)
  assert.equal(await page.locator('article:visible').first().locator('h2').innerText(),'Claude')
  await page.locator('article:visible summary').first().click()
  await page.setViewportSize({width:360,height:760})
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  console.log(n+' recordings decoded, 40 lines, 20 roles, preview plays offline')
}finally{await browser.close()}
