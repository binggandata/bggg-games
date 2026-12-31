// npm run test:browser [-- screenshot-directory]
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'

const file=new URL('../dist/index.html',import.meta.url).href
const out=process.argv[2]
if(out)mkdirSync(out,{recursive:true})
const b=await chromium.launch({channel:'chrome'})
const errors=[]
const defaults=['韩立','魏无涯','至阳上人','合欢老魔']
const seats=p=>p.locator('#players .name').allTextContents()
const shot=(p,name)=>out&&p.screenshot({path:join(out,name+'.jpg'),quality:96})

async function page(mobile=false){
 const p=await b.newPage({viewport:mobile?{width:844,height:390}:{width:1280,height:720},hasTouch:mobile,isMobile:mobile})
 p.setDefaultTimeout(15000)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('External request: '+r.url().slice(0,120))})
 await p.context().setOffline(true)
 await p.goto(file)
 await p.evaluate(()=>document.fonts.ready)
 assert.deepEqual(await seats(p),defaults)
 assert.equal(await p.locator('#counts .on').getAttribute('data-count'),'4')
 assert.equal(await p.locator('#modes .on').getAttribute('data-mode'),'0')
 assert.equal(await p.locator('#credit').textContent(),'@饼干哥哥 出品')
 assert(await p.locator('#cookie').evaluate(img=>img.src.startsWith('data:image/')&&img.complete&&img.naturalWidth>0))
 const credit=await p.locator('#credit').boundingBox()
 const modes=await p.locator('#modes').boundingBox()
 assert(credit.width>0&&credit.x>=0&&credit.x+credit.width<=modes.x,'Visible creator credit clear of mode switch')
 return p
}

async function match(p,count){
 const names=await seats(p)
 const tags=await p.locator('#players .tag').allTextContents()
 const stage=await p.locator('.stage.on b').textContent()
 assert.equal(names.length,count)
 await p.locator('#match').waitFor({state:'visible'})
 await p.waitForFunction(()=>/^1:[0-2]\d$/.test(document.querySelector('#timer b')?.textContent))
 assert.deepEqual(await p.locator('.hp .life b').allTextContents(),names)
 assert.deepEqual(await p.locator('.hp .id').allTextContents(),tags)
 assert((await p.locator('#timer').textContent()).startsWith(stage))
 assert.equal(await p.locator('.hp .guard').count(),count)
 for(const stock of await p.locator('.hp .stock').allTextContents())assert.match(stock,/^[◆◇]{2}$/)
 for(const v of await p.locator('.hp .num').allTextContents())assert.match(v,/^(?:\d+%|出局)$/)
}
async function back(p){
 await p.keyboard.press('Escape')
 assert.equal(await p.locator('#dialog .title').innerText(),'暂停斗法')
 await p.getByRole('button',{name:'返回选人'}).click()
 await p.locator('#lobby').waitFor()
}
async function audition(p){
 await p.click('#listen')
 assert.equal(await p.locator('#dialog .title').textContent(),'音效试听')
 const clips=p.locator('.audition button')
 assert((await clips.count())===20)
 for(const key of ['music','fx']){
  const slider=p.locator('[data-volume="'+key+'"]')
  await slider.press('Home')
  assert.equal(await p.locator('[data-volume="'+key+'"] + output').textContent(),'0')
  if(key==='fx')await clips.first().click()
  else await slider.press('End')
  assert(Number(await slider.inputValue())>0)
 }
 await clips.last().click()
 await p.click('#dialog .action')
 assert(await p.isHidden('#shade'))
}

