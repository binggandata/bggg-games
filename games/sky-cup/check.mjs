import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
const p=await browser.newPage({viewport:{width:1920,height:1080}})
p.on('pageerror',console.error);p.on('console',m=>console.log(m.text().slice(0,300)))
await p.goto(pathToFileURL(process.cwd()+'/index.html').toString())
const shot=async name=>{await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));return p.screenshot({path:name+'.png'})}
await shot('预览');await p.keyboard.press('ArrowRight');await shot('罗恩');await p.keyboard.press('ArrowRight');await shot('赫敏');await p.keyboard.press('ArrowRight');await p.keyboard.press('Enter')
await p.waitForTimeout(1100);await shot('比赛');console.log(await p.locator('#game').innerText())
}finally{await browser.close()}
