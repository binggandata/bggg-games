import data from '../assets/sfx/bank.pcm'
import {rate,cues} from '../assets/sfx/cues.json'

// The mono bank is interleaved little-endian PCM16. Decode once without
// fetch or MP3 priming so quick shots still line up in the offline build.
export function createSound(){
  let ctx,bus,room,muted=false,shot=0,step=0,lastShot=-2
  const clips={},voices=new Set()
  const vary=(base,amt=.03)=>base*(1+amt*(Math.random()*2-1))
  function unlock(){
    const Device=window.AudioContext||window.webkitAudioContext
    if(!Device)return
    if(!ctx){
      ctx=new Device({latencyHint:'interactive'})
      bus=ctx.createGain()
      const limit=ctx.createDynamicsCompressor()
      limit.threshold.value=-10;limit.knee.value=6;limit.ratio.value=7
      limit.attack.value=.002;limit.release.value=.16
      bus.gain.value=muted?0:.74
      bus.connect(limit).connect(ctx.destination)
      const src=new Int16Array(data.buffer,data.byteOffset,data.length/2)
      for(const [key,[start,length]] of Object.entries(cues)){
        const clip=clips[key]=ctx.createBuffer(1,length,rate)
        const channel=clip.getChannelData(0)
        for(let i=0;i<length;i++)channel[i]=src[start+i]/32768
      }
      room=ctx.createGain();room.gain.value=0;room.connect(bus)
      const bed=ctx.createBufferSource()
      bed.buffer=clips.room;bed.loop=true;bed.connect(room);bed.start()
    }
    if(ctx.state!=='running')ctx.resume().catch(()=>{})
    room.gain.setTargetAtTime(.041,ctx.currentTime,.23)
  }
  function mute(value){
    muted=!!value
    if(bus)bus.gain.setTargetAtTime(muted?0:.74,ctx.currentTime,.012)
  }
  // Decode each short line on first use, on the context the player unlocked
  // with Start. The effects bus ducks only while a line is actually audible.
  const lines=new Map()
  function playLine(key,url,finish){
    if(!ctx||muted)return null
    let active=true,source=null
    function cancel(){
      if(!active)return
      active=false
      if(source){
        source.onended=null
        source.stop()
        source.disconnect()
        bus.gain.setTargetAtTime(muted?0:.74,ctx.currentTime,.065)
      }
      finish()
    }
    if(!lines.has(key)){
      const raw=atob(url.slice(url.indexOf(',')+1))
      const bytes=Uint8Array.from(raw,ch=>ch.charCodeAt(0))
      lines.set(key,ctx.decodeAudioData(bytes.buffer))
    }
    lines.get(key).then(buffer=>{
      if(!active)return
      if(muted||ctx.state!=='running'){cancel();return}
      source=ctx.createBufferSource()
      source.buffer=buffer
      source.connect(ctx.destination)
      source.onended=cancel
      bus.gain.setTargetAtTime(.48,ctx.currentTime,.024)
      source.start()
    }).catch(cancel)
    return cancel
  }
  function cut(group){
    for(const voice of voices){
      if(group&&voice.group!==group)continue
      voice.gain.gain.setTargetAtTime(0,ctx.currentTime,.009)
      voice.src.stop(ctx.currentTime+.04)
    }
  }
  function quiet(){
    if(!ctx)return
    room.gain.setTargetAtTime(0,ctx.currentTime,.06)
    cut();lastShot=-2
  }
  function play(key,volume,pitch=1,pan=0,delay=0,lowpass=0,group='fx'){
    if(!ctx||muted||volume<.003)return
    const src=ctx.createBufferSource(),gain=ctx.createGain()
    src.buffer=clips[key];src.playbackRate.value=pitch
    gain.gain.value=volume;src.connect(gain)
    let node=gain
    if(lowpass){
      const lp=ctx.createBiquadFilter()
      lp.type='lowpass';lp.frequency.value=lowpass;lp.Q.value=.38
      node=node.connect(lp)
    }
    if(pan&&ctx.createStereoPanner){
      const pos=ctx.createStereoPanner()
      pos.pan.value=Math.min(.94,Math.max(-.94,pan));node=node.connect(pos)
    }
    node.connect(bus)
    const voice={src,gain,group}
    voices.add(voice)
    src.onended=()=>{voices.delete(voice);src.disconnect();gain.disconnect();node.disconnect()}
    src.start(ctx.currentTime+delay)
  }
  // Very short, band-limited confirmation chirps live on the radio channel.
  function radio(hz,duration,delay=0,vol=.062){
    const start=ctx.currentTime+delay
    const tone=ctx.createOscillator(),env=ctx.createGain()
    tone.frequency.value=hz
    env.gain.setValueAtTime(0,start)
    env.gain.linearRampToValueAtTime(vol,start+.008)
    env.gain.exponentialRampToValueAtTime(.0001,start+duration)
    tone.connect(env).connect(bus);tone.start(start);tone.stop(start+duration+.01)
    const voice={src:tone,gain:env,group:'ui'}
    voices.add(voice);tone.onended=()=>{voices.delete(voice);tone.disconnect();env.disconnect()}
  }
  function shoot(slot){
    if(!ctx||muted)return
    const interval=ctx.currentTime-lastShot
    const volume=interval<.085?.61:interval<.16?.76:1
    lastShot=ctx.currentTime
    const key=slot===0?'m4'+(shot++%2):slot===1?'buck':'pistol'
    const pitch=vary([1,.97,1.055][slot],.036)
    play(key,[.81,1,.66][slot]*volume,pitch,.047)
    // The direct sound is dry. Reflected sound arrives later in the other ear.
    play('far',.135*volume,pitch*.96,-.47,.039,4300)
    if(slot===0)play('tap',.068*volume,vary(1.46,.17),.74,vary(.116,.22),6450)
  }
  function sound(name,opts={}){
    if(!ctx||muted)return
    const slot=opts.slot||0
    switch(name){
      case 'step': {
        const i=step++%6
        play('boot'+i,opts.run?.29:.205,vary(opts.run?1.08:.96,.06),i%2?.18:-.18)
        break
      }
      case 'land':play('boot2',.33,.8);play('boot5',.18,.9,-.1,.046);break
      case 'reload':
        cut('reload')
        play('reload',.48,[.97,.82,1.34][slot],.2,0,0,'reload')
        if(slot===1)play('rack',.33,1.15,.11,1.45,0,'reload')
        break
      case 'toss':
        play('latch',.28,1.21,-.34)
        play('rack',.15,1.45,-.18,.054,4100)
        break
      case 'pulse':{
        const {d=10,pan=0}=opts
        const gain=1/(1+(d/17)**1.5),delay=d/343
        play('buck',.74*gain,vary(.74),pan,delay,8700)
        play('mech',.9*gain,.52,pan,delay+.014,2400)
        play('metal',.24*gain,.63,pan,delay+.082)
        play('far',.41*gain,.57,-pan*.7,delay+.103,2700)
        break
      }
      case 'switch':cut('reload');play('rack',.29,vary(1.56),.13);break
      case 'cancelReload':cut('reload');break
      case 'ally':case 'enemy':case 'boss':{
        const {d=10,pan=0,blocked=false}=opts
        if(d>46)return
        const scale=(blocked?.19:1)/(1+(d/10)**1.6)
        const cutoff=blocked?1050:Math.max(1950,13200-d*360)
        const pitch=vary(name==='boss'?.91:name==='ally'?1.065:.94,.085)
        const vol=name==='boss'?.71:name==='ally'?.25:.46
        play(name==='boss'?'mech':'far',vol*scale,pitch,pan,d/343,cutoff)
        if(d<9&&name!=='boss')play('m41',.21*scale,pitch,pan,d/343,cutoff)
        break
      }
      case 'helmet':
        play('metal',.46,1.18,0,0,5900);play('tap',.37,.72,0,.033);radio(1890,.32,.013,.033)
        break
      case 'surge':case 'charge':case 'armed':case 'cannon':case 'vent':{
        const {d=12,pan=0,blocked=false}=opts
        const gain=(blocked?.25:1)/(1+(d/30)**1.7)
        if(name==='charge'){
          play('rack',.54*gain,.69,pan)
          for(let i=0;i<3;i++)radio(310+i*95,.32,.12*i,.10*gain)
        }else if(name==='armed'){
          radio(840,.14,0,.14*gain);radio(1070,.17,.14,.14*gain)
        }else if(name==='cannon'){
          play('mech',.91*gain,.57,pan);play('buck',.84*gain,.65,pan,.012)
          play('far',.55*gain,.42,-pan,.086,3400)
        }else if(name==='vent'){
          play('reload',.34*gain,1.8,pan,0,4500)
          play('metal',.31*gain,.87,-pan,.12)
        }else{
          play('boot2',.49*gain,.57,pan);play('rack',.46*gain,.84,pan,.041)
        }
        break
      }
      case 'hit':play('tap',.23,vary(.84,.15));break
      case 'kill':play('metal',.29,.91);play('latch',.14,1.27,.36,.085);break
      case 'hurt':play('boot3',.62,.63,opts.pan||0);play('latch',.29,.61,0,0,2100);break
      case 'gpu':play('rack',.4,1.28);radio(790,.13,.25);radio(1220,.26,.35);break
      case 'inject':play('latch',.24,1.31);radio(648,.15,.03);radio(984,.14,.12);radio(1430,.21,.22);break
      case 'compress':play('rack',.16,.7);radio(1120,.12,.04);radio(665,.15,.14);radio(353,.21,.25);break
      case 'quantize':play('tap',.22,1.43);radio(800,.09,.06);radio(1600,.11,.14);radio(1200,.15,.21);break
      case 'link':play('tap',.22,1.13);radio(620,.14,.03);radio(880,.12,.14);break
      case 'warn':radio(440,.21,.02);radio(325,.21,.18);break
      case 'distilled':play('latch',.29,1.4);radio(790,.13,.02);radio(1185,.22,.14);radio(1580,.18,.27);break
      case 'auth':play('latch',.31,1.05);radio(1160,.22,.07);radio(1160,.17,.20);break
      case 'read':play('tap',.24,1.17);radio(850,.18,.02);break
      case 'heal':play('rack',.23,1.45);radio(970,.17,.2);break
      case 'block':
        play('tap',.28,vary(.7,.1),0,0,4200)
        play('metal',.18,1.48,0,.023,3000)
        break
      case 'power':play('metal',.25,.65);play('rack',.16,1.42);radio(1350,.23,.11);break
      case 'alarm':
        for(let i=0;i<3;i++){radio(535,.45,i*.48,.13);radio(740,.32,i*.48+.15,.10)}
        break
      case 'win':play('rack',.36,1.23);radio(750,.22,.22);radio(995,.45,.38);break
      case 'lose':play('mech',.41,.71,0,0,660);radio(430,.8,.39);break
      case 'click':play('tap',.28,1.27);break
    }
  }
  return {sound,unlock,mute,quiet,shoot,playLine}
}
