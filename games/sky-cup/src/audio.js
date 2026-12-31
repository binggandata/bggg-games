// Embedded recordings and procedural sources work in local file: builds.
// A single Web Audio graph mixes continuous air and crowd with short physical cues.
import music from './audio/music.js'
import bed from './audio/bed.js'
import cheer from './audio/cheer.js'
import fanfare from './audio/fanfare.js'
import hex from './audio/hex.js'
import aegis from './audio/aegis.js'
import shatter from './audio/shatter.js'
import flight from './audio/flight.js'

const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b))
const rnd=(lo,hi)=>lo+Math.random()*(hi-lo)
const tau=2*Math.PI
const smooth=(p,v,t,k=.05)=>p.setTargetAtTime(v,t,k)
export function createAudio(){
 let ctx,out,buses,score,wind,turn,flutter,sea,focus,wing,enabled=true,failed=false
 let celebration=false,previous='menu',lastCape=0,wasNear=false
 let slipstream,diveBus,bolt,previousNear=0,surging=false,lastDive=-1
 let duckUntil=0,duckLevel=0
 // Duck the field ambience briefly during important cues. The effect
 // returns still follow the user’s mix controls.
 function duck(amount,hold){
  const now=ctx.currentTime
  duckLevel=Math.max(amount,duckLevel*Math.exp(-5*Math.max(0,now-duckUntil)))
  duckUntil=Math.max(duckUntil,now+hold)
 }
 const decoded={},active=new Set(),mix={crowd:.8,effects:.9,wind:.75,music:.52}
 const gain=(n,dst)=>{
  let g=ctx.createGain();g.gain.value=n;g.connect(dst);return g
 }
 // Synthesize textured transients in memory. No running per-frame DSP or external loads.
 function make(duration,sample,peak=1,channels=1){
  let rate=ctx.sampleRate,b=ctx.createBuffer(channels,Math.ceil(duration*rate),rate)
  for(let ch=0;ch<channels;ch++){
   let y=b.getChannelData(ch),m=1e-6
   for(let i=0;i<y.length;i++){
    let t=i/rate
    y[i]=sample(t,t/duration,ch)*Math.min(1,t*400,(duration-t)*70)
    m=Math.max(m,Math.abs(y[i]))
   }
   for(let i=0;i<y.length;i++)y[i]*=peak/m
  }
  return b
 }
 // Difference of two low-pass bands; independent L/R seeds on the wind beds.
 function noise(lo,hi){
  let a=0,b=0,last=-1
  const r=tau/ctx.sampleRate,low=1-Math.exp(-r*lo),high=1-Math.exp(-r*hi)
  return(t,h=hi)=>{
   if(t<last)a=b=0
   last=t
   const v=rnd(-1,1)
   a+=low*(v-a);b+=(h===hi?high:1-Math.exp(-r*h))*(v-b)
   return b-a
  }
 }
 function start(buf,dst,volume=1,pan=0,delay=0,rate=1,loop=false,length=0,wet=0){
  if(!buf)return
  let src=ctx.createBufferSource(),a=gain(volume,dst),p=ctx.createStereoPanner(),t=ctx.currentTime+delay
  p.pan.value=clamp(pan,-1,1);src.buffer=buf;src.loop=loop;src.playbackRate.value=rate;src.connect(p);p.connect(a)
  let duration=length||buf.duration/rate
  if(!loop){
   let end=t+duration,fade=Math.min(.68,duration*.32)
   if(length){a.gain.setValueAtTime(volume,end-fade);a.gain.linearRampToValueAtTime(0,end)}
   let v={a,src,dst};active.add(v);src.onended=()=>active.delete(v) // tracked for scene changes
  }
  src.start(t)
  if(!loop&&length)src.stop(t+duration+.02)
  if(wet&&dst===buses.effects){const send=gain(wet,focus);a.connect(send)}
  return {src,a,p}
 }
 function stopVoices(){
  wasNear=surging=false;lastDive=-1;duckLevel=previousNear=0;duckUntil=0
  for(let {src,a} of active){
   let t=ctx.currentTime
   a.gain.cancelScheduledValues(t);smooth(a.gain,0,t,.017)
   try{src.stop(t+.095)}catch{}
  }
 }
 const cues={}
 function library(){
  for(let i=0;i<3;i++){
   // A trapped air pulse, stitched leather creak, and glove slap.
   let snap=noise(700,3400),low=noise(90,520),pitch=96+9*i
   cues['ball'+i]=make(.29,(t,f)=>(
    .71*Math.sin(tau*(pitch*t+1.7*(1-Math.exp(-t*48))))*Math.exp(-t*28)+
    1.1*low(t)*Math.exp(-t*32)+snap(t)*(.63*Math.exp(-t*103)+.25*Math.exp(-Math.abs(t-.028)*132))))
   let jet=noise(80,770),silk=noise(615,2840)
   cues['pass'+i]=make(.46,(t,f)=>{
    const peak=.245+i*.042,w=Math.exp(-Math.abs(f-peak)*5.2)
    return (jet(t,225+860*w)+silk(t)*.044)*w
   })
   let cloth=noise(90,1700),scratch=noise(700,5100)
   cues['cape'+i]=make(.37,(t,f)=>((cloth(t)+scratch(t)*.13)*
    (.22+.76*Math.pow(Math.max(0,Math.sin(f*23+i+f*f*9)),3))*Math.sin(Math.PI*f)**1.6))
  }
  // Resonating glass, air and short crackles distinguish attacking and
  // defensive spells even when the caster has left the field of view.
  const {sin,cos,exp}=Math,air=noise(380,3800),rumble=noise(52,515)
  cues.charge=make(.73,(t,f)=>{
   const a=tau*t*(186+164*f*f),pulse=.71+.29*cos(tau*(3*t+4*t*t))
   return (air(t,810+2050*f)*1.65+.31*sin(a)+.14*sin(2.045*a)+.08*sin(3.31*a))*
    pulse*(.52+.48*f)*Math.min(1,21*t,(1-f)*10)
  })
  cues.arc=make(.54,(t,f)=>{
   const a=tau*(t*142+32*(1-exp(-21*t)))
   const fizz=air(t,620+4670*exp(-11*t))*(.75+.25*cos(t*249))
   return (2.25*fizz+.48*sin(a)+.21*sin(a*1.495)+.16*sin(a*2.08))*exp(-7*t)
  })
  cues.ward=make(.86,(t,f)=>{
   const rise=tau*(t*439-15*(1-exp(-18*t)))
   return (.64*sin(rise)+.39*sin(rise*1.504)+.21*sin(rise*2.016)+.64*air(t))*
    (1-exp(-25*t))*exp(-5.2*t)
  })
  const shards=Array.from({length:21},(_,i)=>[i?rnd(.015,.231):0,rnd(1060,4480),rnd(14,40)])
  cues.glass=make(.58,t=>{
   let s=.59*air(t)*exp(-11*t)
   for(const [start,hz,damp] of shards){
    const dt=t-start
    if(dt>0)s+=.27*sin(tau*hz*dt)*exp(-dt*damp)*Math.min(1,dt*1040)
   }
   return s
  })
  cues.shock=make(.76,t=>{
   const a=tau*(77*t+16*(1-exp(-11*t)))+.72*sin(53*t)
   return (sin(a)+.34*sin(a*1.49)+2.1*rumble(t)+air(t)*.4)*exp(-6*t)*(.71+.29*cos(t*51))
  })
  // An airy, bowed attack retains a pitched centre at low listening levels.
  cues.horn=make(1.18,(t,f)=>{
   const a=tau*(148*t-.27*(1-exp(-32*t)))+.046*sin(t*31)
   const bloom=1-exp(-38*t)
   return (sin(a)+.56*sin(2*a)+.38*bloom*sin(3*a)+.15*sin(5*a)+
    .27*sin(1.008*a)+.27*rumble(t))*bloom*exp(-3.7*t)
  })
  cues.drum=make(.66,t=>{
   const a=tau*(62*t+1.83*(1-exp(-46*t)))
   return (sin(a)+.32*sin(1.54*a)+rumble(t)*2.65)*exp(-9*t)+air(t)*exp(-62*t)
  })
  let dust=noise(320,2900)
  cues.bell=make(1.37,t=>{
   let strike=.21*dust(t)*Math.exp(-t*85)
   for(const [p,v,d] of [[1,1,3.7],[2.019,.34,4.4],[3.1,.21,5.8],[4.74,.09,6.7],[6.08,.05,8]])strike+=v*Math.sin(tau*604*p*t)*Math.exp(-t*d)
   return strike
  })
  let breath=noise(640,3900),phase=0
  cues.whistle=make(.64,(t,f)=>{
   let n=breath(t),r=1-Math.exp(-t*90)
   phase+=tau/ctx.sampleRate*(1630+125*r-93*f+31*Math.sin(tau*t*16)+16*n)
   return (.34*n+Math.sin(phase)+.45*Math.sin(phase*1.052))*Math.pow(Math.sin(Math.PI*f),.5)*(.8+.2*Math.sin(tau*42*t))
  })
 }
 function init(){
  ctx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'})
  out=gain(enabled?.92:0,ctx.destination)
  let comp=ctx.createDynamicsCompressor()
  comp.threshold.value=-10;comp.ratio.value=6;comp.knee.value=8;comp.attack.value=.004;comp.release.value=.18;comp.connect(out)
  let sum=gain(1.13,comp)
  buses=Object.fromEntries(Object.entries(mix).map(([key,v])=>[key,gain(v,sum)]))
  // Three early reflections from the stands and a darker, diffuse tail.
  // Scale the noise energy with sample rate, leaving the direct sound clear.
  const ir=ctx.createConvolver(),diffuse=noise(145,5500)
  ir.normalize=false
  const tail=make(1.42,(t,f)=>t<.036?0:diffuse(t,5200/(1+2*t))*Math.exp(-4.55*t)*Math.min(1,(t-.036)*45),
   .027*Math.sqrt(48000/ctx.sampleRate),2)
  for(let ch=0;ch<2;ch++){
   const x=tail.getChannelData(ch)
   for(const [time,level] of [[.047,.21],[.085,.145],[.157,.094]])x[Math.round((time+.009*ch)*ctx.sampleRate)]+=level
  }
  ir.buffer=tail;ir.connect(buses.effects);focus=ir
  library()
  let breeze=noise(63,470),hiss=noise(355,2000),flap=noise(180,1150)
  wind=start(make(3.73,(t,f,ch)=>breeze(t)*(.91+.09*Math.sin(t*5+ch)),1,2),buses.wind,0,0,0,1,true)
  turn=start(make(2.93,t=>hiss(t),1,2),buses.wind,0,0,0,1,true)
  flutter=start(make(1.31,t=>flap(t)*(.18+.82*Math.pow(Math.max(0,Math.cos(t*47+Math.sin(t*11))),2)),1,2),buses.wind,0,0,0,1,true)
  // Feather beats speed up as the tiny flying target comes within reach.
  const feathers=noise(470,3250)
  wing=start(make(.92,t=>feathers(t)*(.10+.90*Math.pow(Math.max(0,Math.sin(t*105+1.6*Math.sin(t*19))),4)),1),buses.effects,0,0,0,1,true)
  // A pitched, turbulent fly-by and a softer, wider broom wake. These stay
  // connected while silent so panning never has to restart an approaching bolt.
  const spark=noise(450,3100),eddy=noise(86,775),wash=noise(178,1570)
  bolt=start(make(1.75,(t,f)=>{
   const a=tau*252*t+.41*Math.sin(tau*12*t)
   return .12*Math.sin(a)+.08*Math.sin(a*1.5)+2*eddy(t)+spark(t)*(.41+.24*Math.cos(110*t))
  }),buses.effects,0,0,0,1,true)
  slipstream=start(make(2.3,(t,f,ch)=>{
   const a=tau*(171*t+.73*Math.sin(7*t+ch))
   return (wash(t)+.041*Math.sin(a)+.018*Math.sin(1.501*a))*(.75+.25*Math.cos(16*t+ch))
  },1,2),buses.wind,0,0,0,1,true)
  score=gain(0,buses.music)
  sea=gain(0,buses.crowd);diveBus=gain(1,buses.wind)
  for(let [key,str] of Object.entries({bed,cheer,fanfare,hex,aegis,shatter,flight,music})){
   if(!str)continue
   const arr=Uint8Array.fromBase64?.(str)??Uint8Array.from(atob(str),s=>s.charCodeAt(0))
   ctx.decodeAudioData(arr.buffer).then(b=>{
    if(key==='bed'){
     // Fold the end back into the beginning to remove MP3 padding and clicks.
     let n=Math.floor(.65*b.sampleRate),frames=b.length-n
     let loop=ctx.createBuffer(b.numberOfChannels,frames,b.sampleRate)
     for(let ch=0;ch<b.numberOfChannels;ch++){
      let x=b.getChannelData(ch),y=loop.getChannelData(ch);y.set(x.subarray(n))
      for(let i=0;i<n;i++){let a=i/n*Math.PI*.5;y[frames-n+i]=x[frames+i]*Math.cos(a)+x[i]*Math.sin(a)}
     }
     start(loop,sea,.9,0,0,1,true);start(loop,sea,.3,-.28,.68,.89,true)
    }else{
     decoded[key]=b
     // The 16-bar score is continuous across possessions. Preserve its beat
     // while riding under the warning, flight and goal sounds.
     if(key==='music')start(b,score,1,0,0,1,true)
    }
   }).catch(()=>{})
  }
 }
 function unlock(){
  if(failed)return
  try{if(!ctx)init();if(ctx.state!=='running')ctx.resume().catch(()=>{})}catch{failed=true}
 }
 function setEnabled(v){
  enabled=!!v
  if(ctx&&out){out.gain.cancelScheduledValues(ctx.currentTime);smooth(out.gain,enabled?.92:0,ctx.currentTime,.005);if(!enabled)stopVoices()}
 }
 function setMix(m){
  for(let k of Object.keys(mix))if(Number.isFinite(m[k])){
   mix[k]=clamp(m[k])
   if(buses)smooth(buses[k].gain,mix[k],ctx.currentTime,.035)
  }
 }
 function play(name,pan=0){
  if(!ctx||!enabled||!buses)return
  if(previous!=='playing'){out.gain.cancelScheduledValues(ctx.currentTime);smooth(out.gain,.92,ctx.currentTime,.008)}
  celebration=['win','champion','lose'].includes(name)
  const clip=(id,vol,rate=1,delay=0,p=pan,wet=.28,length=0)=>
   start(cues[id]||decoded[id],buses.effects,vol,p,delay,rate,false,length,wet)
  const ball=(v,r=1,d=0)=>clip('ball'+(Math.random()*3|0),v,r*rnd(.95,1.03),d)
  const rush=(v,r=1,d=0)=>clip('pass'+(Math.random()*3|0),v,r*rnd(.94,1.06),d)
  const crowd=(v,len)=>start(decoded.cheer,buses.crowd,v,0,.016,rnd(.9,1.04),false,len)
  switch(name){
   case 'music':start(decoded.music,buses.music,1,0,0,1,false,2.5);break
   case 'crowd':crowd(1.19,1.5);break
   case 'wind':start(decoded.flight||cues.pass1,buses.wind,.36,.28,0,.92,false,1.21);start(cues.cape1,buses.wind,.13,-.45,.18);break
   case 'select':clip('cape1',.13,1.43);clip('bell',.034,1.35,.025);break
   case 'start':
    stopVoices();duck(.34,.24);clip('drum',.38,.98);clip('whistle',.091,.93,.053,0,.64)
    clip('horn',.095,1,.01,-.23,.62);clip('horn',.075,1.5,.11,.31,.62);rush(.215,.84,.17);break
   case 'pass':ball(.42,1.09);rush(.33,1.22,.018);break
   case 'receive':ball(.59,.92);clip('cape0',.15,1.57,.016);break
   case 'shoot':ball(.64,.86);rush(.53,.74,.009);rush(.18,1.34,.065);break
   case 'hit':ball(.67,.71);clip('cape2',.26,.92);rush(.25,.86,.024);ball(.207,.56,.089);break
   case 'steal':ball(.58,.96);rush(.26,1.3);clip('cape1',.31,1.19,.061);break
   case 'block':ball(.58,.78);ball(.32,.63,.105);crowd(.75,1.35);break
   case 'miss':rush(.31,.71);clip('cape2',.21,.75,.073);break
   case 'threat':
    duck(.55,.47);clip('drum',.38,.95);clip('drum',.29,.78,.195)
    clip('horn',.183,.83,0,pan,.63);clip('horn',.162,.74,.167,pan,.61);break
   case 'save':
    duck(.48,.32);ball(.64,.79);clip('cape0',.25,.87,.016)
    clip('horn',.145,1.33,.11,-.19,.55);clip('horn',.122,2,.22,.24,.55)
    crowd(1.17,1.47);break
   case 'goal':
    duck(.46,.38);crowd(1.35,1.84);clip('drum',.38,.87)
    clip('horn',.16,1,.03,-.22,.55);clip('horn',.13,1.5,.08,.26,.55)
    clip('bell',.086,.98,.021,-.16,.59);clip('bell',.061,1.47,.136,.21,.59);break
   case 'warning':
    duck(.39,.51);clip('charge',.179,.98,0,pan,.62)
    clip('horn',.101,.92,0,pan,.62);break
   case 'cast':
    duck(.55,.23);clip('hex',.61,rnd(.99,1.09),0,pan,.44,1.61)
    clip('arc',decoded.hex?.19:.47,1.06);rush(.216,1.46);clip('glass',.071,1.13,.084,pan+.22,.51);break
   case 'enemyCast':
    duck(.35,.19);clip('hex',.43,rnd(.71,.79),0,pan,.66,1.14)
    clip('arc',decoded.hex?.145:.355,.63);rush(.179,.91);break
   case 'ward':
    duck(.46,.37);clip('aegis',.417,1,0,0,.48,1.73)
    rush(.196,.75);clip('ward',decoded.aegis?.086:.235,1,.006,0,.74)
    clip('bell',.033,1.46,.136,.39,.67);break
   case 'parry':
    duck(.63,.25);ball(.414,1.14);clip('shatter',.60,.97,0,pan,.43,1.41)
    clip('glass',decoded.shatter?.127:.31,.91,.008,pan-.38,.48)
    clip('glass',decoded.shatter?.082:.19,1.19,.056,pan+.38,.57);clip('ward',.084,1.34);break
   case 'stun':
    duck(.45,.22);ball(.42,.86);clip('shock',.219,1.61);clip('glass',.137,.66,.032)
    clip('shatter',.324,.73,.018,pan,.53,.91);break
   case 'hurt':
    duck(.59,.29);ball(.48,.73);clip('shock',.41,.91);clip('cape0',.212,.7,.019)
    clip('drum',.213,.86,.048);break
   case 'chase':
    duck(.48,.33);rush(.22,1.37)
    ;[1,1.49,1.995].forEach((r,i)=>clip('bell',.084,r,.084*i,(i-1)*.42,.62))
    clip('ward',.071,1.32,.058,.13,.73);break
   case 'catch':crowd(1.35,2.48);ball(.38,1.17);[1,1.259,1.5,2].forEach((r,i)=>clip('bell',.098,r,.088*i));break
   case 'win':case 'champion':clip('fanfare',.66,1,.03,0,0);if(name==='champion')crowd(.8,4.5);break
   case 'lose':clip('whistle',.068,.91,0);clip('whistle',.058,.88,.53);break
  }
 }
 function update({dt=1/60,state,phase,speed=8,bank=0,distance=12,near=false,wingPan=0,
   boosting=false,turning=false,projectilePan=0,projectileNear=0}){
  if(!ctx||!buses)return
  const now=ctx.currentTime,on=state==='playing',chase=on&&phase==='chase'
  if(previous!==state){
   if(state==='menu'||(previous==='playing'&&!on&&!celebration))stopVoices()
   // Gently remove the convolution tail on pause, preserve the end-of-match fanfare.
   if(!on&&!celebration){out.gain.cancelScheduledValues(now);smooth(out.gain,0,now,.004)}
   else if(on){out.gain.cancelScheduledValues(now);smooth(out.gain,enabled?.92:0,now,.01)}
  }
  previous=state
  const v=on?clamp((Number(speed)||0)/22):0,b=clamp((Number(bank)||0),-1,1)
  const g=on?(phase==='result'?.46:phase==='shot'?.58:1):0
  const q=on?clamp(projectileNear):0
  const doppler=clamp((q-previousNear)/Math.max(.008,dt),-4,4)
  previousNear=q
  // Leave the tail at the last audible side when a spell misses the player.
  if(q>0)smooth(bolt.p.pan,.95*clamp(projectilePan,-1,1),now,.022)
  smooth(bolt.a.gain,.405*q*q,now,on?(q>0?.026:.071):.005)
  smooth(bolt.src.playbackRate,.93+q*.12+doppler*.104,now,.058)
  const dodge=clamp(mix.effects/.9)*Math.max(q*.41,duckLevel*Math.exp(-5*Math.max(0,now-duckUntil)))
  const bedLevel=g*(1-dodge),attack=on?(dodge>.14?.026:.11):.005
  const tension=chase?1.08:phase==='defend'?.97:.77+.13*v
  smooth(score.gain,bedLevel*tension,now,!on?.009:dodge>.14?.038:.26)
  smooth(sea.gain,bedLevel*(.95+.16*Math.sin(now*1.43)+.1*Math.cos(now*2.72)),now,attack)
  smooth(wind.a.gain,bedLevel*(.05+v*.071),now,attack)
  smooth(wind.src.playbackRate,.79+v*.55,now,.16)
  smooth(turn.a.gain,bedLevel*(.011+.034*v+.033*Math.abs(b)),now,attack)
  smooth(turn.p.pan,b*-.52,now)
  smooth(flutter.a.gain,bedLevel*(.027+.029*v),now,attack)
  smooth(flutter.src.playbackRate,.83+.48*v,now)
  // A distinct onset on boost or reversal, then a sustained wake whose
  // pitch and position follow the rider. A short cooldown avoids retriggers.
  smooth(diveBus.gain,1-.68*dodge,now,attack)
  const surge=on&&enabled&&(boosting||turning)
  if(surge&&!surging&&now-lastDive>.53){
   lastDive=now
   const pass=start(decoded.flight||cues.pass1,diveBus,turning?.38:.46,-.61*b,0,
    turning?1.24:.98,false,turning?1.08:1.54)
   pass.p.pan.setValueAtTime(-.61*b,now)
   pass.p.pan.linearRampToValueAtTime(.53*b,now+.49)
  }
  surging=surge
  smooth(slipstream.a.gain,bedLevel*(surge?.17:.034*v*Math.abs(b)),now,on?(surge?.09:.17):.005)
  smooth(slipstream.src.playbackRate,.68+.47*v+(surge?.23:0),now,.13)
  smooth(slipstream.p.pan,-b*.49,now,.08)
  let close=chase?clamp(1-(Number(distance)||0)/18):0
  smooth(wing.a.gain,chase?.026+.074*close:0,now,on?.07:.005)
  smooth(wing.src.playbackRate,.84+close*.55,now,.12)
  smooth(wing.p.pan,.65*wingPan,now,.08)
  if(enabled&&chase&&near&&!wasNear)start(cues.bell,buses.effects,.061,0,0,1.77)
  wasNear=chase&&near
  if(on&&Math.abs(b)>.49&&now>lastCape&&enabled){
   lastCape=now+rnd(.48,.93)
   start(cues['cape'+(Math.random()*3|0)],buses.wind,.114,b*-.6,0,rnd(.88,1.36))
  }
 }
 return {unlock,play,setMix,setEnabled,update}
}
