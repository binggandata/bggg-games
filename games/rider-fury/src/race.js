import {moves,KICK,FIST,distance,available,reaches,windUp} from './combat.js'
import {arcadeRider,prepare,clearRide,drive,usePower,botLine,surface,block} from './arcade.js'
import {tracks,curvature} from './routes.js'
export {tracks,road,slope} from './routes.js'
export const bikes=[
 {name:'张雪机车',type:'820RR',label:'冠军涂装',no:53,color:0xf32422,trim:0x14bdf5,top:71,accel:19,hp:110,steer:10.6},
 {name:'风暴',type:'S7',label:'敏捷轻量',no:7,color:0x0ce1ba,trim:0x192030,top:69,accel:24,hp:95,steer:12.2},
 {name:'雷霆',type:'GT',label:'重装巡航',no:99,color:0xffaa08,trim:0x242337,top:73,accel:16,hp:145,steer:9.3},
 {name:'外卖电动车',type:'EV',label:'极速配送',no:88,color:0xffcd1d,trim:0x1b2231,top:66,accel:28,hp:124,steer:13,electric:true}
]
export const weapons=[
 {name:'烈焰锁链',type:'范围横扫',desc:'向一侧甩出链锤，横扫这一侧的多个对手。',damage:38,range:moves[0].reach,cd:0.86,color:'#ff9a31'},
 {name:'合金球棒',type:'快速连击',desc:'连续挥棒，击退身边最近的一名对手。',damage:32,range:moves[1].reach,cd:0.38,color:'#ffde49'},
 {name:'高压电棍',type:'麻痹控制',desc:'电击近处对手，使其短时间失速且无法反击。',damage:27,range:moves[2].reach,cd:1.1,color:'#43f9ff'},
 {name:'破甲重锤',type:'单体重击',desc:'对贴身的对手发动一次毁灭性重击，直接击倒。',damage:105,range:moves[3].reach,cd:1.85,color:'#ff5c26'},
 {name:'回旋飞刃',type:'穿透追击',desc:'飞刃穿过前方成排的对手，往返各造成一次伤害。',damage:26,range:26,cd:1.35,color:'#d88fff'},
 {name:'脉冲手炮',type:'远程锁定',desc:'自动瞄准前方最近的一名对手，连续发射能量弹。',damage:23,range:42,cd:0.62,color:'#28cdff'},
 {name:'磁暴地雷',type:'后方陷阱',desc:'在车后投放地雷。对手靠近会触发范围爆炸，保留 10 秒。',damage:90,range:5,cd:1.8,color:'#ff4443'},
 {name:'音爆炮',type:'环形冲击',desc:'释放环形冲击波，向四周震开范围内的全部对手。',damage:49,range:9,cd:2.25,color:'#abff39'}
]
const names=['疾风','黑豹','毒蜂','蓝焰','幽灵','狂狼','赤狐']
const colors=[0xffad00,0xb055ed,0x7ac414,0x1975ed,0xe8f0f8,0x02d0b5,0xff4273]
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
export const damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt))
export const timeString=s=>{
  const cs=Math.round(s*100)
  return Math.floor(cs/6000)+':'+(Math.floor(cs/100)%60).toString().padStart(2,'0')+'.'+(cs%100).toString().padStart(2,'0')
}
const lanes=[-5.4,-1.8,1.8,5.4]
const base=(x,s)=>({...arcadeRider(),x,s,v:0,vx:0,lean:0,inv:0,hit:0,stun:0,attack:0,side:1,out:0,done:0,
  warn:0,push:0,spin:1,guard:0,grudge:0,launch:0,bump:0,wall:0,contact:0,grip:100})
