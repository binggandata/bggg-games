// Local audio graph. Only the first interaction unlocks Web Audio on mobile.
// Music, short combat cues and room reflections have independent gain stages.
let ac, bus, bed, duck, room, noise, samples, impactBus, impact
let active=true, music=true, field='menu', players=[], frame=-1, stage=0, nextWind=0
const charges=new Map(), projectiles=new Map(), recent=new Map()
const bursts=[]
const gains={menu:.18,match:.248,paused:.062,end:.105}
export const volumes={music:60,fx:80}
export const soundEnabled=()=>active
export const musicEnabled=()=>music
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x))
// Spread the full deck and the two outer shelves across the stereo field.
// The soft curve leaves the opposite ear audible even at the blast line.
const pan=x=>.94*Math.tanh((x||0)/1050)
const jitter=amount=>1+(Math.random()*2-1)*amount
const smooth=(param,value,time=.022)=>param.setTargetAtTime(value,ac.currentTime,time)

export function mix(channel,value){
  volumes[channel]=clamp(value,0,100)
  if(channel==='music')music=value>0
  else active=value>0
  level()
}
export function toggleSound(){active=!active;if(active&&!volumes.fx)volumes.fx=80;level()}
export function toggleMusic(){music=!music;if(music&&!volumes.music)volumes.music=60;level()}
function level(){
  if(!ac)return
  if(!active||field!=='match'||document.hidden)stopCharging()
  if(!active||document.hidden)stopImpact()
  const effects=active&&!document.hidden?volumes.fx*.0085:0
  smooth(bus.gain,effects*(field==='paused'?.32:1))
  smooth(impactBus.gain,effects)
  smooth(bed.gain,music&&!document.hidden?gains[field]*volumes.music/60:0,document.hidden?.02:.12)
}
export function audioMode(v,roster){
  if(v!==field&&v!=='paused')stopImpact()
  if(roster)players=roster
  if(v==='menu'||(v==='match'&&field!=='match')){
    frame=-1;recent.clear();bursts.length=0;projectiles.clear()
  }
  field=v
  level()
}
document.addEventListener('visibilitychange',level)
const decode=k=>ac.decodeAudioData(Uint8Array.from(atob(MEDIA[k].split(',')[1]),s=>s.charCodeAt(0)).buffer)
function gain(value,to){
  const node=ac.createGain()
  node.gain.value=value
  node.connect(to)
  return node
}
function stereo(x,to){
  const p=ac.createStereoPanner?.()
  if(!p)return to
  p.pan.value=x
  p.connect(to)
  return p
}
export function unlock(){
  if(!window.AudioContext)return
  if(!ac){
    ac=new AudioContext({latencyHint:'interactive'})
    const limiter=ac.createDynamicsCompressor()
    limiter.threshold.value=-10;limiter.knee.value=8;limiter.ratio.value=7
    limiter.attack.value=.0015;limiter.release.value=.13
    limiter.connect(ac.destination)
    const clean=ac.createBiquadFilter()
    clean.type='highpass';clean.frequency.value=37;clean.Q.value=-2
    clean.connect(limiter)
    bus=gain(0,clean)
    // The freeze-frame sting shares the FX slider and limiter but stays clear
    // while ordinary combat sounds are attenuated in pause mode.
    impactBus=gain(0,clean)
    duck=gain(1,limiter)
    bed=gain(0,duck)
    // A small, dark stereo early-reflection field shared by all effects.
    room=ac.createBiquadFilter()
    room.type='highpass';room.frequency.value=360
    const soften=ac.createBiquadFilter()
    soften.type='lowpass';soften.frequency.value=3900
    room.connect(soften)
    for(const [time,side,vol] of [[.039,-.53,.13],[.068,.59,.104],[.117,-.24,.067],[.187,.38,.041]]){
      const echo=ac.createDelay(.25)
      echo.delayTime.value=time
      soften.connect(echo);echo.connect(gain(vol,stereo(side,bus)))
    }
    noise=ac.createBuffer(1,ac.sampleRate*3,ac.sampleRate)
    const d=noise.getChannelData(0)
    for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
    level()
    decode('foley').then(b=>{samples=b}).catch(()=>{})
    decode('theme').then(b=>{
      const track=ac.createBufferSource()
      track.buffer=b;track.loop=true;track.loopEnd=Math.min(48,b.duration)
      track.connect(bed);track.start()
    }).catch(()=>{})
  }
  if(ac.state==='suspended'||ac.state==='interrupted')ac.resume().catch(()=>{})
}
function makeSpace(strength,hold){
  if(!music||field!=='match')return
  const g=duck.gain,t=ac.currentTime
  if(g.cancelAndHoldAtTime)g.cancelAndHoldAtTime(t)
  else g.cancelScheduledValues(t)
  g.setTargetAtTime(strength,t,.012)
  g.setTargetAtTime(1,t+hold,.125)
}

