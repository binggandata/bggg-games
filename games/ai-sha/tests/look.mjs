import {chromium} from 'playwright-core'
import {mkdirSync} from 'node:fs'
mkdirSync('checks',{recursive:true})
const b=await chromium.launch({channel:'chrome'})
const p=await b.newPage()
p.on('console',m=>console.log(m.text().slice(0,100)))
p.on('pageerror',e=>console.log(e))
p.setDefaultTimeout(3500)
for(const pair of process.argv.slice(2)){
 const [width,height]=pair.split('x').map(Number)
 await p.setViewportSize({width,height})
 await p.goto(new URL('../dist/index.html',import.meta.url).href)
 await p.evaluate(()=>document.fonts.ready)
 const shot=async suffix=>{await p.waitForTimeout(400);await p.screenshot({path:'checks/'+pair+suffix+'.jpg',quality:93})}
 await shot('')
 if(process.env.BATTLE){
  await p.click('[data-act=start]')
  await shot('play')
  await p.click('[data-act="card"][data-id="2"]')
  await shot('scan')
 }
}
await b.close()
