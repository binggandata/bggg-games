// Browser-rendered regression test of the production Web Audio module.
// node audio-check.mjs [output.wav] [sample-rate]  (Chrome required; ffmpeg adds LUFS and true peak.)
// No game HTML, external server, microphone, installed audio device or human input.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {fileURLToPath} from 'node:url'
import {writeFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'

const output=process.argv[2] || '/tmp/quidditch-audio.wav'
const sampleRate=Number(process.argv[3]||48000)
if(!Number.isInteger(sampleRate)||sampleRate<8000||sampleRate>96000)throw Error('Invalid sample rate')
const testBuild=await build({
  absWorkingDir:fileURLToPath(new URL('.',import.meta.url)),
  entryPoints:['src/audio.js'],bundle:true,write:false,format:'iife',
  globalName:'AudioUnderTest',platform:'browser'
})
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
try{
  const tab=await browser.newPage()
  tab.on('pageerror',error=>errors.push(error.message))
  await tab.addScriptTag({content:testBuild.outputFiles[0].text})
  const run=await tab.evaluate(async rate=>{
    // Drive the same AudioNodes and processor as the live app. A fixed noise seed and
    // render-quantum suspensions prevent timing drift under a loaded graphics driver.
    const step=1024, duration=22.5, tail=5.72
    const frame=t=>Math.round(t*rate/step)*step
    const end=frame(duration+tail)
    let ctx,seed=0x517cc102
    Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
    const loads=[]
    window.AudioContext=class extends OfflineAudioContext{
      constructor(){super(2,end,rate);ctx=this}
      decodeAudioData(...args){
        const promise=super.decodeAudioData(...args)
        loads.push(promise)
        return promise
      }
      // unlock() runs once before startRendering. Actual resumes are issued below.
      resume(){return this.state==='suspended'&&!this.currentTime?Promise.resolve():super.resume()}
    }
    const api=window.AudioUnderTest.createAudio()
    api.unlock()
    const decoded=await Promise.all(loads)
    if(!ctx||loads.length<8)throw Error('Missing audio graph or embedded samples')
    api.setMix({crowd:.8,effects:.9,wind:.75,music:.52})
    const timeline=[
      // seconds, label, event, state, phase, pan
      [0,'开场','start','playing','attack'],
      [.69,'飞行',null,'playing','attack'],
      [1.13,'扫帚加速',null,'playing','attack'],
      [2.17,'蓄力预警','warning','playing','attack',.74],
      [2.91,'敌方魔咒','enemyCast','playing','attack',.67],
      [3.38,'开启护盾','ward','playing','attack'],
      [3.86,'护盾格挡','parry','playing','attack',-.19],
      [4.51,'传球','pass','playing','pass',-.57],
      [4.82,'接球','receive','playing','attack',-.49],
      [5.22,'射门','shoot','playing','shot',.27],
      [5.72,'对方扑救','block','playing','result'],
      [6.66,'敌方魔咒','enemyCast','playing','attack',-.68],
      [7.25,'中咒','hurt','playing','attack'],
      [7.72,'对方抢断','hit','playing','defend'],
      [8.24,'对方临门','threat','playing','defend',-.19],
      [8.99,'我方扑救','save','playing','result',-.17],
      [10.00,'施放震荡咒','cast','playing','defend'],
      [10.49,'击晕对手','stun','playing','defend',-.31],
      [11.00,'抢回球权','steal','playing','attack'],
      [11.48,'急转掠过',null,'playing','attack'],
      [12.06,'反击传球','pass','playing','pass',.62],
      [12.39,'反击接球','receive','playing','attack',.51],
      [12.82,'反击射门','shoot','playing','shot',-.24],
      [13.33,'进球','goal','playing','result'],
      [14.65,'飞贼追逐','chase','playing','chase'],
      [15.51,'俯冲',null,'playing','chase'],
      [17.46,'飞贼接近',null,'playing','chase'],
      [17.98,'捕获','catch','playing','result'],
      [19.14,'夺冠','champion','overlay','result'],
      // These diagnostics are rendered and checked but excluded from the WAV.
      [duration,'静音前触发','ward','playing','attack'],
      [duration+.16,'关闭声音','mute','playing','attack'],
      [duration+.34,'静音检测','parry','playing','result'],
      [duration+1.01,'恢复声音','unmute','playing','attack'],
      [duration+1.31,'暂停前触发','goal','playing','result'],
      [duration+1.73,'暂停过渡',null,'overlay','result'],
      [duration+1.93,'暂停检测',null,'overlay','result'],
      [duration+2.50,'继续飞行','receive','playing','attack'],
      [duration+2.94,'关闭环境声','solo','playing','attack'],
      [duration+3.46,'左侧魔咒',null,'playing','attack'],
      [duration+4.12,'右侧魔咒',null,'playing','attack'],
      [duration+4.79,'关闭音轨','fade','playing','attack'],
      [duration+5.19,'全轨静音检测',null,'playing','attack'],
      [duration+5.46,'配乐独奏','musicOnly','playing','attack']
    ].map(([t,label,event,state,phase,pan=0])=>({at:frame(t),label,event,state,phase,pan}))
    // Silence checks alone could pass when an effect disappears but wind is playing.
    // Require each audible cue to start a source, including each of the sampled layers.
    const nativeStart=AudioBufferSourceNode.prototype.start
    let voices=0
    const sampleStarts=new Set()
    AudioBufferSourceNode.prototype.start=function(...args){
      voices++
      if(decoded.includes(this.buffer))sampleStarts.add(this.buffer)
      return nativeStart.apply(this,args)
    }
    const events=new Map(timeline.map(e=>[e.at,e]))
    let active
    // Arrange each suspension before starting the next chunk. No wall-clock sleeps.
    function tick(at){
      const e=events.get(at),t=at/rate
      if(e){
        active=e
        if(e.event==='mute'||e.event==='unmute')api.setEnabled(e.event==='unmute')
        else if(e.event==='solo')api.setMix({crowd:0,wind:0,music:0})
        else if(e.event==='musicOnly')api.setMix({music:.72})
        else if(e.event==='fade')api.setMix({effects:0})
        else if(e.event){
          const before=voices
          api.play(e.event,e.pan)
          const expected=e.label==='静音检测'?0:({block:3,goal:6,catch:6,champion:2,cast:4,enemyCast:3,ward:4,parry:5,hurt:4,stun:4,threat:4,save:5}[e.event]||1)
          if(voices-before<expected||(!expected&&voices!==before))throw Error(e.label+' unexpected source count')
        }
      }
      const {phase,state}=active
      const chase=phase==='chase',elapsed=t-14.65
      const boosting=t>=1.13&&t<1.87||t>=15.51&&t<16.65
      const turning=t>=11.48&&t<11.91
      const first=t>=2.91&&t<3.86,second=t>=6.66&&t<7.25
      const solo=t>=duration+3.46
      const projectileNear=first?(t-2.91)/.95:second?(t-6.66)/.59:solo?1:0
      const projectilePan=first?.91-1.68*projectileNear:second?-.76:active.label==='左侧魔咒'?-1:1
      api.update({dt:step/rate,state,phase,speed:boosting?26:chase?18:9+5*Math.sin(t*2)**2,
        bank:Math.sin(t*3.1)*.79,distance:chase?Math.max(2,14-elapsed*4):18,
        boosting,turning,projectileNear,projectilePan,
        near:chase&&elapsed>2.8,wingPan:Math.sin(elapsed*3.6),seconds:105-t})
    }
    tick(0)
    let stop=ctx.suspend(step/rate)
    const rendered=ctx.startRendering()
    for(let n=step;n<end;n+=step){
      await stop
      tick(n)
      if(n+step<end)stop=ctx.suspend((n+step)/rate)
      await ctx.resume()
    }
    const audio=await rendered
    // The crowd bed uses its own overlap loop; the other six decoded clips
    // must actually reach a source, including the boost/turn recording.
    if(sampleStarts.size<6)throw Error('A recorded sample was decoded but never played')
    const left=audio.getChannelData(0),right=audio.getChannelData(1)
    const bytes=new Uint8Array(new Int16Array(end*2).buffer)
    const pcm=new DataView(bytes.buffer)
    let over=0,peak=0
    for(let n=0;n<end;n++)for(let c=0;c<2;c++){
      const v=c?right[n]:left[n]
      if(!Number.isFinite(v))throw Error('Non-finite sample at '+n)
      if(Math.abs(v)>=1)over++
      peak=Math.max(peak,Math.abs(v))
      pcm.setInt16(n*4+c*2,Math.max(-32768,Math.min(32767,Math.round(v*32767))),true)
    }
    const chunks=[]
    for(let i=0;i<bytes.length;i+=16384)chunks.push(String.fromCharCode(...bytes.subarray(i,i+16384)))
    return {bytes:btoa(chunks.join('')),end,timeline,rate,peak,over,stop:frame(duration)}
  },sampleRate)
  const {rate,timeline,end}=run,data=Buffer.from(run.bytes,'base64')
  const db=v=>v?+(20*Math.log10(v)).toFixed(2):'-∞'
  const segments=timeline.map(({label,at},n)=>{
    const until=timeline[n+1]?.at??end
    let peak=0,sum=0,left=0,right=0
    for(let i=at*4;i<until*4;i+=2){
      const v=data.readInt16LE(i)/32768
      peak=Math.max(peak,Math.abs(v));sum+=v*v
      if(i>(at+rate*.12)*4){if(i%4)right+=v*v;else left+=v*v}
    }
    const rms=Math.sqrt(sum/(until-at)/2)
    if((label==='左侧魔咒'&&left<right*9)||(label==='右侧魔咒'&&right<left*9))
      errors.push(label+' failed stereo separation')
    if(label.endsWith('检测')&&peak>.001)errors.push(label+' residual exceeded -60 dBFS')
    if(!label.endsWith('检测')&&!['关闭声音','暂停过渡','关闭音轨'].includes(label)&&rms<.0005)
      errors.push(label+' unexpectedly silent')
    return {event:label,seconds:+((until-at)/rate).toFixed(3),peak_dBFS:db(peak),rms_dBFS:db(rms)}
  })
  console.table(segments)
  // Exclude the diagnostic mute/pause tail and ease out the final room reflections.
  const preview=data.subarray(0,run.stop*4),fade=Math.round(.15*rate)
  for(let n=0;n<fade;n++)for(let c=0;c<2;c++){
    const i=preview.length-(n+1)*4+c*2
    preview.writeInt16LE(Math.round(preview.readInt16LE(i)*n/fade),i)
  }
  const header=Buffer.alloc(44)
  header.write('RIFF');header.writeUInt32LE(36+preview.length,4);header.write('WAVEfmt ',8)
  header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(2,22)
  header.writeUInt32LE(rate,24);header.writeUInt32LE(rate*4,28);header.writeUInt16LE(4,32);header.writeUInt16LE(16,34)
  header.write('data',36);header.writeUInt32LE(preview.length,40)
  writeFileSync(output,Buffer.concat([header,preview]))
  const loud=spawnSync('ffmpeg',['-hide_banner','-i',output,'-af','ebur128=peak=true','-f','null','-'],{encoding:'utf8'})
  const summary=loud.stderr?.split('Summary:').at(-1)
  const silence=!errors.some(e=>e.includes('residual'))
  console.log({output,sampleRate:rate,duration:run.stop/rate,peak_dBFS:db(run.peak),clippedSamples:run.over,
    integrated_LUFS:summary?.match(/I:\s*([-\d.]+) LUFS/)?.[1],truePeak_dBTP:summary?.match(/Peak:\s*([-\d.]+) dBFS/)?.[1],
    silence,errors})
  if(errors.length||run.over||!run.peak)process.exitCode=1
}finally{await browser.close()}