// Attack positions and peaks measured on assets/foley.mp3. The onset of
// the flame is advanced to align its swell with the projectile's flight.
const cuts=[
  [.05,1.03,3.05], [2.472,.85,1.4], [3.99,1.2,7.6],
  [5.999,.58,1.22], [7.951,1.33,2.4], [10.15,1.34,4.4]
]
// One position and loudness envelope per event. All layers, including the
// synthesized attack transient, share the same pan when a weapon travels.
function voice(x,scale=1,wet=1,to=bus){
  const now=ac.currentTime, out=stereo(pan(x),to)
  const input=gain(scale,out)
  if(wet)input.connect(gain(wet,room))
  function cue(n,rate=1,volume=1,dt=0){
    if(!samples)return
    const [offset,len,nominal]=cuts[n]
    const s=ac.createBufferSource(), amp=gain(0,input),t=now+dt
    s.buffer=samples;s.playbackRate.value=rate
    amp.gain.linearRampToValueAtTime(0,t)
    amp.gain.linearRampToValueAtTime(nominal*volume,t+.003)
    amp.gain.setValueAtTime(nominal*volume,t+len*.55/rate)
    amp.gain.linearRampToValueAtTime(0,t+len/rate)
    s.connect(amp);s.start(t,offset,len)
  }
  function tone(from,to,len,volume,wave='sine',dt=0,rise=.006){
    const t=now+dt,amp=gain(0,input),air=wave==='air'
    const s=air?ac.createBufferSource():ac.createOscillator()
    const node=air?ac.createBiquadFilter():s
    if(air){
      s.buffer=noise;s.loop=true;node.type='bandpass';node.Q.value=.88
      s.connect(node)
    }else s.type=wave
    node.frequency.setValueAtTime(from,t)
    node.frequency.exponentialRampToValueAtTime(to,t+len)
    amp.gain.setValueAtTime(0,t)
    amp.gain.linearRampToValueAtTime(volume,t+rise)
    amp.gain.exponentialRampToValueAtTime(.00003,t+len)
    node.connect(amp)
    if(air)s.start(t,Math.random()*noise.duration)
    else s.start(t)
    s.stop(t+len+.01)
  }
  function pluck(f,v=.12,dt=0){
    tone(f*1.009,f,.84,v,'sine',dt)
    tone(f*2.002,f*2,.33,v*.37,'sine',dt+.002)
    tone(f*3.014,f*3,.15,v*.17,'sine',dt+.004)
  }
  function rush(from,to,len,vol,rise=.02,dt=0){
    tone(from,to,len,vol,'air',dt,rise)
  }
  return {cue,tone,pluck,rush,pan:out.pan}
}

