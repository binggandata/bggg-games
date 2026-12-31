// node tests/listen.mjs [output-directory] [samples]
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

const out=process.argv[2]||tmpdir()
mkdirSync(out,{recursive:true})
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.context().setOffline(true)
 await p.addInitScript(()=>{
  const create=AudioContext.prototype.createDynamicsCompressor
  AudioContext.prototype.createDynamicsCompressor=function(){
   const node=create.call(this),sink=this.createMediaStreamDestination()
   const recorder=new MediaRecorder(sink.stream,{mimeType:'audio/webm'}),chunks=[]
   node.connect(sink)
   recorder.ondataavailable=e=>chunks.push(e.data)
   window.recorded=()=>new Promise((resolve,reject)=>{
    recorder.onerror=e=>reject(e.error)
    recorder.onstop=()=>{
     const reader=new FileReader()
     reader.onerror=()=>reject(reader.error)
     reader.onload=()=>resolve(reader.result.split(',')[1])
     reader.readAsDataURL(new Blob(chunks,{type:recorder.mimeType}))
    }
    recorder.stop()
   })
   recorder.start()
   return node
  }
 })
 await p.goto(new URL('../dist/index.html',import.meta.url).href)
 assert.equal(await p.locator('#players .hero').count(),4)
 if(process.argv[3]==='samples'){
  await p.click('#listen')
  await p.waitForTimeout(600)
  assert.equal(await p.locator('#dialog .title').textContent(),'音效试听')
  assert.equal(await p.locator('.sliders input').count(),2)
  const clips=await p.locator('.audition button').all()
  assert(clips.length===20)
  await p.screenshot({path:join(out,'试听.jpg'),quality:91})
  for(const el of clips){
   await el.click()
   await p.waitForTimeout(1260)
  }
  await p.waitForTimeout(1000)
 }else{
  await p.click('[data-mode="1"]')
  await p.waitForTimeout(380)
  await p.click('#hero1')
  await p.click('.roster [data-pick="1"]')
  assert.equal(await p.locator('#hero1 .name').innerText(),'南宫婉')
  await p.waitForTimeout(620)
  await p.click('#fight')
  await p.waitForFunction(()=>/^1:[0-2]\d$/.test(document.querySelector('#timer b')?.textContent))
  assert.equal(await p.locator('#hud .hp').count(),4)
  assert.equal(await p.locator('#hp1 .id').textContent(),'2P')
  for(const [k,t] of [['k',1800],['Period',2300],['i',950],['k',2000]]){
   await p.keyboard.press(k)
   await p.waitForTimeout(t)
  }
 }
 const audio=Buffer.from(await p.evaluate(()=>window.recorded()),'base64')
 assert.deepEqual(errors,[])
 assert(audio.length>1024,'Missing WebM audio stream')
 const file=join(out,'listen.webm')
 writeFileSync(file,audio)
 console.log(file,audio.length,'bytes')
 await p.close()
}finally{await b.close()}


