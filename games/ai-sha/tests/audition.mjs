import {chromium} from 'playwright-core'
import {readFileSync,existsSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {renderAudition} from '../tools/audition.mjs'
import {world} from '../src/catalog.js'

const voice=name=>new URL('../voices/'+name,import.meta.url)
const text=name=>JSON.parse(readFileSync(voice(name),'utf8'))
const cast=existsSync(voice('cast.json'))?text('cast.json'):world.heroes
const lines=text('lines.json')
const keys=['enter','skill','death']
const file=process.argv[2]?pathToFileURL(resolve(process.argv[2])).href:null
// Without an output path test in memory. Never replace a user's export.
const html=file?null:renderAudition()
const bad=[]
const browser=await chromium.launch({channel:'chrome'})
async function run(width,height,full){
 const page=await browser.newPage({viewport:{width,height},isMobile:width<600,hasTouch:width<600})
 page.on('pageerror',e=>bad.push(e.message))
 page.on('request',r=>{if(/^https?:/i.test(r.url()))bad.push(r.url())})
 await page.context().setOffline(true)
 page.setDefaultTimeout(5000)
 if(file)await page.goto(file)
 else await page.setContent(html)
 await page.evaluate(()=>document.fonts.ready)
 const $=s=>page.locator(s)
 const click=s=>$(s).click()
 const playing=()=>page.waitForFunction(()=>!document.querySelector('audio').paused&&document.querySelector('audio').readyState>=2)
 const selected=async()=>Number(await $('#roster [aria-pressed=true]').getAttribute('data-actor'))
 const stage=async()=>$('#lines [aria-pressed=true]').getAttribute('data-cue')
 assert.equal(await page.title(),'AI杀 · 二十八将试音台')
 assert.equal(await $('audio').count(),1)
 assert.equal(await $('[data-actor]').count(),28)
 assert.equal(await $('[data-cue]').count(),3)
 assert.equal(await selected(),0)
 assert.equal(await page.evaluate(()=>document.querySelector('audio').paused),true)
 assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
 await click('[data-cue=skill]')
 await playing()
 assert.equal(await stage(),'skill')
 await click('#hold')
 assert.equal(await page.evaluate(()=>document.querySelector('audio').paused),true)
 assert.equal(await $('#hold').innerText(),'继续')
 await click('#hold')
 await playing()
 await click('#prev')
 await playing()
 assert.equal(await selected(),27)
 assert.equal(await stage(),'skill')
 await click('#next')
 assert.equal(await selected(),0)
 await click('[data-actor="18"]')
 assert.equal(await selected(),18)
 assert.ok(await page.evaluate(()=>{
  const box=document.querySelector('#roster [aria-pressed=true]').getBoundingClientRect()
  return document.body.scrollWidth<=innerWidth&&box.left>=0&&box.right<=innerWidth
 }))
 await click('[data-compare=death]')
 await playing()
 assert.equal(await stage(),'death')
 await click('#next')
 assert.equal(await selected(),19)
 assert.equal(await stage(),'death')
 await click('#hold')
 if(!full){await page.close();return}

 // Every button must select the exact transcript, MP3 bytes and portrait.
 for(let i=0;i<28;i++){
  const actor=cast.find(entry=>entry.id===i)
  await page.evaluate(n=>document.querySelectorAll('[data-actor]')[n].click(),i)
  assert.equal(await $('#name').innerText(),actor.name)
  if(actor.voice)assert.equal(await $('#voice').textContent(),actor.voice)
  if(actor.role)assert.equal(await $('#role').textContent(),actor.role)
  assert.ok(await $('#portrait').evaluate(el=>getComputedStyle(el).backgroundImage.includes('data:image/webp')))
  for(const cue of keys){
   const key=i+'-'+cue
   const row=$('[data-cue="'+cue+'"]')
   assert.equal(await row.locator('.words').textContent(),lines[key])
   await row.evaluate(el=>el.click())
   const data=await page.evaluate(()=>document.querySelector('audio').src.split(',')[1])
   assert.ok(data===readFileSync(voice(key+'.mp3')).toString('base64'),key)
  }
 }
 await page.waitForFunction(()=>document.querySelectorAll('.wave i').length===3*46)
 await page.evaluate(()=>{
  const audio=document.querySelector('audio')
  window.log=[]
  // Play through the real local files, leaving the browser to dispatch 'ended'.
  audio.defaultPlaybackRate=14
  audio.addEventListener('loadedmetadata',()=>{
   const actor=document.querySelector('#roster [aria-pressed=true]').dataset.actor
   const cue=document.querySelector('#lines [aria-pressed=true]').dataset.cue
   window.log.push(actor+'-'+cue)
   audio.playbackRate=14
  })
 })
 const check=async(button,expected)=>{
  await page.evaluate(()=>{window.log=[]})
  await click(button)
  await page.waitForFunction(n=>window.log.length>=n&&document.body.dataset.state==='idle',expected.length,{timeout:18000})
  assert.deepEqual(await page.evaluate(()=>window.log),expected)
 }
 await check('#trio',keys.map(k=>'27-'+k))
 for(const key of keys){
  const first=await selected()
  await check('[data-compare="'+key+'"]',Array.from({length:28},(_,i)=>(first+i)%28+'-'+key))
 }
 await page.close()
}
try{
 await run(1366,768,true)
 await run(390,844,false)
 await run(320,568,false)
 assert.deepEqual(bad,[])
 console.log('Offline audition OK. 28 portraits, 84 matching MP3s and captions, three comparisons, trio, pause, navigation, 3 viewports.')
}finally{await browser.close()}