// Recurring timbres connect the four techniques of each fighter. A frost
// chime has a short glassy tail; a temple bell rings at inharmonic intervals.
function frost({tone,rush},f,dt=0,volume=.058){
  rush(3580,1710,.15,.104,.004,dt)
  tone(f*1.018,f,.67,volume,'sine',dt)
  tone(f*2.42,f*2.36,.21,volume*.31,'sine',dt+.006)
}
function bell({tone},f,volume=.106,dt=0){
  for(const [ratio,gain,len] of [[1,1,1.26],[2.69,.4,.77],[4.12,.21,.42],[5.43,.13,.28]]){
    tone(f*ratio*1.009,f*ratio,len,gain*volume,'sine',dt,.003)
  }
}
function venom({rush,tone},dt=0){
  rush(640,3370,.54,.205,.086,dt)
  rush(2800,840,.45,.102,.042,dt+.165)
  tone(314,98,.38,.098,'triangle',dt,.022)
}
function sword({cue,rush},rate,dt=0,vol=.68){
  rush(3220*rate,405,.22,.32*vol,.013,dt)
  cue(0,rate,vol,dt)
}
function spell(id,v){
  const {cue,tone,pluck,rush}=v
  switch(id){
    case 'wei':
      venom(v);cue(5,.73,.54);tone(158,330,.34,.053,'sine',.059)
      break
    case 'yang':
      sword(v,.78);sword(v,1.2,.064,.52)
      pluck(523,.088,.029);tone(174,81,.28,.097)
      break
    case 'ning':
      cue(2,1.23,.74);rush(390,1520,.5,.24,.074)
      frost(v,1175);frost(v,1760,.084,.043);frost(v,1568,.14,.031)
      break
    case 'peng':
      bell(v,294,.084);rush(485,1620,.41,.18,.042)
      // Wooden beads knock in succession as the bracelet begins to turn.
      for(const [i,f] of [356,460,315,399].entries()){
        tone(f,f*.76,.098,.138-i*.016,'sine',i*.068,.002)
        rush(1580,680,.056,.16,.002,i*.068)
      }
      break
    case 'han':
      rush(2900,460,.35,.24);cue(0,.877,.93);cue(0,1.31,.53,.053)
      tone(1425,1320,.32,.049,'sine',.013)
      break
    case 'dan':
      cue(2,1.48,.72);rush(920,1930,.38,.15)
      for(let j=0;j<3;j++)tone(260+j*55,176,.32,.035,'triangle',j*.045)
      break
    case 'wan':
      rush(720,210,.38,.32);cue(1,1.22,.85);cue(0,.658,.72);cue(0,.88,.46,.117)
      break
    case 'zhu':
      cue(1,1.58,.76);pluck(523,.105);cue(0,1.05,.45,.046);rush(1950,670,.2,.22)
      break
    case 'le':
      cue(1,1.07,.8);cue(5,1.35,.59);pluck(880,.068,.12)
      tone(660,1318,.36,.05,'sine',0,.082)
      break
    case 'yin':
      cue(5,1.4,.88);pluck(659,.105);pluck(784,.061,.076);rush(2800,700,.29,.12)
      break
    case 'bi':
      cue(0,.65,.94);cue(2,1.28,.78);pluck(440,.092);pluck(1175,.048,.074)
      break
    case 'zhong':
      cue(0,.65,.65)
      ;[293,440,587].forEach((f,i)=>pluck(f,.096,i*.055))
      break
    case 'staff':
      cue(4,1.11,.7);rush(440,145,.52,.37);rush(940,410,.28,.16,.038,.079)
      break
    case 'tian':
      cue(3,.78,.73);cue(1,1.67,.61)
      tone(202,53,.32,.18);rush(1770,525,.16,.21)
      break
    case 'lu':
      cue(5,.84,.78);tone(440,147,.52,.06,'triangle')
      pluck(294,.08);rush(1175,3250,.38,.08,.072)
      break
    case 'fang':
      cue(4,.72,.58);tone(186,60,.62,.086,'triangle');cue(5,.74,.75,.046)
      break
    case 'long':
      cue(4,1.44,.73);cue(1,1.65,.45);cue(3,1.45,.38,.071)
      rush(2700,495,.19,.28,.01)
      break
    default:
      cue(5,.83,.82);tone(390,108,.52,.083,'triangle')
      pluck(440,.089,.1);pluck(523,.067,.173)
  }
}

// Tone colors on special startup, in harmony with the score's D minor scale.
const keys={han:587,dan:294,wan:440,zhu:523,le:659,yin:784,bi:392,zhong:587,
  staff:196,tian:147,lu:349,fang:147,long:220,he:262,wei:175,yang:523,ning:1175,peng:294}
