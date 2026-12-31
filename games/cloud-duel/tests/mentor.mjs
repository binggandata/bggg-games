import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {join} from 'node:path'
import {mkdirSync} from 'node:fs'

const dir=process.argv[2]
if(dir)mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try{
 for(const touch of [false,true]){
 const p=await browser.newPage({viewport:touch?{width:844,height:390}:{width:1280,height:720},hasTouch:touch,isMobile:touch})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.context().setOffline(true)
 p.setDefaultTimeout(4800)
 await p.goto(new URL('../dist/index.html',import.meta.url).href)
 const check=async id=>{
   try{await p.locator('#mentor[data-lesson="'+id+'"]').waitFor()}
   catch(e){console.log(errors,await p.locator('#mentor').innerText());throw e}
   assert.equal(await p.locator('#timer b').innerText(),'修炼中')
   assert(await p.locator('#mentor').evaluate(m=>m.scrollWidth<=m.clientWidth+2))
   if(touch)assert(await p.locator('#mentor').evaluate(m=>{
     const a=m.getBoundingClientRect()
     return [...document.querySelectorAll('.pad')].every(b=>{
      const r=b.getBoundingClientRect()
      return r.right<a.left||r.left>a.right||r.bottom<a.top||r.top>a.bottom
     })
   }))
   if(dir)await p.screenshot({path:join(dir,(touch?'mobile-':'')+id+'.jpg'),quality:95})
   console.log(id)
 }
 const key=async(k,t=66)=>{
   await p.keyboard.down(k)
   await p.waitForTimeout(t)
   await p.keyboard.up(k)
 }
 await p.click('[data-count="3"]')
 await p.click('[data-level="3"]')
 await p.click('[data-mode="2"]')
 await p.click('[data-mode="0"]')
 assert.equal(await p.locator('#counts .on').getAttribute('data-count'),'3')
 assert.equal(await p.locator('#level .on').getAttribute('data-level'),'3')
 await p.click('[data-mode="2"]')
 assert.equal(await p.locator('.hero').count(),2)
 await p.waitForTimeout(450)
 if(dir)await p.screenshot({path:join(dir,(touch?'mobile-':'')+'lobby.jpg'),quality:94})
 await p.click('#fight')
 await check('move')
 if(!touch){
  await p.keyboard.press('Escape')
  await p.getByRole('button',{name:'继续斗法'}).click()
  await key('d',440)
  await check('jump')
  await key('w',110);await p.waitForTimeout(130);await key('w')
  await check('drop');await key('s',160)
  await check('jab');await key('j')
  await check('bolt');await key('k')
  await check('dash');await p.keyboard.down('d');await key('k');await p.keyboard.up('d')
  await check('ward');await p.keyboard.down('s');await key('k');await p.keyboard.up('s')
  await check('guard');await key('l',655)
  await check('throw');await key('u',120);await key('d')
  await check('rise');await p.keyboard.down('d');await key('i');await p.waitForTimeout(920);await p.keyboard.up('d')
  await check('ready')
  await p.click('#practice-reset');await check('move')
 }else{
   assert.equal(await p.locator('.pad.needed').count(),2)
   await p.tap('#practice-next')
   await check('jump')
   await p.tap('[data-act=jump]');await p.waitForTimeout(145);await p.tap('[data-act=jump]')
   await check('drop')
   await p.tap('[data-act=down]')
   await check('jab')
   await p.tap('[data-act=attack]')
   await check('bolt')
   await p.tap('[data-act=special]')
   await check('dash')
   for(let i=0;i<4;i++)await p.tap('#practice-next')
   await check('rise')
   await p.tap('#practice-reset')
   await check('rise')
 }
 await p.click('#practice-fight')
 await p.locator('#mentor[data-lesson=duel]').waitFor()
 await p.waitForFunction(()=>document.querySelector('#timer b').textContent==='1:29')
 if(dir)await p.screenshot({path:join(dir,(touch?'mobile-':'')+'duel.jpg'),quality:95})
 await p.click('#close-tip')
 assert(await p.locator('.coach-copy').isHidden())
 await p.click('#close-tip')
 await p.click('#pause')
 await p.getByRole('button',{name:'返回选人'}).click()
 await p.click('[data-mode="1"]')
 await p.click('#fight')
 await p.locator('#match').waitFor()
 assert(await p.locator('#mentor').isHidden())
 assert.equal(await p.locator('.hp').count(),3)
 assert.deepEqual(errors,[])
 await p.close()
 }
}finally{await browser.close()}
