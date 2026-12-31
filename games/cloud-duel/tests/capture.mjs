// Capture a real offline session, with the whole viewport and Web Audio mix.
// node tests/capture.mjs [output directory] [mentor|finale]
import {chromium} from 'playwright-core'
import {mkdirSync,mkdtempSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
const variant=process.argv[3]
const file=variant==='mentor'?'新手修炼.mp4':variant==='finale'?'最后一击-全程.mp4':'四人混战实录.mp4'
const folder=process.argv[2]||tmpdir()
mkdirSync(folder,{recursive:true})
const temp=mkdtempSync(join(tmpdir(),'cloud-duel-film-'))
const b=await chromium.launch({channel:'chrome',args:['--window-size=1440,960','--autoplay-policy=no-user-gesture-required']})
const captures=[]
let startTime
try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 await p.context().setOffline(true)
 p.on('pageerror',err=>console.error(err))
 await p.addInitScript(()=>{
   const create=AudioContext.prototype.createDynamicsCompressor
   AudioContext.prototype.createDynamicsCompressor=function(){
     const node=create.call(this),sink=this.createMediaStreamDestination()
     node.connect(sink)
     const rec=new MediaRecorder(sink.stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:160000}),chunks=[]
     rec.ondataavailable=e=>chunks.push(e.data)
     window.captureDone=()=>new Promise((resolve,reject)=>{
      rec.onerror=e=>reject(e.error)
      rec.onstop=()=>{
       sink.stream.getTracks().forEach(t=>t.stop())
       const fr=new FileReader()
       fr.onload=()=>resolve(fr.result.split(',')[1])
       fr.readAsDataURL(new Blob(chunks,{type:rec.mimeType}))
      }
      rec.stop()
     })
     window.captureStart=Date.now()/1000
     rec.start()
     return node
   }
 })
 await p.goto(new URL('../dist/index.html',import.meta.url).href)
 await p.evaluate(()=>document.fonts.ready)
 const cdp=await p.context().newCDPSession(p)
 cdp.on('Page.screencastFrame',({data,metadata,sessionId})=>{
  cdp.send('Page.screencastFrameAck',{sessionId}).catch(()=>{})
  const name='f'+String(captures.length).padStart(5,'0')+'.jpg'
  writeFileSync(join(temp,name),Buffer.from(data,'base64'))
  captures.push({name,time:metadata.timestamp})
 })
 await cdp.send('Emulation.setVisibleSize',{width:1280,height:720})
 await cdp.send('Page.startScreencast',{format:'jpeg',quality:92,maxWidth:1280,maxHeight:720,everyNthFrame:1})
 const wait=ms=>p.waitForTimeout(ms)
 async function press(actions,time=55,after=0){
   const keys=actions.split(' ')
   for(const k of keys)await p.keyboard.down(k)
   await wait(time)
   for(const k of keys)await p.keyboard.up(k)
   if(after)await wait(after)
 }
 if(variant==='mentor'){
   await p.click('[data-mode="2"]')
   await p.mouse.move(1265,699)
   await wait(1450)
   await p.click('#fight')
   await p.mouse.move(1265,699)
   const lesson=async id=>{
     await p.locator('#mentor[data-lesson="'+id+'"]').waitFor({timeout:6500})
     await wait(1140)
   }
   await lesson('move');await press('d',450)
   await lesson('jump');await press('w',155,165);await press('w')
   await lesson('drop');await press('s',120)
   await lesson('jab');await press('j')
   await lesson('bolt');await press('k')
   await lesson('dash');await press('d k',175)
   await lesson('ward');await press('s k',145)
   await lesson('guard');await press('l',650)
   await lesson('throw');await press('u',130,140);await press('d')
   await lesson('rise');await press('d i',880)
   await lesson('ready');await p.click('#practice-fight')
   await p.mouse.move(1265,699)
   await wait(2470)
   await press('k',100,1430)
   await press('s k',110,1200)
 }else if(variant==='finale'){
   await p.click('[data-mode="1"]')
   await p.waitForTimeout(540)
   await p.click('[data-count="2"]')
   await p.mouse.move(1275,711)
   await p.waitForTimeout(1300)
   await p.click('#fight')
   await p.mouse.move(1275,711)
   await p.waitForFunction(()=>/^1:30/.test(document.querySelector('#timer b')?.textContent))
   await p.evaluate(()=>{
    const timer=setInterval(()=>{
      if(!document.querySelector('#finale').hidden||!document.querySelector('#results').hidden){clearInterval(timer);return}
      for(const code of ['KeyK','ArrowDown'])for(const ev of ['keydown','keyup'])dispatchEvent(new KeyboardEvent(ev,{code}))
    },680)
   })
   await p.waitForSelector('#finale:not([hidden]),#results:not([hidden])',{timeout:30000})
   assert(await p.isVisible('#finale'))
   console.log('replay starts',Date.now()/1000-captures[1].time)
   await p.waitForSelector('#results')
   await p.waitForTimeout(3500)
 }else{
   await p.click('[data-level="1"]')
   await p.waitForTimeout(540)
   await p.click('[data-stage="1"]')
   await p.mouse.move(1275,711)
   await p.waitForTimeout(1300)
   await p.click('#fight')
   await p.mouse.move(1275,711)
   await p.waitForFunction(()=>/^1:30/.test(document.querySelector('#timer b')?.textContent))
   await wait(2310)
   await press('k',70,510)
   await press('d k',95,505)
   await press('s k',120,580)
   await press('w',124,160)
   await press('i',75,590)
   await press('k',70,770)
   await press('l',650,65)
   await press('a j',455,730)
   await press('d',300,70)
   await press('j',85,255)
   await press('k',75,720)
   await press('w d',130,145)
   await press('k',97,773)
   await press('s k',94,640)
   await press('a k',100,715)
   await press('i',79,700)
   await press('k',80,1300)
 }
 await cdp.send('Page.stopScreencast')
 startTime=await p.evaluate(()=>window.captureStart)
 writeFileSync(join(temp,'a.webm'),Buffer.from(await p.evaluate(()=>window.captureDone()),'base64'))
 console.log(temp,captures.length,'frames',await p.locator('.num').allTextContents())
 await p.close()
}finally{await b.close()}
assert(captures.length>180)
// Before a viewport resize settles, Chrome may emit one frame at the old size.
captures.shift()
const start=captures[0].time
const duration=captures.at(-1).time-start
const timeline=captures.map(({name,time},j)=>"file '"+name+"'\noption framerate 1000\nduration "+Math.max(.001,(captures[j+1]?.time??(time+1/60))-time).toFixed(5)).join('\n')
writeFileSync(join(temp,'frames.txt'),timeline+'\n')
console.log('Duration',duration,'audio sync',startTime-start)
execFileSync('ffmpeg',['-v','error','-y','-f','concat','-safe','0','-i','frames.txt','-itsoffset',String(startTime-start),'-i','a.webm','-vf','scale=1280:720,setsar=1,fps=60,fade=t=out:st='+(duration-.42)+':d=0.42','-af','afade=t=out:st='+(duration-.57)+':d=0.57','-c:v','libx264','-preset','veryfast','-pix_fmt','yuv420p','-crf','18','-c:a','aac','-b:a','192k','-movflags','+faststart',join(temp,'preview.mp4')],{cwd:temp})
const {copyFileSync,rmSync}=await import('node:fs')
copyFileSync(join(temp,'preview.mp4'),join(folder,file))
rmSync(temp,{recursive:true,force:true})
