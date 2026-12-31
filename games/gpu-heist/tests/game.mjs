import {checkCrouch} from './crouch.mjs'
import {checkVisibility} from './visibility.mjs'
import {checkRadio,checkGallery} from './radio.mjs'
import {checkSquadSize,checkCombinations} from './squad-size.mjs'
import {encounters} from './encounters.mjs'
import {checkSignature} from './signatures.mjs'
import {checkLab} from './distill.mjs'
import {checkSkills} from './skills.mjs'
import {squadChecks} from './squad.mjs'
import {rangeChecks} from './range.mjs'
import {deployment} from './deployment.mjs'
import {skillsAndMap,pointerCheck} from './revisions.mjs'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {pathToFileURL} from 'node:url'
import {unlinkSync,readFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {mission} from './mission.mjs'

for(const name of ['navigation','evasion','tutorial'])execFileSync(process.execPath,['tests/'+name+'.mjs'],{stdio:'inherit'})
execFileSync(process.execPath,['build.mjs'],{stdio:'inherit'})
execFileSync(process.execPath,['build.mjs','--qa'],{stdio:'inherit'})
const qa='tests/qa.html'
assert.equal(readFileSync('index.html','utf8').includes('window.testGame'),false)
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const errors=[]
function watch(page){
  page.setDefaultTimeout(10000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('requestfailed',r=>errors.push('failed '+r.url().slice(0,100)))
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('not offline')})
}
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  watch(page)
  await page.addInitScript(()=>{HTMLCanvasElement.prototype.requestPointerLock=()=>Promise.reject(new DOMException('blocked in sandbox'))})
  await page.goto(pathToFileURL(qa).href)
  await page.waitForSelector('.agent')
  assert.equal(await page.locator('.agent').count(),10)
  assert.match(await page.locator('#ratings').innerText(),/算力 \d+.*带宽 \d+.*推理 \d+/)
  assert.equal(await page.locator('#share').count(),0)
  assert.doesNotMatch(await page.locator('#manual').textContent(),/传功/)
  await page.click('#guide')
  await page.click('#ok')
  await page.click('#inspect')
  assert.ok(await page.evaluate(()=>{
    const panel=document.getElementById('gallery').getBoundingClientRect()
    const foe=document.querySelector('#foes .pic').getBoundingClientRect()
    return foe.top>=panel.top&&foe.bottom<=panel.bottom&&foe.right<=panel.right
  }))
  await checkGallery(page)
  await page.click('#friends .pic')
  await page.click('#choose')
  await checkSquadSize(page)
  await page.click('#start')
  await page.waitForSelector('#world')
  console.log(await page.evaluate(checkRadio))
  console.log(await page.evaluate(checkVisibility))
  console.log(await page.evaluate(checkCrouch))
  console.log(await page.evaluate(checkLab))
  await page.keyboard.down('Tab')
  await page.waitForSelector('#lineups .rating')
  assert.equal(await page.locator('#security span').count(),16)
  assert.match(await page.locator('.securityCount').innerText(),/16 \/ 16/)
  assert.equal(await page.locator('#lineups .rating').count(),60)
  for(const header of await page.locator('#lineups .columnNames').all()){
    assert.deepEqual(await header.locator('span').allTextContents(),['特工 / 状态','HP','算力','带宽','推理'])
  }
  await page.keyboard.up('Tab')
  await page.evaluate(()=>testGame.pause())
  await page.click('#menu')
  await page.click('#classic')
  await page.click('#start')
  await page.waitForSelector('#world')
  assert.equal(await page.evaluate(()=>testGame.g.lab),false)
  await deployment(page)
  console.log(await page.evaluate(squadChecks))
  console.log(await page.evaluate(encounters))
  await page.keyboard.down('g')
  await page.waitForFunction(()=>testGame.g.pulse.aiming)
  await page.mouse.click(522,338,{button:'right'})
  await page.keyboard.up('g')
  assert.deepEqual(await page.evaluate(()=>[testGame.g.p.bombs,testGame.g.pulse.aiming,testGame.g.staging]),[2,false,true])
  await page.keyboard.down('g')
  await page.keyboard.press('p')
  await page.keyboard.up('g')
  await page.click('#resume')
  assert.deepEqual(await page.evaluate(()=>[testGame.g.p.bombs,testGame.g.pulse.aiming]),[2,false])
  await page.keyboard.press('g')
  await page.waitForFunction(()=>testGame.g.p.bombs===1&&!testGame.g.staging&&testGame.g.elapsed>0)
  await page.evaluate(()=>testGame.g.reset(testGame.g.agent))
  console.log(await page.evaluate(rangeChecks))
  await pointerCheck(page)
  await page.keyboard.down('Tab')
  await page.waitForSelector('#lineups img')
  assert.equal(await page.locator('#lineups img').count(),20)
  await page.keyboard.up('Tab')
  await page.keyboard.down('w')
  await page.waitForFunction(()=>testGame.g.p.z<23.5)
  await page.keyboard.up('w')
  await page.keyboard.press('Space')
  await page.waitForFunction(()=>testGame.g.p.y>.2)
  for(const slot of [1,2,0]){
    await page.keyboard.press('Digit'+(slot+1))
    await page.keyboard.down('j')
    await page.waitForFunction(slot=>testGame.g.p.ammo[slot]<testGame.g.weapons[slot].mag,slot)
    await page.keyboard.up('j')
  }
  await page.keyboard.press('r')
  await page.waitForFunction(()=>testGame.g.p.reload>0)
  await page.keyboard.press('p')
  await page.waitForSelector('#overlay')
  const time=await page.evaluate(()=>testGame.g.t)
  await page.waitForTimeout(180)
  assert.equal(time,await page.evaluate(()=>testGame.g.t))
  await page.click('#resume')
  await page.waitForFunction(()=>testGame.g.t>0&&testGame.g.p.ammo[0]===30)
  await page.evaluate(()=>{testGame.g.hurt(500)})
  await page.waitForFunction(()=>testGame.mode==='lose')
  await page.click('#resume')
  assert.equal(await page.evaluate(()=>testGame.g.p.hp),100)
  console.log('Menu, gallery, scoreboard, navigation, weapons, pause and retry OK')
  for(let i=0;i<10;i++){
    await page.evaluate(()=>testGame.pause())
    await page.click('#menu')
    await page.locator('.agent').nth(i).click()
    await page.click('#start')
    await page.evaluate(checkCombinations)
    const data=await page.evaluate(()=>{
      const {g,input}=testGame
      const {agent:a}=g
      g.gear.mute(true)
      g.reset(a)
      const u=g.p
      const all=[...g.team,...g.bots]
      const totals=[g.team.length,g.bots.length,new Set(all.map(b=>b.name)).size]
      const ok=cond=>{if(!cond)throw Error('agent '+a.name)}
      u.hp-=50;g.allies[0].hp=30
      u.ammo[0]=20
      g.cast()
      ok(g.active(a.id)&&u.cd===a.cool)
      if(a.id===0){
        g.tick(.015,input)
        ok(g.bots.every(b=>b.seen))
        const b=g.bots[0]
        Object.assign(b,{x:0,z:18})
        g.shoot(false)
        ok(Math.abs(b.max-b.hp-24*2*1.8)<.001)
      }
      if(a.id===1){g.hurt(12);ok(u.hp===u.max-50)}
      if(a.id===2){g.tick(.016,input);ok(g.bots.every(b=>b.target!==u))}
      if(a.id===3){g.reset(a);g.bots[0].x=0;g.bots[0].z=20;g.cast();ok(g.bots[0].stun===4)}
      if(a.id===4){g.shoot(false);ok(u.ammo[0]===30&&u.delay===g.weapons[0].delay/2)}
      if(a.id===5){ok(u.hp===u.max);g.hurt(10);ok(u.hp===u.max-5)}
      if(a.id===6)ok(u.hp===u.max-15&&g.allies[0].hp===65&&u.ammo[0]===30)
      if(a.id===7){g.hurt(10);g.hurt(10,g.allies[0]);ok(u.hp===u.max-54&&g.allies[0].hp===23)}
      if(a.id===8){const b=g.bots[0];g.hitBot(b,10,false);ok(b.hp===b.max-16)}
      if(a.id===9){for(let i=0;i<60;i++)g.tick(1/60,input);ok(u.hp===u.max-44)}
      // Check each active window, cooldown and ability to cast a second time.
      g.reset(a)
      g.bots.length=0;g.allies.length=0
      g.p.hp=20;g.cast()
      for(let j=0;j<a.duration*60;j++)g.tick(1/60,input)
      ok(g.p.active===0&&g.p.cd>0)
      if(a.id===9)ok(g.p.hp===68)
      g.cast();ok(!g.p.active)
      for(let j=a.duration*60;j<a.cool*60;j++)g.tick(1/60,input)
      ok(g.p.cd===0)
      g.cast();ok(g.active(a.id))
      g.reset(a)
      return {num:a.id,totals}
    })
    assert.deepEqual(data,{num:i,totals:[10,26,36]})
    await page.evaluate(checkSkills)
    await page.evaluate(checkSignature)
    if(i===2)console.log(await page.evaluate(skillsAndMap))
  }
  console.log('All ten selections, F and C effects, expiry and 100 squad combinations OK')
  await page.evaluate(()=>testGame.pause())
  await page.click('#menu')
  await page.locator('.agent').first().click()
  await page.click('#start')
  const route=await page.evaluate(mission)
  console.log('Full run',route)
  assert.equal(route.result,'win')
  assert.equal(route.bossHp,0)
  assert.equal(route.count,3)
  assert.ok(route.travel>550&&route.holds.filter(h=>h.seconds===2).length===3)
  await page.waitForFunction(()=>testGame.mode==='win')
  await page.click('#resume')
  assert.deepEqual(await page.evaluate(()=>[testGame.g.count,testGame.g.boss,testGame.g.feed.length]),[0,null,0])
  const shortcut=await page.evaluate(mission,true)
  assert.equal(shortcut.result,'win')
  assert.equal(shortcut.breaches,2)
  assert.equal(shortcut.thrown,2)
  assert.equal(shortcut.bombs,2)
  assert.ok(shortcut.travel<route.travel-25)
  console.log('Both shortcuts, resupply and extraction OK',shortcut.travel,'metres')
  await page.close()

  const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  watch(mobile)
  await mobile.goto(pathToFileURL('index.html').href)
  await mobile.waitForSelector('.agent')
  assert.equal(await mobile.locator('#credit').innerText(),'@饼干哥哥 出品')
  assert.ok(await mobile.locator('#credit img').evaluate(img=>img.naturalWidth>0&&img.src.startsWith('data:image/jpeg;base64,')))
  assert.equal(await mobile.inputValue('#squadSize'),'3')
  await mobile.tap('#more')
  assert.equal(await mobile.inputValue('#squadSize'),'4')
  await mobile.tap('#inspect')
  await mobile.tap('#choose')
  await mobile.setViewportSize({width:844,height:390})
  await mobile.tap('#roster .agent:nth-child(2)')
  assert.equal(await mobile.inputValue('#squadSize'),'4')
  await mobile.tap('#start')
  await mobile.waitForSelector('#pad')
  assert.equal(await mobile.locator('#fill').getAttribute('aria-label'),'补充 Token')
  assert.equal(await mobile.locator('#share').count(),0)
  assert.ok(await mobile.locator('#special').isVisible())
  assert.equal(await mobile.getAttribute('#special','aria-label'),'语音打断')
  await mobile.touchscreen.tap(39,44)
  await mobile.waitForSelector('#tactics')
  await mobile.touchscreen.tap(39,44)
  await mobile.waitForSelector('#bomb')
  for(const order of ['固守','集合','自主']){
    await mobile.tap('#order')
    await mobile.waitForFunction(name=>document.querySelector('#order').textContent.includes(name),order)
  }
  await mobile.tap('#bomb')
  await mobile.waitForFunction(()=>document.querySelector('#bomb').textContent==='投弹 1')
  await mobile.tap('#cast')
  await mobile.waitForSelector('#cast.casting')
  assert.match(await mobile.locator('#cast').innerText(),/^\d\.\ds$/)
  for(const key of ['shoot','swap','fill','scope','jump','pause'])await mobile.tap('#'+key)
  await mobile.waitForSelector('#overlay')
  await mobile.tap('#menu')
  await mobile.waitForSelector('#home')
  await mobile.setViewportSize({width:320,height:568})
  await mobile.tap('#roster .agent:nth-child(5)')
  assert.match(await mobile.locator('#specialInfo').innerText(),/模型量化/)
  await mobile.tap('#start')
  await mobile.tap('#special')
  await mobile.waitForSelector('#special.casting')
  await mobile.tap('#cast')
  await mobile.waitForSelector('#cast.casting')
  console.log('Standalone offline build and mobile input OK')
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
  unlinkSync(qa)
}