export class Race{
  constructor(track=0,bike=0,weapon=0){
    this.track=tracks[track]; this.id=track; this.bike=bikes[bike]; this.weapon=weapon
    this.p={...base(0,0),hp:this.bike.hp,boost:80,nitro:false,steer:0}
    this.bots=names.map((name,i)=>({...base([1.4,-1.65,4.5,-4.8,0,3.2,-3.4][i],[.55,1.3,5.4,6.4,10,13,15.5][i]),name,i,hp:90,color:colors[i],cd:.62+i*.38,equip:[1,0,2,1,0,1,2][i],turns:0,seek:0}))
    this.cars=[]; this.items=[]; this.mines=[]; this.events=[]; this.shots=[]
    this.time=this.cd=this.kos=this.hits=this.high=this.combo=this.comboTime=0
    this.done=false; this.rank=8;this.kickCD=this.fistCD=this.taken=this.steals=0
    this.patrol=null;this.heat=0;this.nextChase=6;this.chases=0
    let seed=53+track
    const rand=()=>((seed=seed*16807%2147483647)/2147483647)
    for(let s=180;s<this.track.len;s+=this.track.traffic*(.68+.55*rand())){
      const lane=Math.floor(rand()*4),oncoming=lane===0||lane===1&&this.cars.length%3===0
      this.cars.push({x:lanes[lane],s,v:(oncoming?-1:1)*(21+rand()*12),kind:Math.floor(rand()*5)})
    }
    for(let i=0,s=85;s<this.track.len-40;i++,s+=115+rand()*36){
      this.items.push({x:lanes[(i*3+1)%4],s,kind:i%4===2?'hp':'boost',taken:false})
    }
    prepare(this)
  }
  emit(type,props={}){this.events.push({type,...props})}
  switchTo(i){this.weapon=(i+weapons.length)%weapons.length}
  targets(w=this.weapon,side=0){
    const p=this.p
    return this.bots.filter(b=>{
      if(!available(b)||w===6||b.retire)return false
      if(moves[w])return reaches(p,b,w,side)
      const ds=b.s-p.s, dx=Math.abs(b.x-p.x)
      if(w===5||w===4)return ds>=0&&ds<=weapons[w].range&&dx<=(w===4?3.4:6.5)
      return Math.hypot(dx,ds*.82)<=weapons[w].range
    }).sort((a,b)=>distance(p,a)-distance(p,b))
  }
  stealTarget(steer=0){
    if(this.p.out||this.fistCD||this.p.attack>.17||this.p.stun)return
    const candidates=this.targets(FIST).filter(b=>b.target===this.p&&b.swing<4&&!b.guard&&
      b.warn>moves[FIST].wind+this.p.attack&&b.warn<=.3+moves[FIST].wind+this.p.attack)
    return candidates.find(b=>(b.x-this.p.x)*steer>0)||candidates[0]
  }
  attack(w=this.weapon,steer=0){
    const p=this.p
    if(p.out||p.attack||p.stun||p.slip||(w===KICK?this.kickCD:w===FIST?this.fistCD:this.cd))return false
    const targets=this.targets(w),nearest=(w===FIST&&this.stealTarget(steer))||targets[0]
    const manual=(w===KICK||w===FIST)&&Math.abs(steer)>.2
    const side=manual?Math.sign(steer):nearest?Math.sign(nearest.x-p.x)||1:p.lean<0?-1:1
    if(w===KICK)this.kickCD=moves[w].cd
    else if(w===FIST)this.fistCD=moves[w].cd
    else this.lastCD=this.cd=weapons[w].cd
    this.emit('swing',{w,targets,side})
    if(moves[w])windUp(p,w,side,moves[w].wind,nearest&&side*(nearest.x-p.x)>0?nearest:null)
    else if(w===6)this.mines.push({x:p.x,s:p.s-1.6,ttl:10})
    else if(w===5||w===4){
      for(const b of w===4?targets:targets.slice(0,1)){
        this.shots.push({b,w,delay:.06+(b.s-p.s)/180})
        if(w===4)this.shots.push({b,w,delay:.42})
      }
    }else for(const b of targets)this.strike(b,w)
    return true
  }
  resolve(a,dt){
    if(!a.warn||a.out)return
    a.warn=Math.max(0,a.warn-dt)
    if(a.warn)return
    const w=a.swing,side=a.side
    const targets=a===this.p?this.targets(w,side):[this.p,...this.bots]
      .filter(b=>a!==b&&available(b)&&reaches(a,b,w,side)).sort((b,c)=>distance(a,b)-distance(a,c))
    if(w===FIST&&a===this.p){
      const canSteal=b=>b.target===a&&b.swing<4&&b.warn>0&&b.warn<=.3&&!b.guard
      targets.sort((b,c)=>Number(canSteal(c))-Number(canSteal(b)))
    }
    for(const b of w===0?targets:targets.slice(0,1))this.strike(b,w,a)
    a.target=null
  }
  knockDown(b,dir){
    clearRide(b)
    b.out=b===this.p?2.6:2.2;b.spin=dir;b.nitro=false;b.v*=.82
    b.attack=b.warn=b.launch=b.grudge=b.stun=0
    b.target=b.rival=b.source=null;b.vx=0;b.push=dir*5
  }
  // Simulate lateral momentum separately so steering cannot erase a blow in one tick.
  shove(b,source,dir,force){
    b.push=clamp(b.push*.3+dir*force,-29,29)
    b.hit=.31;b.spin=dir
    if(force>=8){b.launch=.68;b.source=source}
    if(source&&b!==this.p){
      b.rival=source;b.grudge=4.6;b.seek=0
    }
  }
  strike(b,w,a=this.p){
    if(!available(b)||a===b||b.retire||b.guard||block(this,b))return
    const p=this.p,me=a===p,m=moves[w],dir=Math.sign(b.x-a.x)||a.side
    const counter=me&&b.warn>0&&b.target===p
    const steal=counter&&w===FIST&&b.swing<4&&b.warn<=.3
    const hard=w===KICK||w===2||w===3||w===6||w===7||steal
    const dmg=me?Math.round((weapons[w]||m).damage*(counter?1.5:1)):m.power+(b===p?this.id:5)
    const force=m?.force??(w===7?24:w===6?18:4)
    if(steal){
      this.switchTo(b.swing);this.steals++;this.cd=0;b.equip=FIST
      this.emit('steal',{b,w:this.weapon})
    }
    if(hard||counter&&b.warn<.21){b.attack=b.warn=0;b.target=null}
    this.shove(b,a,dir,force)
    b.stun=me&&w===2?1.05:hard?.21:.065
    b.v*=me&&w===2?.61:hard?.89:.964
    if(m){a.push-=dir*(w===KICK?2.1:1);a.lean-=dir*.09}
    if(b===p){
      this.hurt(dmg,dir,a.name+' · '+m.label,a,w)
    }else{
      b.guard=.11
      this.score(b,a,dmg,{w,counter,dir,steal})
    }
  }
  score(b,a,damage,props){
    const p=this.p
    b.hp=Math.max(0,b.hp-damage)
    if(!b.hp)this.knockDown(b,props.dir)
    if(a===p){
      if(!this.patrol&&!props.chain)this.heat++
      this.hits++;this.combo++;this.comboTime=2.3
      if(b.out)this.kos++
      p.boost=Math.min(100,p.boost+(b.out?20:5))
      this.emit('hit',{b,damage,ko:!!b.out,...props})
    }else if(b.s-p.s> -4&&b.s-p.s<38)this.emit('clash',{a,b,damage,ko:!!b.out,...props})
  }
  hurt(dmg,dir,reason,attacker=null,w=null){
    const p=this.p
    if(p.inv||p.out)return
    if(attacker){
      this.taken++;p.guard=.52
      p.grip=Math.max(0,p.grip-(w===KICK?39:w===FIST?22:32))
    }else{
      p.v*=reason==='迎面相撞'?.42:reason==='撞车'?.58:.69
      p.hit=.37;p.spin=dir
    }
    p.hp=Math.max(0,p.hp-dmg)
    if(!p.hp||!p.grip)this.knockDown(p,dir)
    this.emit('damage',{dmg,reason,attacker,w,dir,ko:!!p.out})
  }
  crash(a,dmg,dir,reason){
    if(!available(a)||block(this,a))return
    const source=a.launch?a.source:null
    const chain=!!source
    a.launch=0;a.source=null;a.attack=a.warn=0;a.target=null
    a.hit=.39;a.spin=dir;a.stun=.18;a.push=dir*7
    if(a===this.p)this.hurt(dmg,dir,reason)
    else{
      a.v*=reason==='擦撞护栏'?.81:.57
      this.score(a,source,dmg+(chain?34:7),{reason,dir,chain})
    }
  }
  moveX(a,dt){
    a.x+=(a.vx+a.push)*dt
    a.push*=Math.exp(-3.55*dt)
    if(Math.abs(a.x)>7.1){
      const dir=-Math.sign(a.x)
      a.x=-dir*7.09;a.vx=dir*3.5
      if(!a.air&&!a.wall&&(a.v>15||a.launch)){
        this.crash(a,a.launch?34:12,dir,'擦撞护栏')
        a.wall=.96
      }
    }
  }
  collide(riders){
    for(let i=0;i<riders.length;i++){
      const a=riders[i]
      if(!available(a)||a.retire)continue
      for(const b of riders.slice(i+1)){
        if(!available(b)||b.retire||Math.abs(b.y-a.y)>1.04||Math.abs(b.s-a.s)>1.68||Math.abs(b.x-a.x)>.91)continue
        const dir=b.x>=a.x?1:-1,gap=(.93-Math.abs(b.x-a.x))*.5
        a.x-=dir*gap;b.x+=dir*gap
        if(a.bump||b.bump)continue
        const speed=dir*(a.push+a.vx-b.push-b.vx)
        if(speed<1&&Math.abs(a.v-b.v)<7)continue
        a.bump=b.bump=.28
        // Transfer a kick through the pack, including attribution for secondary KOs.
        const [from,to,sign]=a.push*dir>=-b.push*dir?[a,b,dir]:[b,a,-dir]
        if(from.launch&&from.source!==to&&speed>5){
          const owner=from.source
          if(block(this,to)){from.push*=-.23;from.launch=0;continue}
          this.shove(to,owner,sign,Math.min(19,speed*.8+4))
          const reason='连环碰撞'
          if(to===this.p)this.hurt(12,sign,reason)
          else this.score(to,owner,29,{dir:sign,reason,chain:true})
          from.push*=-.23
          if(from!==this.p)this.score(from,owner,18,{dir:-sign,reason,chain:true})
          from.launch=0
        }else{
          const impulse=clamp(speed*.61+Math.abs(a.v-b.v)*.16,2.1,7)
          a.push-=dir*impulse;b.push+=dir*impulse
          if(Math.abs(a.s-this.p.s)<16)this.emit('scrape',{a,b,dir})
        }
        if(a.out)break
      }
    }
  }
  pursuit(){
    const p=this.p,c=this.patrol
    if(!c){
      if(p.out||this.time<this.nextChase||p.s>=this.track.len-380||this.heat<5)return
      this.patrol={...base(p.x>=0?-2.8:2.8,p.s-24),v:p.v+10,hp:90,name:'巡警',
        police:true,i:7,color:0x132349,equip:2,turns:2,cd:.36,seek:0,until:this.time+12}
      this.chases++;this.bots.push(this.patrol)
      this.emit('chase')
    }else if(c.out||c.done||this.time>c.until||p.s-c.s>60){
      if(!c.retire){
        c.retire=true;c.attack=c.warn=0;c.target=null;c.cd=99
        this.nextChase=this.time+12;this.heat=0
        this.emit('escape',{ko:!!c.out})
      }
      if(c.done||c.s<p.s-7||c.out&&c.out<1.1){
        c.done=this.time
        this.bots.splice(this.bots.indexOf(c),1);this.patrol=null
      }
    }
  }
  tick(dt,input={}){
    if(this.done)return
    this.time+=dt
    this.pursuit()
    const p=this.p,t=this.track,m=this.bike,riders=[p,...this.bots]
    for(const k of ['cd','kickCD','fistCD','comboTime'])this[k]=Math.max(0,this[k]-dt)
    if(!this.comboTime)this.combo=0
    for(const a of riders){
      for(const k of ['hit','inv','attack','stun','guard','grudge','launch','bump','wall','contact','shield','surge','driftLock','slip','land'])a[k]=Math.max(0,a[k]-dt)
      if(!a.launch)a.source=null
      if(!a.grudge)a.rival=null
      if(a.out){
        a.out=Math.max(0,a.out-dt)
        a.s+=a.v*dt;a.v*=Math.exp(-(a.out>(a===p?2.25:1.85)?.91:2.3)*dt)
        a.x=clamp(a.x+a.push*dt,-7.08,7.08);a.push*=Math.exp(-2.5*dt)
        if(!a.out){
          a.hp=a===p?(a.hp||m.hp):90;a.grip=100;a.inv=1.75;a.x=0;a.vx=a.push=a.lean=0;a.v=29
          if(a!==p){a.cd=.7;a.seek=0}
        }
      }
    }
    usePower(this,input)
    if(!p.out){
      if(!p.guard)p.grip=Math.min(100,p.grip+dt*6.5)
      const steer=drive(this,input,dt)
      if(input.kick)this.attack(KICK,steer)
      else if(input.punch)this.attack(FIST,steer)
      else if(input.fire)this.attack()
    }
    for(const b of this.bots)this.ai(b,dt,riders)
    this.bananas=this.bananas.filter(a=>!a.taken&&(a.ttl==null||(a.ttl-=dt)>0))
    for(const a of riders)this.resolve(a,dt)
    this.collide(riders)
    this.shots=this.shots.filter(shot=>{
      shot.delay-=dt;if(shot.delay>0)return true
      this.strike(shot.b,shot.w);return false
    })
    this.mines=this.mines.filter(mine=>{
      mine.ttl-=dt
      if(mine.ttl<=0)return false
      const dist=b=>b.y>.35?Infinity:Math.hypot(b.s-mine.s,b.x-mine.x)
      if(!this.bots.some(b=>available(b)&&!b.retire&&dist(b)<2.6))return true
      for(const b of this.bots)if(dist(b)<=weapons[6].range)this.strike(b,6)
      this.emit('boom',{mine});return false
    })
    for(const c of this.cars){
      c.s+=c.v*dt
      if(c.s>=t.len-17||c.s<0)continue
      for(const a of riders){
        if(!available(a)||a.retire||a.contact||a.y>1.5||a.ramp||a.land>.12||Math.abs(c.s-a.s)>=2.85||Math.abs(c.x-a.x)>=1.41)continue
        a.contact=.84
        const dir=a.x>=c.x?1:-1
        this.crash(a,c.v<0?34:21,dir,c.v<0?'迎面相撞':'撞车')
        a.x=clamp(c.x+dir*1.52,-7,7)
      }
    }
    for(const a of this.items){
      if(a.taken||p.out||p.y>1.6||Math.abs(p.s-a.s)>1.6||Math.abs(p.x-a.x)>1.75)continue
      a.taken=true
      if(a.kind==='hp')p.hp=Math.min(p.hp+32,m.hp)
      else p.boost=Math.min(p.boost+34,100)
      this.emit('item',{kind:a.kind})
    }
    this.rank=1+this.bots.filter(b=>!b.police&&(b.s>p.s||b.done)).length
    if(p.s>=t.len){p.s=t.len;this.done=true;this.emit('finish')}
  }
  quarry(b,riders){
    const p=this.p
    if(b.police)return p
    if(b.rival&&available(b.rival)&&Math.abs(b.s-b.rival.s)<28)return b.rival
    let target=null,best=Infinity
    for(const a of riders){
      if(a===b||!available(a)||a.retire)continue
      const gap=Math.abs(b.s-a.s)
      if(gap>(a===p?21:7))continue
      const score=gap+Math.abs(a.x-b.x)*.49-(a===p?(b.i%3===2?2:7):0)
      if(score<best){target=a;best=score}
    }
    return target
  }
  ai(b,dt,riders){
    const {p,track:t,time}=this,i=b.i
    if(b.done||b.out)return
    if(b.retire){
      b.v=Math.max(0,b.v-34*dt);b.nitro=false;b.s+=b.v*dt
      b.x=damp(b.x,Math.sign(b.x||1)*6.35,3.5,dt)
      return
    }
    b.cd=Math.max(0,b.cd-dt);b.seek-=dt
    if(b.seek<=0&&!b.attack){
      b.prey=this.quarry(b,riders)
      b.seek=.31+i*.025
    }
    const lead=b.s-p.s,pace=t.pace+(i-3)*1.08+Math.sin(time*.85+i)*3.65
    const middle=clamp((t.len-p.s-220)/(this.id===0?960:640),0,1)
    const pursuit=clamp((-lead+4)*.64,0,21)*middle
    const boost=(time+i*2.8)%10.4<2.9&&lead<15&&time>2&&!b.stun
    b.nitro=boost||pursuit>10
    let targetSpeed=pace+clamp(-lead*.11,-8,9)*middle+pursuit+(boost?10:0)
    let goal=5.5*Math.sin(.55*i+time*.48)+.72*Math.cos(time*1.6+i)
    const victim=b.target||b.prey
    const hunt=victim&&available(victim)&&(b.police||b.warn||b.cd<1.24||b.grudge>1.3)&&!b.stun
    if(hunt){
      const d=victim.s-b.s
      const flank=Math.abs(victim.x)>5.5?-Math.sign(victim.x):Math.sign(b.x-victim.x)||1
      goal=victim.x+flank*1.32+victim.vx*.12
      if(victim.v>22||time<1.8){
        targetSpeed=clamp(victim.v+d*1.82+(time<3?3.8:1),Math.min(victim.v,49),pace+20)
        if(d>4)b.nitro=true
        if(d>3&&victim===p)targetSpeed=Math.max(targetSpeed,Math.min(91,p.v+8*middle))
      }
    }
    for(const c of this.cars){
      if(c.s>t.len-17||c.s-b.s< -3||c.s-b.s>(c.v<0?48:26))continue
      if(Math.abs(c.x-b.x)<2.35&&!b.launch&&!b.warn)goal=c.x+(Math.abs(c.x)>4?-Math.sign(c.x):b.x>=c.x?1:-1)*3.15
    }
    if(b.police&&lead< -2.8){targetSpeed=Math.min(97,p.v+13);b.nitro=true}
    const line=botLine(this,b,goal,targetSpeed)
    const throttle=b.stun?0:b.nitro||b.surge?29:hunt?20.7:16.5+i*.78
    b.v+=clamp((line.targetSpeed-b.v)*(hunt?4.6:2.1),-22,throttle)*dt
    const bend=curvature(b.s,t.curve)
    const lateral=clamp((line.goal-b.x)*(hunt?4:2.2),-7.2,7.2)-bend*b.v*b.v*.04
    b.vx=damp(b.vx,b.stun||b.slip?0:b.air||b.ramp?lateral*.14:lateral,hunt?7:4.2,dt)
    this.moveX(b,dt)
    const old=b.s
    b.s+=b.v*dt/clamp(1-b.x*bend,.9,1.11)
    surface(this,b,old,dt)
    b.lean=damp(b.lean,clamp(b.vx*.12+bend*b.v*.56,-.83,.83),6,dt)
    if(!b.cd&&!b.stun&&!b.slip&&!b.attack&&hunt&&available(b)){
      let w=[KICK,b.equip,b.equip,FIST][(b.turns+i)%4]
      if(w===FIST&&!reaches(b,victim,w))w=b.equip===FIST?KICK:b.equip
      if(!reaches(b,victim,w)&&b.equip!==FIST&&Math.abs(victim.s-b.s)>1.45)w=b.equip
      if(reaches(b,victim,w)){
        b.turns++
        b.target=victim
        const wind=(w===FIST?.32:w===KICK?.43:.49)-this.id*.025
        windUp(b,w,Math.sign(victim.x-b.x)||1,wind,victim)
        b.cd=b.police?1.76:(victim===p?2.46:1.78)+i*.084-(b.grudge?.53:0)-this.id*.16
        if(victim===p)this.emit('warning',{b,w})
      }
    }
    if(b.s>=t.len){b.done=time;b.s=t.len+5}
  }
}