function swing(h,e,v){
  const {rush,cue,tone,pluck}=v
  const f=keys[h?.id]||440
  if(e.type==='attack'){
    if(e.move?.endsWith('-special')){
      const index=['neutral-special','side-special','up-special','down-special'].indexOf(e.move)
      const duration=clamp((h?.arts?.[index]?.startup||9)/60,.06,.27)
      rush(280,1580,duration+.09,.091,duration*.77)
      tone(f/1.5,f,duration+.07,.037,'sine',0,duration*.6)
    }else if(e.sound==='swing-heavy')rush(195,790,.33,.12,.12)
    return
  }
  switch(e.move){
    case 'up-special':
      cue(5,1.4,.7);rush(290,1810,.42,.27,.068)
      if(h?.id==='wei')rush(1140,3520,.5,.185,.13)
      else if(h?.id==='yang')sword(v,1.21,.026,.58)
      else if(h?.id==='ning'){frost(v,880);frost(v,1319,.076,.041)}
      else if(h?.id==='peng')bell(v,440,.074,.042)
      else if(h?.id==='han')cue(4,1.82,.52)
      else tone(f*.5,f,.33,.049,'sine',0,.07)
      break
    case 'down-special':
      if(h?.id==='wei'){
        venom(v);rush(1750,197,.82,.26,.14);cue(5,.67,.64,.074)
      }else if(h?.id==='yang'){
        sword(v,.78,0,.61);sword(v,.92,.064,.56);sword(v,.57,.119,.84)
        cue(3,.82,.55,.119);tone(188,61,.34,.148,'sine',.122)
      }else if(h?.id==='ning'){
        rush(295,1730,.43,.29,.073);cue(2,.92,.89)
        frost(v,1760);frost(v,1175,.051);frost(v,880,.135)
        tone(284,113,.54,.073,'triangle',.112)
      }else if(h?.id==='peng'){
        bell(v,220,.125);bell(v,440,.062,.078);cue(3,.83,.47)
        rush(1240,215,.6,.165,.079)
      }else if(h?.pic===6||h?.pic===7){cue(4,1.04,.89);tone(122,55,.38,.17)}
      else if(h?.pic===8||h?.pic===11||h?.pic===2){
        cue(5,.88,.74);pluck(f,.084);pluck(f*.749,.057,.139)
      }else{
        cue(2,.92,.92);pluck(f,.098);tone(f*.5,f*.5,.71,.083,'sine',.02,.064)
      }
      break
    case 'side-special':
      if(h?.id==='wei'){venom(v);rush(1370,240,.34,.32,.024)}
      else if(h?.id==='yang'){sword(v,.91);rush(970,145,.31,.27,.043)}
      else if(h?.id==='ning'){rush(2650,330,.33,.26,.037);frost(v,1319,.03);cue(2,1.42,.61)}
      else if(h?.id==='peng'){cue(3,.87,.72);bell(v,196,.078);tone(170,63,.27,.142)}
      else if(h?.id==='han'){cue(4,1.56,.71);cue(0,1.29,.52);rush(4240,360,.19,.23)}
      else if(h?.pic===1||h?.pic===3){cue(1,1.49,.68);rush(990,260,.3,.29)}
      else{rush(2060,395,.35,.34,.067);cue(5,1.61,.42)}
      break
    default:{
      const heavy=e.move?.includes('smash')
      rush((heavy?1230:2340)*jitter(.17),310,heavy?.37:.21,heavy?.42:.27,heavy?.047:.024)
      if(heavy)tone(233,81,.31,.124)
    }
  }
}

function contact(h,e,v){
  const {cue,tone,rush,pluck}=v
  const strong=e.sound==='hit-heavy'||e.damage>=14
  const force=clamp((e.damage||7)/13,.35,1.2)
  const speed=Math.hypot(e.velocity?.x||0,e.velocity?.y||0)
  const pitch=jitter(.072)
  // Transient, body and after-ring react separately to damage and launch speed.
  cue(3,pitch*(1.28-force*.34),.48+.36*force)
  tone(148+force*38,57,.26,.092+.135*force)
  rush(2800,480,.12,.16+.15*force,.004)
  if(e.source==='projectile'){
    if(h?.id==='wei')rush(2640,715,.38,.182,.039,.028)
    else if(h?.id==='ning')frost(v,1568,.035,.042)
    else if(h?.id==='peng')bell(v,349,.057,.024)
    else if(h?.id==='han'||h?.id==='bi'||h?.id==='yang')cue(0,1.16,.38,.028)
    else if(h?.id==='wan'||h?.id==='zhu'||h?.id==='le')cue(1,1.73,.4)
    else pluck(keys[h?.id]||392,.047,.027)
  }
  if(strong||speed>1020){
    cue(4,1.42,.44,.012)
    rush(560,123,.5,.27,.089,.032)
    makeSpace(.65,.102)
  }
}

