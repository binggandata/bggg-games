// Offline test and captures. Drive 1P with keyboard input at an accelerated clock.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

const folder=process.argv[2]||mkdtempSync(join(tmpdir(),'cloud-duel-results-'))
mkdirSync(folder,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try{
 for(const count of [4,3,2]){
  const touch=count===3
  const p=await browser.newPage({
   viewport:touch?{width:844,height:390}:{width:1600,height:900},
   isMobile:touch,hasTouch:touch,reducedMotion:touch?'reduce':'no-preference'
  })
  const errors=[]
  p.on('pageerror',err=>errors.push(err.message))
  await p.context().setOffline(true)
  await p.addInitScript(()=>{
   const raf=window.requestAnimationFrame.bind(window)
   let now=0,step=0
   window.requestAnimationFrame=fn=>raf(t=>{
    now=Math.max(now+99,t)
    const fighting=!document.getElementById('match')?.hidden
    if(fighting&&step++%3===0){
     const code=step%9===1?'KeyJ':'KeyK'
     for(const ev of ['keydown','keyup'])dispatchEvent(new KeyboardEvent(ev,{code}))
    }
    fn(now)
   })
  })
  await p.goto(new URL('../dist/index.html',import.meta.url).href)
  await p.click('#music')
  await p.click('#sound')
  await p.click('#next-party')
  await p.click('[data-stage="1"]')
  await p.click('[data-count="'+count+'"]')
  await p.click('[data-level="1"]')
  await p.click('#fight')
  await p.waitForSelector('#results',{timeout:65000})
  await p.waitForTimeout(1650)
  const names=await p.locator('#players .name').allTextContents()
  const data=await p.locator('.scores tbody tr').evaluateAll(rows=>rows.map(r=>({
   slot:+r.dataset.slot,rank:+r.dataset.rank,hero:r.querySelector('strong').textContent,
   hits:+r.cells[2].textContent,kos:+r.cells[3].textContent,damage:r.cells[4].textContent,
   stocks:r.querySelectorAll('.lit').length
  })))
  console.log(count,data)
  assert.equal(data.length,count)
  assert.equal(data[0].rank,1)
  assert.equal(await p.locator('.victor-name').textContent(),data[0].hero)
  assert.equal(await p.locator('.winner-sign .seat-id').textContent(),await p.locator('.scores tbody tr:first-child .seat-id').textContent())
  assert.equal(new Set(data.map(r=>r.slot)).size,count)
  for(const r of data){
   assert.equal(r.hero,names[r.slot])
   assert.equal(r.stocks,(await p.locator('#hp'+r.slot+' .stock').textContent()).split('◆').length-1)
   assert.match(r.damage,/^[0-9]+%$/)
  }
  assert(await p.isHidden('#match'))
  assert(await p.isHidden('#shade'))
  assert(await p.locator('#results').evaluate(root=>[...root.querySelectorAll('.report,.report-actions button,.victor-name,.scores tr')].every(el=>{
    const r=el.getBoundingClientRect()
    return r.x>=0&&r.y>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1
  })))
  await p.screenshot({path:join(folder,'结算'+count+'.jpg'),quality:95})
  if(count===4){
   await p.click('#rematch')
   await p.locator('#match').waitFor()
   await p.keyboard.press('Escape')
   await p.getByRole('button',{name:'返回选人'}).click()
  }else if(touch)await p.tap('#return-lobby')
  else await p.keyboard.press('Escape')
  await p.locator('#lobby').waitFor()
  assert(await p.isHidden('#results'))
  assert.equal(await p.locator('.scores tbody tr').count(),0)
  assert.deepEqual(await p.locator('#players .name').allTextContents(),names)
  assert.deepEqual(errors,[])
  await p.close()
 }
 console.log('Result reports, rematch, keyboard and touch navigation passed.',folder)
}finally{await browser.close()}
