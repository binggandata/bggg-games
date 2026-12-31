// node tests/preview.mjs [screenshot-directory]
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

const out=process.argv[2]||mkdtempSync(join(tmpdir(),'cloud-duel-preview-'))
mkdirSync(out,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required']})
try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,150))})
 await p.context().setOffline(true)
 await p.goto(new URL('../dist/index.html',import.meta.url).href)
 await p.evaluate(()=>document.fonts.ready)
 assert.equal(await p.locator('#credit').textContent(),'@饼干哥哥 出品')
 assert(await p.locator('#cookie').evaluate(img=>img.naturalWidth>0))
 assert.deepEqual(await p.locator('.hero .name').allTextContents(),['韩立','魏无涯','至阳上人','合欢老魔'])
 await p.waitForTimeout(600)
 await p.screenshot({path:join(out,'选人.jpg'),quality:94})
 await p.click('#fight')
 await p.waitForFunction(()=>/^1:[0-2]\d$/.test(document.querySelector('#timer b')?.textContent))
 assert.equal(await p.locator('#hud .hp').count(),4)
 await p.keyboard.press('k')
 await p.waitForTimeout(380)
 await p.screenshot({path:join(out,'天南.jpg'),quality:94})
 console.log(out,await p.locator('#hud').innerText())
 assert.deepEqual(errors,[])
}finally{await b.close()}

