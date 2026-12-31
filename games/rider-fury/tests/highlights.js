// Capture actual offline gameplay at a fixed simulation step. Requires Chrome and ffmpeg.
import {chromium} from 'playwright-core'
import {spawn,spawnSync} from 'node:child_process'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'
import assert from 'node:assert/strict'
const stunts=process.argv.includes('--stunts')
const browser=await chromium.launch({channel:'chrome',headless:true})
const tmp=mkdtempSync(join(tmpdir(),'rider-'))
const footage=join(tmp,'visual.mp4'),recording=join(tmp,'race.f32')
const pipe=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate','25','-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-preset','veryfast','-crf','22','-pix_fmt','yuv420p','-movflags','+faststart',footage],{stdio:['pipe','inherit','inherit']})
const ended=once(pipe,'close')
try{
  const p=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(()=>{
    let cb,now=0
    performance.now=()=>now
    // The same game mix, scheduled against the virtual frame clock. No desktop capture.
    window.AudioContext=class extends OfflineAudioContext {
      constructor(){
        super(2,48000*60,48000)
        Object.defineProperty(this,'currentTime',{get:()=>now/1000})
        window.audioContext=this
      }
      resume(){return Promise.resolve()}
    }
    const cuts=[]
    window.mark=(frames)=>cuts.push({start:now/1000+.04,frames})
    window.mix=async()=>{
      const rendered=await window.audioContext.startRendering()
      const left=rendered.getChannelData(0),right=rendered.getChannelData(1),blocks=[]
      for(const {start,frames} of cuts){
        const begin=Math.round(start*48000),count=frames*1920
        for(let j=0;j<count;j+=1920){
          const block=new Float32Array(3840)
          for(let i=0;i<1920;i++){
            const idx=j+i,t=begin+idx
            const fade=Math.min(1,idx/420,(count-idx)/870)
            block[i*2]=left[t]*fade
            block[i*2+1]=right[t]*fade
          }
          blocks.push(btoa(String.fromCharCode(...new Uint8Array(block.buffer))))
        }
      }
      return blocks
    }
    window.requestAnimationFrame=f=>{cb=f;return 1}
    window.step=ms=>{for(let t=0;t<ms;t+=40)cb(now+=Math.min(40,ms-t))}
  })
  await p.goto(new URL('../狂飙骑士.html',import.meta.url).href)
  await p.addStyleTag({content:'*{transition:none!important}'})
  const click=action=>p.evaluate(a=>document.querySelector('[data-do='+a+']').click(),action)
  const step=ms=>p.evaluate(n=>step(n),ms)
  const start=async(id,wp)=>{
    if(id){
      await p.keyboard.up('w');await p.keyboard.up('j')
      await click('pause');await click('leave')
    }
    await click('tracks')
    await p.evaluate(i=>document.querySelectorAll('[data-choice]')[i].click(),id)
    await click('start')
    await step(3040)
    await p.keyboard.down('w')
    await p.keyboard.press('Digit'+wp)
  }
  const mark=n=>p.evaluate(k=>window.mark(k),n)
  const capture=async frames=>{
    for(let f=0;f<frames;f++){
      await step(40)
      const bytes=await p.screenshot({type:'jpeg',quality:94})
      if(!pipe.stdin.write(bytes))await once(pipe.stdin,'drain')
    }
    console.log('captured',frames,await p.locator('#notice').textContent())
  }
  if(stunts){
    // PORTIMÃO: fly through a ring, pick up a shield and drift through T1.
    await start(0,1)
    const key=p.keyboard
    await key.down('j');await step(2360)
    await mark(188)
    await capture(54)
    assert.equal(await p.getAttribute('#power','data-kind'),'trick')
    await key.press('x');await capture(54)
    await key.press('x');await capture(26)
    await key.down('d');await key.down('s');await capture(18)
    await key.up('s');await capture(3);await key.up('d')
    await capture(33)
    // MISANO: alternate between two maps, clip a peel and tackle a hairpin.
    await start(3,1)
    await key.down('j');await key.down('k')
    await step(3080);await key.press('x');await step(1400)
    await key.up('k');await key.up('j');await key.press('v')
    await mark(188)
    await capture(34);await key.press('v')
    await key.down('a');await key.down('s');await capture(20)
    await key.up('s');await key.up('a');await capture(61)
    await key.down('d');await key.down('s');await capture(41)
    await key.up('s');await key.up('d');await capture(32)
  }else{
    await start(0,4);await mark(88)
    await capture(17);await p.keyboard.press('l');await capture(17)
    await p.keyboard.press('f');await capture(5)
    assert.match(await p.innerText('#weapon'),/烈焰锁链/)
    await p.keyboard.down('j');await capture(49)
    await start(1,1);await step(410);await mark(56);await capture(56)
    await start(2,4);await step(485);await mark(51);await p.keyboard.press('j');await capture(51)
    await start(3,1);await p.keyboard.down('j')
    for(let n=0;n<320;n++){
      await step(40)
      if((await p.locator('#time').innerText())>'0:07.10')break
    }
    await mark(85);await capture(85)
  }
  const samples=await p.evaluate(()=>window.mix())
  assert.equal(samples.length,stunts?376:280)
  writeFileSync(recording,Buffer.concat(samples.map(chunk=>Buffer.from(chunk,'base64'))))
  assert.deepEqual(errors,[])
}finally{
  pipe.stdin.end()
  await browser.close()
}
assert.equal((await ended)[0],0)
const result=spawnSync('ffmpeg',['-v','error','-y','-i',footage,'-f','f32le','-ar','48000','-ac','2','-i',recording,'-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart',stunts?'飞跃与急弯.mp4':'混战实录.mp4'],{stdio:'inherit'})
assert.equal(result.status,0)
rmSync(tmp,{recursive:true})
process.exit(0)
