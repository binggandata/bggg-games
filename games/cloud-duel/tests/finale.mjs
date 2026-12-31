// Exercise a real match twice, including normal and skipped slow motion.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'
const out=process.argv[2]
if(out)mkdirSync(out,{recursive:true})
const b=await chromium.launch({channel:'chrome'})
const p=await b.newPage({viewport:{width:1280,height:720}})
const errors=[]
p.on('pageerror',err=>errors.push(err.message))
p.setDefaultTimeout(25000)
try{
 await p.context().setOffline(true)
 await p.addInitScript(()=>{
   const raf=window.requestAnimationFrame.bind(window)
   let now=0,step=0
   window.requestAnimationFrame=fn=>raf(t=>{
    const film=document.querySelector('#finale:not([hidden])')
    now=Math.max(now+(film?7:98),t)
    if(document.querySelector('#match:not([hidden])')&&!film&&step++%7===0){
      for(const code of ['KeyK','ArrowDown'])for(const ev of ['keydown','keyup'])dispatchEvent(new KeyboardEvent(ev,{code}))
    }
    fn(now)
   })
 })
 await p.goto(new URL('../dist/index.html',import.meta.url).href)
 await p.click('[data-mode="1"]')
 await p.click('[data-count="2"]')
 await p.click('#fight')
 const shot=async name=>out&&p.screenshot({path:join(out,name+'.jpg'),quality:94})
 for(let i=0;i<3;i++){
   if(i===2)await p.emulateMedia({reducedMotion:'reduce'})
   if(i!==0)await p.click('#rematch')
   if(i<2){
     await p.waitForSelector('#finale:not([hidden]),#results:not([hidden])')
     assert(await p.isVisible('#finale'),'expected a hit replay')
     assert(await p.isHidden('#hud'))
     console.log(await p.locator('#finale').innerText())
     if(i===0){
       await shot('pre')
       await p.waitForFunction(()=>document.getElementById('finale').dataset.phase==='strike',null,{polling:12})
       await shot('strike')
       await p.waitForFunction(()=>document.getElementById('finale').dataset.phase==='launch',null,{polling:12})
       await p.waitForTimeout(420)
       await shot('launch')
     }else await p.keyboard.press('Space')
   }else{
     await p.waitForSelector('#finale:not([hidden]),#results:not([hidden])')
     assert(await p.isHidden('#finale'))
   }
   await p.waitForSelector('#results')
   assert(await p.isHidden('#finale'))
   assert.equal((await p.locator('.scores tbody tr').first().locator('td').nth(2).textContent()),'2')
   assert.deepEqual(errors,[])
   console.log('end',i,await p.locator('.match-facts').innerText())
 }
} catch(e){console.log(errors,await p.locator('#hud').textContent(),await p.locator('#results').innerText());throw e}
finally{await b.close()}
