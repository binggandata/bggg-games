// Run with: node tests/audio.mjs [optional output directory for PCM recording]
import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const bundle=await build({
  stdin:{resolveDir:process.cwd(),contents:
    "export * from './src/sound.js';export {characters} from './src/sbf/generated/openFighterRegistry.ts'"},
  bundle:true,format:'iife',globalName:'sound',write:false
})
const media=Object.fromEntries(['foley','theme'].map(k=>[k,'data:audio/mpeg;base64,'+readFileSync('assets/'+k+'.mp3').toString('base64')]))
const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required']})
try{
  const p=await browser.newPage()
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.context().setOffline(true)
  await p.evaluate(data=>{window.MEDIA=data},media)
  await p.addScriptTag({content:bundle.outputFiles[0].text})
  const result=await p.evaluate(async()=>{
    const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
    const recorded=[]
    let ctx,decoded=0
    const create=AudioContext.prototype.createDynamicsCompressor
    const decode=AudioContext.prototype.decodeAudioData
    AudioContext.prototype.decodeAudioData=async function(...args){
      const audio=await decode.apply(this,args)
      decoded++
      return audio
    }
    AudioContext.prototype.createDynamicsCompressor=function(){
      const node=create.call(this)
      ctx=this
      const capture=this.createScriptProcessor(1024,2,2)
      capture.onaudioprocess=({inputBuffer:b})=>{
        const l=b.getChannelData(0),r=b.getChannelData(1)
        const data=new Float32Array(2*l.length)
        for(let i=0;i<l.length;i++){data[2*i]=l[i];data[2*i+1]=r[i]}
        recorded.push(data)
      }
      node.connect(capture);capture.connect(this.destination)
      return node
    }
    const {characters,audioMode,updateSound,sfx,mix,toggleSound,toggleMusic}=sound
    mix('music',0)
    sound.unlock()
    for(let i=0;decoded<2&&i<100;i++)await sleep(40)
    if(decoded!==2)throw new Error('Unable to decode local audio assets')
    const crew=[characters[0],characters[1],characters[10],characters[12]]
    const added=['wei','yang','ning','peng'].map(id=>characters.find(c=>c.id===id)||{id})
    const fighters=crew.map((h,slot)=>({slot,position:{x:(slot-1.5)*300},stocks:2,charge:0,moveFrame:0}))
    const cast=(slot,type,extra={})=>sfx(type,{slot,type,position:fighters[slot].position,...extra})
    const tick=(frame,projectiles=[],stage=0)=>updateSound({frame,fighters,projectiles,phase:'playing'},stage)
    const stats=(start=0,end=recorded.length)=>{
      let squares=0,peak=0,L=0,R=0,count=0
      for(const data of recorded.slice(start,end))for(let i=0;i<data.length;i++){
        const a=data[i];squares+=a*a;peak=Math.max(peak,Math.abs(a))
        if(i%2)R+=a*a;else L+=a*a
        count++
      }
      return {rms:Math.sqrt(squares/count),peak,L,R}
    }
    const markers=[]
    for(const caster of characters){
      const first=recorded.length
      sfx('projectile',{caster})
      await sleep(770)
      markers.push(stats(first).rms)
    }
    const techniques=[]
    for(const caster of added){
      const moves=['side-special','up-special','down-special']
      if(!characters.includes(caster))moves.unshift('neutral-special')
      for(const move of moves){
        const first=recorded.length
        const type=move==='neutral-special'?'projectile':'attack-active'
        sfx(type,{type,caster,move})
        await sleep(615)
        techniques.push(stats(first).rms)
      }
    }
    await sleep(950)
    // The old hard pan clamp made the deck edge and a shelf indistinguishable.
    const edge=[]
    for(const x of [660,960,-660,-960]){
      const first=recorded.length
      sfx('pick',{position:{x}})
      await sleep(470)
      const {L,R}=stats(first)
      edge.push(x>0?R/L:L/R)
    }
    await sleep(650)
    audioMode('match',crew)
    const first=recorded.length
    tick(0);cast(0,'projectile',{entityId:91})
    // Record the switch on the audio timeline. A 1024-sample block may span
    // 21, 23 or 43 ms depending on the current output device's sample rate.
    let departing,arriving
    for(let i=1;i<30;i++){
      if(i===10)departing=recorded.length
      if(i===18)arriving=recorded.length
      tick(i,[{id:91,position:{x:i<11?-545:545}}])
      await sleep(17)
    }
    const travel=stats(first,departing)
    const arrival=stats(arriving)
    mix('music',100);mix('fx',100)
    sfx('match-start')
    for(let i=0;i<360;i++){
      if(i===140){audioMode('paused');await sleep(440);audioMode('match',added)}
      if(i===210||i===270||i===330){
        const move=i===210?'down-special':i===270?'side-special':'up-special'
        for(let slot=0;slot<4;slot++)cast(slot,'attack-active',{move})
      }
      for(const f of fighters)f.charge=i<55?i/54:0
      tick(i,[],Math.floor(i/72))
      if(i%66===0)for(let j=0;j<4;j++)cast(j,'attack',{move:'neutral-special'})
      if(i%66===10)for(let j=0;j<4;j++)cast(j,'projectile',{move:'neutral-special'})
      if(i%66===24)for(let j=0;j<4;j++)cast(j,'hit',{damage:14,source:'projectile',velocity:{x:600,y:360}})
      if(i%66===47)cast(3,'shield-hit',{sound:'projectile-reflect'})
      if(i===55)cast(0,'attack-active',{move:'forward-smash'})
      if(i===93)cast(2,'shield-break')
      if(i===132)cast(0,'ko')
      if(i===166)cast(1,'respawn')
      if(i===272)cast(1,'attack-active',{move:'up-special'})
      if(i===308)cast(0,'land',{impactSpeed:1300})
      await sleep(17)
    }
    sfx('match-end')
    audioMode('end')
    await sleep(1260)
    toggleMusic();toggleSound()
    await sleep(1600)
    const muted=stats(-6).rms
    const rate=ctx.sampleRate
    await ctx.close()
    window.bytes=recorded.map(a=>new Uint8Array(a.buffer))
    return {decoded,rate,blocks:recorded.length,markers,techniques,edge,travel,arrival,muted,total:stats()}
  })
  console.log(result)
  if(process.argv[2]){
    const chunks=[]
    for(let i=0;i<result.blocks;i+=100){
      const data=await p.evaluate(start=>btoa(bytes.slice(start,start+100)
        .map(a=>String.fromCharCode(...a)).join('')),i)
      chunks.push(Buffer.from(data,'base64'))
    }
    writeFileSync(join(process.argv[2],'game-'+result.rate+'.f32'),Buffer.concat(chunks))
  }
  assert.deepEqual(errors,[])
  assert.ok([14,18].includes(result.markers.length))
  assert.ok(result.markers.every(rms=>rms>.005))
  assert.equal(result.techniques.length+result.markers.length,30)
  assert.ok(result.techniques.every(rms=>rms>.004))
  const [right,shelfRight,left,shelfLeft]=result.edge
  assert.ok(right>1&&left>1&&shelfRight>right&&shelfLeft>left)
  assert.equal(result.decoded,2)
  assert.ok(result.total.peak<.997&&result.total.rms>.01)
  assert.ok(result.travel.L>result.travel.R&&result.arrival.L<result.arrival.R)
  assert.ok(result.muted<.0001)
}finally{await browser.close()}
