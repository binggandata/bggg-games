// node tests/finisherAudio.mjs [optional output directory for local WAVs]
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

const assets = Object.fromEntries(['theme','foley'].map(id =>
  [id, 'data:audio/mpeg;base64,'+readFileSync('assets/'+id+'.mp3').toString('base64')]))
const moduleUrl = 'data:text/javascript;base64,'+readFileSync('src/sound.js').toString('base64')
const browser = await chromium.launch({channel:'chrome'})
try {
  const page = await browser.newPage()
  await page.context().setOffline(true)
  await page.evaluate(data => {window.MEDIA=data}, assets)
  for (const test of ['normal','result','max','quiet','skip','mute','off']) {
    const info = await page.evaluate(async ({moduleUrl,test,record}) => {
      const rate=48000
      const duration=test==='result'?3.2:1.6
      const ctx=new OfflineAudioContext(2,Math.round(rate*duration),rate)
      const pending=[]
      const decode=ctx.decodeAudioData.bind(ctx)
      ctx.decodeAudioData=bytes=>{
        const task=decode(bytes)
        pending.push(task)
        return task
      }
      window.AudioContext=function(){return ctx}
      const sound=await import(moduleUrl+'#'+test)
      sound.mix('music',test==='max'?100:0)
      sound.mix('fx',test==='max'?100:test==='off'?0:test==='quiet'?20:80)
      sound.unlock()
      await Promise.all(pending)
      sound.audioMode('paused')
      const at=(seconds,fn)=>ctx.suspend(seconds).then(()=>{fn();return ctx.resume()})
      const events=[at(.1,()=>sound.finishImpact())]
      if(test==='result'){
        events.push(at(1.45,()=>{sound.audioMode('end');sound.sfx('match-end')}))
      }
      if(test==='skip')events.push(at(.28,()=>sound.stopImpact()))
      if(test==='mute'){
        events.push(at(.28,()=>sound.toggleSound()),at(.56,()=>sound.toggleSound()))
      }
      const [output]=await Promise.all([ctx.startRendering(),...events])
      const l=output.getChannelData(0),r=output.getChannelData(1)
      function rms(a,b){
        let energy=0
        for(let i=Math.round(a*rate);i<Math.round(b*rate);i++)energy+=l[i]*l[i]+r[i]*r[i]
        return Math.sqrt(energy/(2*(b-a)*rate))
      }
      let peak=0
      for(let i=0;i<l.length;i++)peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]))
      let data
      if(record){
        const samples=new Int16Array(2*l.length)
        for(let i=0;i<l.length;i++){
          samples[2*i]=Math.round(l[i]*32767)
          samples[2*i+1]=Math.round(r[i]*32767)
        }
        const bytes=new Uint8Array(samples.buffer)
        let s=''
        for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192))
        data=btoa(s)
      }
      return {peak,rate,attack:rms(.1,.27),body:rms(.27,.55),ring:rms(.64,1.05),
        after:rms(1.3,1.44),interrupted:rms(.38,1.34),ending:duration>2?rms(1.65,2.5):0,data}
    },{moduleUrl,test,record:!!process.argv[2]&&['normal','result'].includes(test)})
    const {data,...measurements}=info
    console.log(test,measurements)
    assert(info.peak<.99)
    if(test==='normal'){
      assert(info.attack>.09 && info.body>.02 && info.ring>.002)
      assert(info.after<.0001)
    }
    if(test==='result')assert(info.ending>.01 && info.after<.0001)
    if(test==='quiet')assert(info.attack>.01 && info.attack<.08)
    if(test==='off')assert.equal(info.peak,0)
    if(test==='skip'||test==='mute')assert(info.attack>.09 && info.interrupted<.0001)
    if(data){
      const pcm=Buffer.from(data,'base64'),header=Buffer.alloc(44)
      header.write('RIFF');header.writeUInt32LE(pcm.length+36,4)
      header.write('WAVEfmt ',8);header.writeUInt32LE(16,16)
      header.writeUInt16LE(1,20);header.writeUInt16LE(2,22)
      header.writeUInt32LE(info.rate,24);header.writeUInt32LE(info.rate*4,28)
      header.writeUInt16LE(4,32);header.writeUInt16LE(16,34)
      header.write('data',36);header.writeUInt32LE(pcm.length,40)
      writeFileSync(join(process.argv[2],test==='normal'?'impact.wav':'impact-end.wav'),Buffer.concat([header,pcm]))
    }
  }
} finally {
  await browser.close()
}