// Per-fighter retrigger protection keeps two simultaneous casts on opposite
// sides audible. Crowd attenuation and a short rolling budget protect impacts.
const priorities={
  'attack':0,'attack-active':1,jump:0,land:0,dodge:1,ledge:1,grab:2,
  projectile:2,hit:2,throw:2,'shield-hit':2,clank:2,'shield-break':3,
  ko:3,respawn:2,'match-start':3,'match-end':3,'sudden-death':3,countdown:3,pick:2
}
export function sfx(type,e={}){
  if(!active||!ac||document.hidden||priorities[type]===undefined)return
  if(type==='attack-active'&&e.move==='neutral-special')return
  if(type==='attack'&&!e.move?.match(/(?:special|smash)$/))return
  if(type==='land'&&e.impactSpeed<220&&!e.wavedash)return
  const now=ac.currentTime,inMatch=field==='match'
  const key=type+':'+(e.slot??'')
  const gap=type==='hit'?.065:type==='land'?.125:.037
  if(now-(recent.get(key)??-1)<gap)return
  recent.set(key,now)
  while(bursts.length&&now-bursts[0]>.1)bursts.shift()
  const priority=priorities[type]
  if(inMatch&&bursts.length>=[3,5,9,13][priority]&&priority<3)return
  const attenuation=inMatch?1/(1+bursts.length*(priority===3?.24:.43)):1
  if(inMatch)bursts.push(now)
  const scale=attenuation*(inMatch&&players.length>2&&priority<2?.82:1)
  const h=e.caster||players[e.slot]
  const v=voice(e.position?.x,scale,stage===4?1.3:stage===1?.64:1)
  const {cue,tone,pluck,rush}=v
  switch(type){
    case 'pick':pluck(587,.072);pluck(880,.042,.053);break
    case 'countdown':pluck(e.value===1?440:293,.125);tone(158,71,.26,.17);break
    case 'match-start':cue(4,1.24,.77);pluck(440,.145);pluck(587,.129,.123);break
    case 'match-end':case 'sudden-death':
      ;(type==='match-end'?[293.66,440,523.25,587.33,880]:[220,147,293.66])
        .forEach((hz,i)=>pluck(hz,.157,.13+i*.123))
      cue(2,.8,.82,.23);break
    case 'jump':
      rush(320,1440,.29,.19,.051)
      if(e.sound==='double-jump')pluck(587,.044,.021)
      break
    case 'land':
      if(e.wavedash)rush(1760,338,.38,.19)
      else{
        const weight=clamp((e.impactSpeed||520)/800,.24,1)
        cue(3,stage===3?.84:1.18,weight*.34)
        rush(740,156,.155,.15*weight,.008)
        if(stage===4)cue(2,1.36,.27*weight)
      }
      break
    case 'ledge':cue(3,1.74,.25);rush(814,391,.15,.115);break
    case 'grab':cue(3,1.46,.42);tone(284,118,.19,.105);break
    case 'dodge':rush(2140,346,.29,.22,.052);cue(5,1.77,.39);break
    case 'attack':case 'attack-active':swing(h,e,v);break
    case 'projectile':
      spell(h?.id,v)
      if(v.pan&&e.entityId!=null)projectiles.set(e.entityId,{pan:v.pan,until:now+1.6})
      break
    case 'hit':case 'throw':contact(h,e,v);break
    case 'shield-hit':case 'clank':
      cue(2,1.08*jitter(.05),.87);cue(0,.65,.59);pluck(660,.066)
      if(e.sound==='projectile-reflect'){
        if(h?.id==='peng')bell(v,587,.076,.04)
        rush(485,1690,.33,.18,.042);pluck(880,.099,.065)
      }
      break
    case 'shield-break':
      cue(2,.84,.94);cue(3,.77,.79);cue(0,1.23,.79,.063)
      tone(740,138,.37,.086);makeSpace(.58,.105);break
    case 'ko':
      cue(4,.87,.97);cue(1,1.17,.59);tone(119,39,.77,.31);rush(1470,195,.69,.22,.063)
      if(e.sound==='final-ko')cue(0,.55,.53,.148)
      makeSpace(.47,.195);break
    case 'respawn':
      cue(5,1.16,.52);pluck(392,.061);pluck(587,.047,.112);break
  }
}

// All layers run on the audio clock. Skipping the cinematic fades this
// instance only, including still-scheduled chimes, without touching results.
export function stopImpact(){
  if(!impact)return
  smooth(impact.gain,0,.006)
  impact=null
}