try{
 const p=await page()
 await p.waitForTimeout(400)
 await shot(p,'选人')
 const icons=p.locator('.roster .icon')
 assert.equal(await icons.count(),16)
 for(const [i,id] of [0,14,15,13].entries()){
  await p.click('#hero'+i)
  for(const icon of await icons.all()){
   const name=await icon.innerText()
   await icon.click()
   const expected=[...defaults]
   expected[i]=name
   assert.deepEqual(await seats(p),expected)
   assert.equal(await p.locator('#detail .arts kbd').count(),4)
  }
  await p.click('.roster [data-pick="'+id+'"]')
  if(id===0){
   await p.click('.rank [data-pick="'+(id+4)+'"]')
   assert.match(await p.locator('#hero'+i).innerText(),/结丹/)
   if(id===0)assert.match(await p.locator('#detail').innerText(),/噬金虫/)
   await p.click('.rank [data-pick="'+id+'"]')
   assert.match(await p.locator('#hero'+i).innerText(),/元婴/)
  }
 }
 await p.click('#hero0')
 await p.click('.roster [data-pick="1"]')
 await p.click('.rank [data-pick="5"]')
 assert.match(await p.locator('#hero0').innerText(),/结丹/)
 assert.equal(await p.locator('.diagram').count(),5)
 for(let i=0;i<4;i++)await p.click('#next-party')
 assert.deepEqual(await seats(p),defaults)
 await p.click('#guide')
 assert.match(await p.locator('#dialog').innerText(),/2P/)
 await p.keyboard.press('Escape')
 for(const id of ['#music','#sound']){
  const state=await p.locator(id).getAttribute('aria-label')
  await p.click(id)
  assert.notEqual(await p.locator(id).getAttribute('aria-label'),state)
  await p.click(id)
  assert.equal(await p.locator(id).getAttribute('aria-label'),state)
 }
 await audition(p)
 await p.click('[data-level="1"]')
 await p.click('#fight')
 await match(p,4)
 await p.keyboard.press('v')
 assert.equal(await p.locator('#camera').innerText(),'跟随')
 await p.click('#camera')
 assert.equal(await p.locator('#camera').innerText(),'全景')
 assert.equal(await p.locator('.hp .id').filter({hasText:'电脑'}).count(),3)
 await p.keyboard.press('k')
 await p.waitForTimeout(310)
 await shot(p,'天南')
 await back(p)

 await p.click('[data-mode="1"]')
 await p.click('#counts [data-count="3"]')
 assert.equal(await p.locator('#hero1 .tag').innerText(),'2P')
 assert.equal(await p.locator('#level button').count(),3)
 await p.click('#fight')
 await match(p,3)
 assert.equal(await p.locator('.hp .id').filter({hasText:'电脑'}).count(),1)
 await p.keyboard.press('Period')
 await back(p)

 // With no CPU movement we can check each player's projectile independently.
 await p.click('#counts [data-count="2"]')
 assert.equal(await p.locator('#level button').count(),0)
 assert.equal(await p.locator('.stage').count(),5)
 for(let i=0;i<5;i++){
  await p.click('[data-stage="'+i+'"]')
  await p.click('#fight')
  await match(p,2)
  assert.deepEqual(await p.locator('.num').allTextContents(),['0%','0%'])
  for(const [key,target] of [['k',1],['Period',0]]){
   await p.keyboard.press(key)
   await p.waitForFunction(n=>parseInt(document.querySelector('#hp'+n+' .num').textContent)>0,target)
   await p.waitForTimeout(1000)
  }
  console.log(i,await p.locator('.num').allTextContents())
  await back(p)
 }

 // Walk off twice against the idle second player, then restart from results.
 await p.click('#hero0')
 await p.click('.roster [data-pick="12"]')
 await p.click('[data-stage="0"]')
 await p.click('#fight')
 await match(p,2)
 await shot(p,'测试龙晗')
 const again=p.getByRole('button',{name:'再来一局'})
 await p.keyboard.down('a')
 try{
  for(let i=0;i<35&&!await again.isVisible();i++){
   if(i%5===0)await p.keyboard.press('w')
   await p.waitForTimeout(350)
   await p.keyboard.press('s')
  }
 }finally{await p.keyboard.up('a')}
 await again.waitFor()
 await p.locator('#results').waitFor({state:'visible'})
 assert(await p.isHidden('#match'))
 assert(await p.isHidden('#shade'))
 assert.equal(await p.locator('.scores tbody tr').count(),2)
 assert.equal(await p.locator('.scores tr[data-rank="1"] .seat-id').textContent(),'2P')
 assert.equal(await p.locator('.scores tr[data-rank="2"] .seat-id').textContent(),'1P')
 assert.equal(await p.locator('.victor-name').textContent(),(await seats(p))[1])
 assert.equal(await p.locator('#hp0 .num').textContent(),'出局')
 await p.keyboard.press('r')
 await p.locator('#results').waitFor({state:'hidden'})
 await p.locator('#shade').waitFor({state:'hidden'})
 await match(p,2)
 assert.equal(await p.locator('#hp0 .stock').textContent(),'◆◆')
 await p.close()

 const m=await page(true)
 await m.tap('#hero2')
 await m.tap('.roster [data-pick="0"]')
 await m.tap('.rank [data-pick="4"]')
 assert.match(await m.locator('#hero2').innerText(),/结丹/)
 await m.tap('[data-stage="1"]')
 await m.tap('[data-level="1"]')
 await m.tap('#fight')
 await match(m,4)
 assert(await m.locator('#touch').isVisible())
 await m.tap('[data-act="special"]')
 await m.waitForTimeout(200)
 await shot(m,'横屏')
 await m.tap('[data-act="jump"]')
 await m.tap('[data-act="rise"]')
 await m.tap('#pause')
 assert.equal(await m.locator('.title').innerText(),'暂停斗法')
 await m.tap('#dialog .action')
 assert(await m.isHidden('#shade'))
 await m.setViewportSize({width:390,height:844})
 await m.locator('#rotate').waitFor()
 await m.close()
 assert.deepEqual(errors,[])
 console.log('Offline credit, roster, sound UI, 2–4 fighters, dual keyboard, all stages, rematch and touch passed.')
}finally{await b.close()}
