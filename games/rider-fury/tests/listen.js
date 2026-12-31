// Record the actual Web Audio master of a local race without touching speakers or the microphone.
import {chromium} from 'playwright-core'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
const out=process.argv[2]||'/tmp/rider-race.wav'
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const p=await browser.newPage({viewport:{width:1024,height:600}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(()=>{
    const connect=AudioNode.prototype.connect
    AudioNode.prototype.connect=function(dest,...args){
      if(dest===this.context.destination){
        const ctx=this.context
        if(!window.recorder){
          const tap=window.recorder=ctx.createScriptProcessor(2048,2,2),chunks=[]
          connect.call(tap,dest)
          tap.onaudioprocess=e=>{
            const l=e.inputBuffer.getChannelData(0),r=e.inputBuffer.getChannelData(1)
            const data=new Float32Array(l.length*2)
            for(let i=0;i<l.length;i++){data[2*i]=l[i];data[2*i+1]=r[i]}
            chunks.push(data)
          }
          window.capture=()=>({rate:ctx.sampleRate,frames:chunks.map(a=>btoa(String.fromCharCode(...new Uint8Array(a.buffer))))})
        }
        return connect.call(this,window.recorder,...args)
      }
      return connect.call(this,dest,...args)
    }
  })
  await p.goto(process.argv[3]?new URL('file://'+process.argv[3]).href:new URL('../狂飙骑士.html',import.meta.url).href)
  const click=k=>p.click('[data-do='+k+']')
  if(process.argv[4]){await click('garage');await p.click('[data-choice="'+process.argv[4]+'"]');await click('equip')}
  await click('tracks')
  await click('start')
  await p.keyboard.down('w')
  await p.waitForFunction(()=>document.querySelector('#countdown').innerText==='GO!')
  const wait=ms=>p.waitForTimeout(ms)
  await wait(645);await p.keyboard.press('l')
  await wait(610);await p.keyboard.press('f')
  await wait(510);await p.keyboard.down('j')
  await wait(3400);await p.keyboard.up('j')
  await p.keyboard.down('k');await wait(2100);await p.keyboard.up('k')
  await wait(1700);await p.keyboard.down('s');await wait(1170)
  await click('pause');await wait(600)
  assert.deepEqual(errors,[])
  const {frames,rate}=await p.evaluate(()=>capture())
  const raw=Buffer.concat(frames.map(t=>Buffer.from(t,'base64')))
  const result=spawnSync('ffmpeg',['-loglevel','error','-y','-f','f32le','-ac','2','-ar',String(rate),'-i','pipe:0','-c:a','pcm_f32le',out],{input:raw})
  assert.equal(result.status,0)
  const samples=new Float32Array(raw.buffer,raw.byteOffset,raw.byteLength/4)
  let max=0,tail=0,sum=0,diff=0
  for(let i=0;i<samples.length;i+=2){
    const l=samples[i],r=samples[i+1]
    max=Math.max(max,Math.abs(l),Math.abs(r));sum+=l*l+r*r;diff+=Math.abs(l-r)
    if(i>samples.length-rate*.35)tail=Math.max(tail,Math.abs(l),Math.abs(r))
  }
  console.log({seconds:samples.length/(2*rate),max,tail,rms:Math.sqrt(sum/samples.length),width:diff*2/samples.length})
  assert.ok(sum>0&&max<1&&tail<.01&&diff*2/samples.length>.005)
}finally{await browser.close()}