export function finishImpact(){
  if(!ac||!active||document.hidden)return
  stopImpact()
  const t=ac.currentTime
  impact=gain(1,impactBus)
  impact.gain.setTargetAtTime(0,t+.86,.092)
  impact.gain.setValueAtTime(0,t+1.18)
  const core=voice(0,.86,0,impact)
  const left=voice(-790,.84,0,impact)
  const right=voice(790,.84,0,impact)

  // Sharp blade contact on the freeze, then a deeper pressure wave.
  core.cue(0,.83,.91)
  core.rush(3560,810,.16,.27,.003)
  core.tone(2280,1760,.29,.083,'sine',0,.002)
  core.cue(3,.82,.73,.012)
  core.tone(197,72,.19,.19,'sine',.009,.009)
  core.tone(156,61,.44,.23,'sine',.024,.018)
  core.tone(94,43,.73,.28,'sine',.042,.044)
  core.cue(4,1.02,.49,.043)

  // Air splits away from the centre. The blade's harmonics settle on the
  // D and A that lead into the separate victory arpeggio.
  left.rush(2320,185,.54,.34,.042,.026)
  right.rush(1280,124,.63,.36,.079,.062)
  right.cue(5,1.46,.43,.126)
  bell(core,293.66,.103,.042)
  left.tone(898,880,1.04,.075,'sine',.102,.091)
  right.tone(584,587.33,1.02,.082,'sine',.174,.137)
  left.tone(588.7,587.9,.94,.041,'sine',.237,.124)
  right.tone(442,440,1.17,.054,'sine',.316,.175)
  left.tone(1173,1174.7,.67,.022,'sine',.435,.162)
}

function endCharge(slot){
  const item=charges.get(slot)
  if(!item)return
  smooth(item.amp.gain,0,.01)
  item.osc.stop(ac.currentTime+.054)
  charges.delete(slot)
}
function stopCharging(){
  for(const slot of charges.keys())endCharge(slot)
}
function charging(f){
  // The engine holds moveFrame at zero during charge, then releases forward.
  const slot=f.slot
  if(!f.charge||f.moveFrame!==0||f.stocks<=0){endCharge(slot);return}
  let item=charges.get(slot)
  if(!item){
    const osc=ac.createOscillator(),p=stereo(pan(f.position.x),bus)
    const amp=gain(0,p)
    osc.type='triangle';osc.frequency.value=147;osc.connect(amp);osc.start()
    item={osc,amp,p,full:false}
    charges.set(slot,item)
  }
  if(f.charge>=.98&&!item.full){
    item.full=true
    voice(f.position.x,.63).pluck(880,.08)
  }
  if(frame%2)return
  smooth(item.osc.frequency,147*(1+f.charge),.028)
  smooth(item.amp.gain,(.024+.053*f.charge)/Math.sqrt(charges.size),.04)
  if(item.p.pan)smooth(item.p.pan,pan(f.position.x),.033)
}

// Seam-free, restrained ambient phrases. No continuous oscillators or timers
// are left behind when the fight pauses, ends or is restarted.
function atmosphere(){
  const x=(Math.random()-.5)*1100
  const {rush,cue,pluck}=voice(x,1,.84)
  switch(stage){
    case 0: // Flying flagship, low wind and distant cannon
      rush(236,117,4.9,.095,1.32)
      if(Math.random()<.53)cue(4,.84,.107,.18)
      break
    case 1: // Open steppe
      rush(775,260,4.64,.068,1.53)
      rush(340,520,3.3,.046,.86,.76)
      break
    case 2: // Maple leaves and a distant temple bell
      rush(1620,805,3.9,.035,1.08)
      if(music)pluck(587,.016,.67)
      break
    case 3: // Surf
      rush(245,67,4.7,.129,1.45)
      rush(1340,515,3.08,.066,.68,.73)
      break
    case 4: // Icicles
      rush(390,135,4.5,.075,1.45)
      cue(2,.77,.25,.21)
      if(music)pluck(1175,.012,.4)
      break
  }
}

export function updateSound(snap,stageIndex){
  if(!ac||field!=='match')return
  stage=stageIndex
  if(frame>snap.frame||frame<0){
    projectiles.clear();stopCharging()
    nextWind=snap.frame+13
  }
  frame=snap.frame
  if(!active||document.hidden||snap.phase==='finished'){stopCharging();return}
  const now=ac.currentTime
  for(const f of snap.fighters)charging(f)
  for(const [id,item] of projectiles){
    const p=snap.projectiles.find(p=>p.id===id)
    if(!p||item.until<now)projectiles.delete(id)
    else if(frame%2===0)smooth(item.pan,pan(p.position.x),.03)
  }
  if(frame>=nextWind){
    atmosphere()
    nextWind=frame+Math.round((stage===3?200:295)*jitter(.17))
  }
}
