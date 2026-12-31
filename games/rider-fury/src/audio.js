import {samples} from './samples.js'
import {KICK,FIST} from './combat.js'

const limit=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x))
const jitter=(range=.08)=>1+range*(Math.random()*2-1)
const side=(x,s=0)=>limit(x/(1.6+Math.abs(s)*.23),-.93,.93)
const cueGaps={takeoff:.25,ring:.075,land:.22,trick:.19,pad:.28,slip:.45,crate:.17,power:.13,blocked:.16,driftBoost:.24}
function gain(ctx,parent,value=1){
  const node=ctx.createGain()
  node.gain.value=value;node.connect(parent)
  return node
}
function filter(ctx,parent,frequency,type='lowpass'){
  const node=ctx.createBiquadFilter()
  node.type=type;node.frequency.value=frequency;node.Q.value=.65;node.connect(parent)
  return node
}
function route(ctx,parent,pan){
  const stereo=ctx.createStereoPanner()
  stereo.pan.value=pan;stereo.connect(parent)
  return stereo
}
// All beds run off the same audio clock. Adjust rate and level smoothly, even at low FPS.
class Bed{
  constructor(c,dest,buffer,offset){
    this.pan=route(c,dest,0)
    this.amp=gain(c,this.pan,0)
    const s=this.source=c.createBufferSource()
    s.buffer=buffer;s.loop=true;s.connect(this.amp)
    s.start(c.currentTime,offset*buffer.duration)
  }
  set(now,vol,rate=1,pan=0,smooth=.046){
    this.amp.gain.setTargetAtTime(vol,now,smooth)
    this.source.playbackRate.setTargetAtTime(rate,now,.025)
    this.pan.pan.setTargetAtTime(pan,now,.04)
  }
  stop(now){
    this.amp.gain.setTargetAtTime(0,now,.012)
    this.source.stop(now+.09)
  }
}
export class AudioEngine{
  constructor(config){this.config=config;this.lastCue=new Map()}
  init(){
    if(!this.config.sound||!window.AudioContext)return
    if(this.ctx){if(this.ctx.state==='suspended')this.ctx.resume();return}
    const c=this.ctx=new AudioContext()
    this.buf=samples(c)
    // A short compressor and a soft ceiling keep the loudest pileups out of clipping.
    const guard=c.createWaveShaper(),curve=new Float32Array(4097)
    for(let i=0;i<curve.length;i++)curve[i]=.97*Math.tanh((i/2048-1)*1.26)
    guard.curve=curve;guard.connect(c.destination)
    const comp=c.createDynamicsCompressor()
    comp.threshold.value=-13;comp.knee.value=9;comp.ratio.value=5;comp.attack.value=.003;comp.release.value=.145
    comp.connect(guard)
    this.master=gain(c,comp,.8)
    this.vehicle=gain(c,this.master)
    this.effects=gain(c,this.master)
    this.intake=filter(c,this.vehicle,6500)
    this.crowd=filter(c,this.vehicle,3300)
    this.ongoing=new Set()
    this.mix()
  }
  mix(){
    const c=this.ctx
    if(!c)return
    const {sound,motorVolume,fxVolume}=this.config
    this.master.gain.setTargetAtTime(sound?.68:0,c.currentTime,.012)
    this.vehicle.gain.setTargetAtTime(motorVolume/80,c.currentTime,.022)
    this.effects.gain.setTargetAtTime(fxVolume/85,c.currentTime,.022)
  }
  toggle(){
    this.init();this.mix()
    if(!this.config.sound)this.stop()
    else this.ui()
  }
  play(name,volume=1,pan=0,rate=1,delay=0,bus=this.effects,menu=false){
    const c=this.ctx
    if(!c||!this.config.sound||volume<.004)return
    for(const voice of this.ongoing)if(voice.until<=c.currentTime)this.ongoing.delete(voice)
    if(this.ongoing.size>=48)return
    const source=c.createBufferSource()
    source.buffer=this.buf[name];source.playbackRate.value=rate
    const voice=gain(c,route(c,bus,pan),volume)
    source.connect(voice)
    if(!menu){
      this.ongoing.add(source)
      source.onended=()=>this.ongoing.delete(source)
      source.fader=voice
      source.until=c.currentTime+delay+source.buffer.duration/rate
    }
    source.start(c.currentTime+delay)
  }
  preview(vehicle,electric){
    if(!this.ctx||!this.config.sound)return
    const c=this.ctx,t=c.currentTime
    if(this.audition){
      this.audition.gain.cancelScheduledValues(t)
      this.audition.gain.setTargetAtTime(0,t,.008)
    }
    const amp=this.audition=gain(c,vehicle?this.vehicle:this.effects,0)
    amp.gain.setTargetAtTime(.57,t,.009)
    amp.gain.setTargetAtTime(0,t+.35,.047)
    if(vehicle)this.play(electric?'electric':'mid',1,0,electric?.95:1.15,0,amp)
    else this.play('link',.83,0,1.18,0,amp)
  }
  // Brief pitch cues for timing, electronic weapons and arcade rewards.
  tone(from,to,d=.11,vol=.07,type='sine',delay=0,pan=0){
    if(!this.config.sound||!this.ctx)return
    const c=this.ctx,t=c.currentTime+delay,osc=c.createOscillator()
    const v=gain(c,route(c,this.effects,pan),0)
    osc.type=type;osc.connect(v)
    osc.frequency.setValueAtTime(from,t);osc.frequency.exponentialRampToValueAtTime(to,t+d)
    v.gain.setValueAtTime(0,t)
    v.gain.linearRampToValueAtTime(vol,t+.005)
    v.gain.exponentialRampToValueAtTime(.0001,t+d)
    osc.start(t);osc.stop(t+d+.01)
  }
  ui(heavy=false){
    this.play(heavy?'latch':'clack',heavy?.29:.24,0,(heavy?1.35:1.7)*jitter(.04),0,this.effects,true)
  }
  light(go){
    const hz=go?1046:622
    this.tone(hz,hz,go?.48:.22,.13,'sine')
    this.tone(hz*2,hz*2,go?.32:.16,.043)
    this.play('latch',.09,0,1.9)
  }
  start(race){
    this.stop()
    this.race=race
    const bed=(name,bus,offset=0)=>new Bed(this.ctx,bus,this.buf[name],offset)
    this.beds={
      left:bed('road',this.vehicle),right:bed('road',this.vehicle,.53),
      opponentL:bed('mid',this.crowd,.37),opponentR:bed('high',this.crowd,.82),
      siren:bed('siren',this.effects)
    }
    for(const name of race.bike.electric?['electric']:['idle','low','mid','high'])
      this.beds[name]=bed(name,this.intake)
    this.passed=new WeakSet()
    this.braking=false;this.boost=false;this.swingCount=this.contacts=0
    this.lastCue.clear();this.lastTyre=-1
    this.lastImpact=this.lastLift=this.lastScrape=this.lastClash=this.lastWarning=-1
    this.duck=0
  }
  stop(){
    if(!this.ctx)return
    const t=this.ctx.currentTime
    for(const b of Object.values(this.beds||{}))b.stop(t)
    this.beds=null;this.race=null
    for(const src of this.ongoing){
      src.fader.gain.setTargetAtTime(0,t,.012)
      src.stop(t+.08)
    }
    this.ongoing.clear()
  }
  engine(race,drive,input,countdown){
    if(!this.ctx||!this.config.sound)return
    if(this.race!==race)this.start(race)
    const {p,bike}=race,t=this.ctx.currentTime,b=this.beds
    const {rpm,load,shift,changed}=drive
    const speed=limit(p.v/76),stopped=!!p.out
    const cut=shift>.071?.28:1
    const duck=1-.45*limit((this.duck-t)/.22)
    const power=(stopped?.1:countdown?.6:1)*cut*duck
    const character=bike.no===7?1.105:bike.no===99?.854:1
    this.intake.frequency.setTargetAtTime(1450+load*7400+speed*1200,t,.054)
    if(bike.electric){
      b.electric.set(t,power*speed**.52*(.12+load*.18),.285+speed*1.04)
    }else{
      // Crossfade idle, loaded exhaust and two sustained RPM bands at matched firing pitch.
      const low=limit((rpm-1700)/1900),mid=limit((rpm-3800)/2700),high=limit((rpm-6800)/2700)
      const m=power*character**-.45*(.42+load*.25)
      const rate=rpm*character*(1+.004*Math.sin(14*t)+.002*Math.sin(37*t))
      b.idle.set(t,(1-low)*m,limit(rate/1550,.79,1.65))
      b.low.set(t,Math.sqrt(low*(1-mid))*m,limit(rate/3420,.66,1.73))
      b.mid.set(t,Math.sqrt(mid*(1-high))*m,limit(rate/7250,.6,1.55))
      b.high.set(t,Math.sqrt(high)*m,limit(rate/9500,.65,1.59))
      if(changed){
        this.play('latch',.29,-.12,changed>0?1.05:.79,0,this.vehicle)
        this.play('thud',.12,0,1.67,.014,this.vehicle)
      }
      if(drive.lift&&t-this.lastLift>.52){
        this.lastLift=t
        this.play('kick',.12,.18,2.36*jitter(),.047,this.vehicle)
        this.play('clack',.18,.12,.8,.084,this.vehicle)
      }
    }
    const air=p.air&&!stopped?limit((p.y||0)/4):0
    const drift=p.air||stopped?0:limit(p.drift||0)
    const wind=(.025*speed+.19*speed**2+(p.nitro?.068:0)+speed*(air*.113+drift*.086))*duck
    b.left.set(t,wind,.68+speed*.55+air*.33,-.79)
    b.right.set(t,wind,.74+speed*.56+air*.31,.79)
    const braking=!p.air&&!stopped&&p.v>26&&(input.brake||drift>0)
    if(braking&&!this.braking&&t-this.lastTyre>.39){
      this.lastTyre=t
      this.play('brake',.103*speed,0,.63*jitter(),0,this.vehicle)
      this.play('grind',.17*speed,.09,.69,.066,this.vehicle)
    }else if(drift>.28&&t-this.lastTyre>.66){
      this.lastTyre=t
      this.play('grind',(.12+.12*drift)*speed,limit(-p.lean,-.55,.55),1.32*jitter(),0,this.vehicle)
    }
    if(p.nitro&&!this.boost){
      this.play('rush',.44,0,1.21,0,this.vehicle)
      this.play('air',.36,0,.77,0,this.vehicle)
    }
    this.braking=braking;this.boost=p.nitro
    this.surroundings(race,t,duck)
  }
  surroundings(r,t,duck){
    const {p,patrol}=r,b=this.beds
    // One close motor on either side. Never sum the whole pack at full level.
    const nearest=[null,null]
    for(const a of r.bots){
      if(a.out||a.done||a.retire)continue
      const dx=a.x-p.x,ds=a.s-p.s,d=Math.hypot(dx,ds)
      const j=Number(dx>=0)
      if(d>24||nearest[j]&&nearest[j].d<d)continue
      nearest[j]={a,d,dx,ds}
    }
    nearest.forEach((other,j)=>{
      const bed=j?b.opponentR:b.opponentL
      if(!other){bed.set(t,0);return}
      const {a,d,dx,ds}=other
      const doppler=limit((p.v-a.v)*Math.sign(ds)/340,-.13,.15)
      const rate=(.47+limit(a.v/80)*.79)*(1+doppler)*(j?.84:1.05)
      bed.set(t,duck*(.036+.205*limit(a.v/30))/(1+(d/5.2)**1.75),rate,side(dx,ds),.083)
    })
    if(patrol&&!patrol.retire&&!patrol.out){
      const dx=patrol.x-p.x,ds=patrol.s-p.s
      const distance=Math.hypot(dx,ds),yelp=(patrol.until-r.time)%3.25
      const level=(yelp>1.15?.14:.018)/(1+distance/23)
      b.siren.set(t,level,.84+limit((p.v-patrol.v)*Math.sign(ds)/370,-.1,.1),side(dx,ds),.085)
    }else b.siren.set(t,0)
    for(const car of r.cars){
      const dv=p.v-car.v,gap=car.s-p.s
      if(dv<17||gap<0||gap>dv*.29||car.s>r.track.len-17||this.passed.has(car))continue
      this.passed.add(car)
      const dx=car.x-p.x
      this.play('pass',(.10+.19*limit(dv/90))/(1+Math.abs(dx)*.24),side(dx),.94+dv*.005,0,this.vehicle)
    }
  }
  swing(w,pan,vol=1){
    const s=(name,g,rate,delay=0)=>this.play(name,g*vol,pan,rate*jitter(),delay)
    switch(w){
      case 0:{
        // The wind-up is a short rattle, distinct from the metal-on-metal contact.
        const k=this.swingCount++%3
        s('air',[.32,.24,.36][k],[1.47,1.23,1.7][k],.022)
        s(k===1?'clack':'chain',[.22,.36,.17][k],[1.52,.85,1.12][k])
        break
      }
      case 1:s('air',.41,1.97);break
      case 2:s('clack',.42,1.82);s('air',.23,1.74);this.tone(110,805,.15,.07*vol,'triangle',0,pan);break
      case 3:s('air',.58,.89);s('latch',.29,.72,.036);break
      case 4:s('chain',.27,2.2);s('air',.29,1.65);s('air',.31,2,.26);break
      case 5:s('thud',.32,1.52);s('latch',.4,1.54);this.tone(675,84,.16,.16*vol,'triangle',0,pan);break
      case 6:s('latch',.55,.83);s('link',.27,1.44,.13);break
      case 7:s('rush',.64,1.44);s('kick',.49,.58);this.tone(147,33,.54,.17*vol,'sine',0,pan);break
      case KICK:s('air',.29,1.73);s('clack',.16,.85);break
      case FIST:s('air',.22,2.49);break
    }
  }
  impact(e,pan,volume){
    const w=e.w,rate=jitter(.115)
    const s=(name,g,r=1,delay=0)=>this.play(name,g*volume,pan,r*rate,delay)
    if(e.reason==='擦撞护栏'||e.type==='scrape'){
      s('grind',.65,.91);s('link',.26,.67);s('thud',.26,1.41)
    }else if(e.chain||w==null){
      s('crush',.84,.87);s('kick',.72,.69);s('grind',.46,.84,.128)
      if(e.reason==='迎面相撞')s('link',.44,.72,.11)
    }else if(w===KICK){
      s('kick',.89,.97);s('latch',.38,1.32);s('thud',.26,.84,.04)
    }else if(w===FIST){
      s('thud',.89,1.28);s('clack',.48,1.73)
    }else if(w===0){
      const k=this.contacts++%4
      s(k===1?'kick':'thud',e.counter?.79:.63,[1.1,1.36,.95,1.42][k])
      s(['link','chain','link','latch'][k],[.53,.54,.4,.63][k],[1.15,1.31,.88,1.32][k])
      if(k%2)s('link',.28,1.52,.069)
      else s('clack',.26,.76,.112)
    }else if(w===1){
      s('latch',.66,1.48);s('kick',.76,1.38);s('link',.16,1.64,.018)
    }else if(w===2){
      s('thud',.64,1.2);s('grind',.44,2.9)
      for(let i=0;i<4;i++)s('clack',.32,1.74*jitter(.26),i*.043)
    }else if(w===3){
      s('crush',.65,.71);s('kick',.91,.79);s('link',.37,.75,.055)
    }else if(w===4){
      s('link',.34,1.77);s('clack',.49,1.52);s('thud',.49,1.33)
    }else if(w===5){
      s('latch',.52,1.52);s('thud',.53,1.14)
    }else{
      s('kick',.56,.8);s('crush',.33,.78)
    }
    if(e.ko){
      s('grind',.64,.71,.125);s('link',.48,.92,.232);s('latch',.28,.79,.49)
    }
  }
  courseCue(e,t){
    // Some gates may be crossed in the same animation frame. Keep separate
    // cooldowns so collecting a ring never silences the landing.
    if(t-(this.lastCue.get(e.type)??-1)<cueGaps[e.type])return
    this.lastCue.set(e.type,t)
    const notes=(pitches,vol=.086,gap=.052)=>{
      pitches.forEach((hz,i)=>this.tone(hz,hz,.24,vol,'sine',i*gap))
    }
    const boost=(rate,pan=0)=>{
      this.play('air',.32,-pan,1.85*rate)
      this.play('rush',.34,pan,1.45*rate,.038)
    }
    switch(e.type){
      case 'takeoff':
        this.play('thud',.19,0,1.45)
        this.play('air',.43,0,.88)
        break
      case 'trick':
        this.play('air',.34,-.48,1.74)
        this.play('air',.27,.48,1.22,.096)
        this.play('clack',.26,0,1.77,.05)
        break
      case 'ring':
        this.play('link',.15,0,1.84)
        notes([988,1480,1976],.094,.045)
        break
      case 'land':
        this.play('thud',.58,0,.94*jitter(),0,this.vehicle)
        this.play('latch',.29,0,1.04,.026,this.vehicle)
        this.play('grind',.21,.08,1.73,.053,this.vehicle)
        if(e.trick){boost(.95);notes([660,831,988,1320],.102)}
        break
      case 'pad':boost(1.21);break
      case 'slip':
        this.lastTyre=t
        this.play('brake',.24,-.32,1.06*jitter())
        this.play('grind',.29,.38,1.32,.145)
        this.tone(470,88,.33,.094,'triangle',.055)
        break
      case 'crate':
        this.play('clack',.33,0,1.28)
        notes([587,880,1175],.093)
        break
      case 'power':
        if(e.kind==='banana'){
          this.play('latch',.29,0,1.69)
          this.tone(260,107,.11,.117,'triangle')
          this.tone(180,84,.09,.08,'triangle',.094)
        }else if(e.kind==='shield'){
          this.play('air',.21,0,1.14)
          notes([392,587,784],.092,.04)
        }else if(e.kind==='dash'){
          boost(.87,.34)
          this.tone(130,540,.27,.094,'triangle')
        }
        break
      case 'blocked':
        this.play('link',.37,0,1.62)
        this.play('thud',.25,0,1.71)
        notes([784,392],.088)
        break
      case 'driftBoost':
        this.play('latch',.24,0,1.51)
        boost(1.06,-.22)
        notes([740,1109],.08)
        break
    }
  }
  effect(e,race){
    if(!this.ctx||!this.config.sound)return
    const {p}=race,t=this.ctx.currentTime
    if(cueGaps[e.type])return this.courseCue(e,t)
    const other=e.attacker||e.b||e.mine
    const dx=other?other.x-p.x:0,ds=other?other.s-p.s:0
    const pan=side(dx,ds),d=Math.hypot(dx,ds)
    if(e.type==='swing')this.swing(e.w,e.side*.57)
    if(e.type==='warning'){
      // A nearby weapon moving into position replaces the old warning buzzer.
      if(t-this.lastWarning>.1){
        this.lastWarning=t
        this.play(e.w===0?'chain':'clack',.27,pan,.88)
        this.play('air',.21,pan,1.07*jitter(.13))
      }
    }
    if(e.type==='steal')this.play('link',.37,pan,1.63,.048)
    if(e.type==='scrape'&&t-this.lastScrape>.28){
      this.lastScrape=t;this.impact(e,pan,.27/(1+d*.17))
    }
    if(e.type==='clash'&&t-this.lastClash>.105&&d<22){
      this.lastClash=t;this.impact(e,pan,.41/(1+d*.21))
    }
    if(e.type==='hit'||e.type==='damage'){
      const local=e.type==='damage'
      // One prominent strike per contact, with the rest of the simultaneous pile-up behind it.
      const gain=local?1.04:(t-this.lastImpact<.085?.43:1)/(1+Math.max(0,d-2)*.069)
      this.lastImpact=t
      if(local||d<5)this.duck=t+.22
      this.impact(e,pan,gain)
    }
    if(e.type==='boom'){
      this.play('crush',.64,pan,.62)
      this.play('kick',.71,pan,.56)
      this.play('rush',.63,pan,.74,.09)
    }
    if(e.type==='item'){
      const base=e.kind==='hp'?523:698
      this.tone(base,base,.17,.075);this.tone(base*1.5,base*1.5,.28,.083,'sine',.068)
    }
    if(e.type==='finish')[392,494,587,784].forEach((f,i)=>this.tone(f,f,.55,.14,'triangle',i*.112))
  }
}
