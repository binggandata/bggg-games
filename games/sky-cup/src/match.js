// Simulation in metres, seconds and court coordinates. It has no DOM / renderer
// dependency so a replay or a test can drive exactly the same rules as the game.
import {cast,repel,updateDuel} from './duel.js'
import {Vector3} from 'three'
import {gates,end} from './stadium.js'

const {min,max,hypot,abs,sin,cos,PI,exp}=Math
const vec=(...v)=>new Vector3(...v)
const clamp=(v,lo,hi)=>max(lo,min(v,hi))
const rate=(hz,dt)=>1-exp(-hz*dt)
const post=(i,z=end)=>vec(...gates[i],z)
const body=()=>({p:vec(),v:vec(),commit:0,rest:0})
const speedTo=(r,dest,speed,turn,dt)=>{
 const diff=dest.clone().sub(r.p)
 diff.multiplyScalar(min(6,speed/max(.001,diff.length())))
 r.v.lerp(diff,rate(turn,dt))
 r.p.addScaledVector(r.v,dt)
}
export const LIMIT=-end-14,HALF_WIDTH=52,ROUND_TIME=105
// Curved shoulders keep the chase camera clear of the lower stands.
export function widthAt(z){
 const f=clamp((abs(z)-70)/(LIMIT-70),0,1)
 return HALF_WIDTH-18*f*f
}
function edge(v){
 v.z=clamp(v.z,-LIMIT,LIMIT)
 const w=widthAt(v.z)
 v.x=clamp(v.x,-w,w);v.y=clamp(v.y,5,30)
 return v
}
function nearest(p){
 return gates.map(([x,y],i)=>({x,y,i,error:hypot(x-p.x,y-p.y)})).sort((a,b)=>a.error-b.error)[0]
}
export const angleDelta=(goal,current)=>Math.atan2(sin(goal-current),cos(goal-current))
const noInput={x:0,h:0,forward:0,boost:false}
export const RANGE=37
export class Match{
 constructor(audio=()=>{}){
  this.audio=audio
  this.team=[body(),body(),body()];this.foes=[body(),body()]
  this.keeper=body();this.home=body();this.ball=vec();this.fly=vec()
  this.start(0,0)
 }
 start(level,selection){
  Object.assign(this,{level,selection,score:0,against:0,target:[40,60,80][level],time:ROUND_TIME,clock:0,sequence:0,
   casts:0,hits:0,parries:0,hitsTaken:0,boltCd:0,wardCd:0,steals:0,goals:0,lost:0,attempts:0,saved:0,homeSaves:0,turnovers:0,passes:0,interceptions:0,flight:false,caught:false,done:false,notice:'',noticeTime:0})
  this.serve()
 }
 get player(){return this.team[this.owner]}
 get carrier(){return this.foes[this.thief]}
 get won(){return this.score>=this.target&&this.score>this.against}
 get defending(){return this.phase==='defend'||this.phase==='counterShot'}
 get reach(){return this.owner===1?5.6:4.45}
 get tackleReady(){return this.phase==='defend'&&this.tackleCd<=0&&this.player.p.distanceTo(this.carrier.p)<this.reach&&this.front(this.carrier.p.clone().sub(this.player.p))>-.48}
 get closest(){
  const p=this.player.p
  return this.foes.reduce((a,b)=>a.p.distanceToSquared(p)<b.p.distanceToSquared(p)?a:b)
 }
 say(text,seconds=1){this.notice=text;this.noticeTime=seconds}
 serve(){
  this.sequence++
  Object.assign(this,{heading:0,bank:0,turn:null,reverseHeld:false,runTime:0,steering:0,
   bolts:[],bursts:[],telegraph:null,ward:0,dazed:0,casting:0,enemyCd:.64,windup:null})
  Object.assign(this,{phase:'attack',owner:this.selection,thief:0,shot:null,elapsed:0,playTime:0,tracking:false,ready:false,lock:0,
   immunity:0,tackleCd:0,passCd:0,stamina:1,cooling:0,boosting:false,aimTime:0,watch:-1,rail:1,noticeTime:0})
  for(let r of [...this.team,...this.foes,this.keeper,this.home]){r.v.set(0,0,0);r.commit=r.rest=r.stun=0}
  this.player.p.set(0,15,6)
  this.wings().forEach(({r,target})=>r.p.copy(target))
  const s=this.sequence%2?1:-1
  this.foes[0].p.set(s*(6+this.sequence%3),14+this.sequence%4,-26)
  this.foes[1].p.set(-s*13,17,-80)
  this.home.p.copy(post(1,-end-3))
  this.keeper.p.copy(post([1,2,0,1][(this.sequence-1)%4],end+3))
  this.ball.copy(this.hand())
  if(!this.flight&&(this.time<=25||this.goals>=3)){
   this.flight=this.tracking=true;this.phase='chase';this.fly.set(-5,17,-9)
   this.say('金色飞贼出现了！',1.25);this.audio('chase')
  }
 }
 front(d){return sin(this.heading)*d.x-cos(this.heading)*d.z}
 right(d){return cos(this.heading)*d.x+sin(this.heading)*d.z}
 pan(point){return clamp(this.right(point.clone().sub(this.player.p))/10,-.83,.83)}
 hand(r=this.player){
  const a=r===this.player?this.heading:0
  return r.p.clone().add(vec(.55*cos(a)+.93*sin(a),.52,.55*sin(a)-.93*cos(a)))
 }
 cast(type){cast(this,type)}
 aboutFace(){
  if(this.done||!['attack','defend','chase'].includes(this.phase))return
  if(this.turn){
   // A close-range steal can happen just before the first turn finishes.
   // Keep a fresh tap to turn back upfield when possession has changed.
   if(this.phase!==this.turn.phase)this.turn.again=true
   return
  }
  const sign=this.bank<-.12?-1:1
  this.turn={from:this.heading,amount:PI*sign,age:0,phase:this.phase}
  this.steering=0
 }
 drag(angle){
  if(!this.turn&&['attack','defend','chase'].includes(this.phase))this.steering+=angle
 }
 wings(){
  const p=this.player.p
  return this.team.filter(r=>r!==this.player).map((r,i)=>{
   const side=i?1:-1
   // Keep two viable lanes even with the ball carrier on a sideline.
   const x=clamp(p.x*.72+side*14,-48,48)
   const y=clamp(p.y*.35+(abs(x)<7?13.6:8.5)+sin(this.clock*1.85+side)*1.12,7,24)
   const z=p.z+(this.defending?6:-10)+side*2.4*sin(this.clock*1.9)
   return {r,target:edge(vec(x,y,z))}
  })
 }
 move(dt,{x=0,h=0,forward=0,boost=false}){
  const r=this.player,reverse=forward<-.38
  if(reverse&&!this.reverseHeld)this.aboutFace()
  this.reverseHeld=reverse
  const previous=this.heading
  if(this.turn){
   const f=min(1,(this.turn.age+=dt)/.395)
   this.heading=this.turn.from+this.turn.amount*f*f*(3-2*f)
   if(f>=1){
    const again=this.turn.again
    this.turn=null
    if(again)this.aboutFace()
   }
  }else{
   const d=this.steering*rate(22,dt)
   this.steering-=d
   this.heading+=x*(2.12+.72*abs(x))*dt+d
   // Holding the U-turn control lets the rider follow the ball carrier's
   // jinks. Steering manually always takes priority.
   if(reverse&&this.defending&&abs(x)<.1&&abs(d)<.0001){
    const dest=this.carrier.p.clone().addScaledVector(this.carrier.v,.26).sub(r.p)
    const aim=Math.atan2(dest.x,-dest.z)
    this.heading+=clamp(angleDelta(aim,this.heading),-4.7*dt,4.7*dt)
    if(!h)h=clamp(dest.y*.47,-.65,.65)
   }
  }
  const spin=(this.heading-previous)/dt
  this.bank+=(clamp(spin/2.8,-1,1)-this.bank)*rate(11,dt)
  const throttle=this.turn?0:abs(forward)
  this.cooling-=dt
  this.boosting=boost&&this.stamina>0&&this.cooling<=0&&hypot(throttle,h)>.1
  if(this.boosting){
   this.stamina=max(0,this.stamina-dt*.58)
   if(!this.stamina)this.cooling=1.25
  }else this.stamina=min(1,this.stamina+dt*.245)
  const factor=(this.boosting?1.52:1)*(this.dazed>0?.34:1)/max(1,hypot(throttle,h*.74))
  const speed=throttle*18*factor
  const desired=vec(sin(this.heading)*speed,13.5*h*factor,-cos(this.heading)*speed)
  r.v.lerp(desired,rate(this.turn?28:throttle===0?21:14,dt))
  if(r.v.lengthSq()<.002)r.v.set(0,0,0)
  r.p.addScaledVector(r.v,dt)
  const limited=edge(r.p.clone())
  for(const k of ['x','y','z'])if(limited[k]!==r.p[k])r.v[k]=0
  r.p.copy(limited)
 }
 // The crosshair and the ball share the same impact point. Lateral inertia
 // and contact affect the throw, without a die roll or a snap to the centre.
 sight(){
  const {p,v}=this.player,depth=p.z-end,foe=this.closest,near=foe.p.distanceTo(p)
  const pressure=foe.stun>0?0:clamp((6-near)/4,0,1)
  const facing=cos(this.heading)>.25
  const length=depth/max(.25,cos(this.heading))
  const drift=(this.owner===2?.65:1)*(.075+.0038*depth)*(this.boosting?1.25:1)
  const aim=vec(p.x+sin(this.heading)*length+this.right(v)*drift,p.y+v.y*drift,end)
  const push=vec(p.x-foe.p.x,p.y-foe.p.y,0).normalize().multiplyScalar(pressure*2.75)
  aim.add(push)
  const g=nearest(aim),dist=hypot(g.x-p.x,g.y-p.y,depth)
  const pointed=facing&&abs(aim.x)<26
  const goalie=this.keeper.p
  const guarded=hypot(aim.x-goalie.x,aim.y-goalie.y-.6)<3.15+this.level*.23+max(0,dist-14)*.124
  return {aim,g,dist,pressure,near,guarded,pointed,aligned:pointed&&g.error<3.53,inRange:pointed&&dist<=RANGE}
 }
 pass(dir=0){
  if(this.phase!=='attack'||this.done||this.passCd>0)return
  const p=this.player.p
  const rating=r=>abs(dir)>.2?dir*this.right(r.p.clone().sub(p)):min(...this.foes.map(f=>r.p.distanceTo(f.p)))
  const receiver=this.wings().map(w=>w.r).sort((a,b)=>rating(b)-rating(a))[0]
  const a=this.hand(),b=this.hand(receiver),d=clamp(a.distanceTo(b)/37,.28,.59)
  this.shot={a,b,d,receiver:this.team.indexOf(receiver)}
  this.rail=this.right(b.clone().sub(p))>0?-1:1;this.phase='pass';this.elapsed=0
  this.audio('pass',this.pan(b))
 }
 act(){
  if(this.done)return
  if(this.phase==='chase'){
   if(this.ready){this.caught=true;this.shot={catchPoint:this.fly.clone()};this.result('抓到金色飞贼！  +20','catch',20)}
   else this.say('贴近飞贼，跟稳再抓',.5)
   return
  }
  if(this.phase==='defend'){
   if(this.tackleCd>0)return
   if(this.tackleReady){
    this.windup=null;this.steals++;this.phase='attack';this.immunity=.9;this.elapsed=0;this.passCd=0
    this.carrier.rest=.96;this.carrier.commit=0;this.carrier.v.multiplyScalar(.44)
    this.ball.copy(this.hand());this.say('抢断成功！',.75);this.audio('steal')
   }else{this.tackleCd=.47;this.say('够不着，再靠近些',.39)}
   return
  }
  if(this.phase!=='attack')return
  const {aim,dist,inRange,pointed}=this.sight()
  if(!pointed){this.say('先转向对方球门',.6);return}
  if(!inRange){this.say('距门 '+Math.ceil(dist)+' 米 · 进入 '+RANGE+' 米再投',.58);return}
  const a=this.hand(),d=a.distanceTo(aim)/45
  this.attempts++
  this.shot={a,b:aim,d,goalie:this.keeper.p.clone(),direction:Math.sign(aim.x-this.keeper.p.x)||1}
  this.phase='shot';this.elapsed=0;this.noticeTime=0
  this.audio('shoot',clamp((aim.x-a.x)*.13,-.55,.55))
 }
 // The first player presses; the second protects a passing lane and
 // takes over when nearer. A committed lunge cannot turn on a dime.
 press(dt,target=this.player.p,airborne=false){
  const {level,foes}=this,first=this.closest
  for(const [i,r] of foes.entries()){
   if(r.stun>0)continue
   const delta=r.p.distanceTo(target),press=airborne||r===first||delta<11
   r.rest-=dt;r.commit-=dt
   if(r.commit>0){r.p.addScaledVector(r.v,dt)}
   else if(r.rest>0){
    r.v.multiplyScalar(exp(-dt*5.2));r.p.addScaledVector(r.v,dt)
   }else{
    const dest=target.clone()
    // A second pressing line protects the final third instead of joining
    // the first tackle. It closes lanes without teleporting after a pass.
    const holding=i===1&&target.z-r.p.z>36&&r.p.z<-50&&delta>40
    if(holding){
     dest.set(clamp(target.x*.64+sin(this.clock*1.47)*6,-32,32),clamp(target.y+cos(this.clock*2)*2,8,25),-81)
    }else if(airborne){
     dest.lerp(this.shot.b,.18)
    }else if(press){
     dest.addScaledVector(this.player.v,.115+level*.044)
    }else{
     const wing=this.wings()[i===0?1:0].r
     dest.lerp(wing.p,.62)
     dest.z-=clamp(5-this.playTime*1.25,0,5)
     dest.x+=sin(this.clock*2+i)*1.2
    }
    const pace=holding?9:(press?13.5:10.3)+level*1.85
    if(!airborne&&press&&delta<7.3){
     r.v.copy(dest.sub(r.p)).normalize().multiplyScalar(19.7+level*1.9)
     r.commit=.42;r.rest=.89-level*.075
    }else speedTo(r,dest,pace,6.3+level*.8,dt)
   }
   edge(r.p)
  }
 }
 guard(dt){
  const r=this.keeper,p=this.player.p,g=nearest(p)
  if(g.i!==this.watch){this.watch=g.i;this.aimTime=0}
  this.aimTime+=dt
  const anticipate=clamp((this.aimTime-.21+this.level*.036)*2.5,0,1)
  const target=post(g.i,end+3)
  target.x+=clamp(p.x-g.x,-2,2)*.5;target.y+=clamp(p.y-g.y,-2,2)*.5-.5
  target.x+=sin(this.clock*3.2)*.55
  speedTo(r,target,(8.4+this.level*1.7)*anticipate,6,dt)
 }
 lose(who,intercept=false){
  this.thief=this.foes.indexOf(who);this.runTime=0
  this.phase='defend';this.windup=null;this.elapsed=0;this.tackleCd=.34;this.lost++
  this.shot=null;this.boosting=false
  if(intercept)this.interceptions++
  who.v.lerp(vec(0,0,6),.75);who.commit=0;who.rest=0
  this.breakSide=who.p.x>0?-1:1
  this.breakStart=who.p.clone()
  this.ball.copy(who.p)
  this.say(intercept?'球被截了！对方反击':'球被抢了！快回防',.82)
  this.audio('hit',clamp((who.p.x-this.player.p.x)/4,-.8,.8))
 }
 counter(dt){
  const r=this.carrier,side=this.breakSide
  if(r.stun<=0)this.runTime+=dt
  const u=this.runTime,p=this.breakStart
  // Approach a real shooting lane. Wider breaks taper back toward the posts.
  const progress=clamp((r.p.z-40)/70,0,1),lane=clamp(p.x*.54+side*9,-14,14)
  const x=p.x*exp(-u*.46)+side*(4.1*sin(u*2.22)+8*sin(u*.67))
  const dest=vec(x+(lane-x)*progress,clamp(p.y+sin(u*2.8)*2.4,9,23),r.p.z+10)
  if(r.stun<=0){
   speedTo(r,dest,(12.8+this.level*1.2)*(this.windup?.50:1),6,dt)
   edge(r.p)
  }else this.windup=null
  const support=this.foes[1-this.thief]
  if(support.stun<=0)speedTo(support,edge(r.p.clone().add(vec(-side*10,2,-3))),17,6,dt)
  this.ball.copy(r.p).add(vec(-.5,.52,.9))
  const k=this.home,g=nearest(r.p)
  const mark=post(g.i,-end-3);mark.y-=.55
  mark.x+=sin(this.clock*2)*.65
  speedTo(k,mark,8.4,6,dt)
  if(r.stun>0||u<1.6)return
  if(!this.windup){
   // No elapsed-time or distance-to-player shortcuts. The shooter must fly
   // within the same 37 m shooting range and remain there through the windup.
   const choices=gates.map((_,i)=>post(i,-end)).filter(b=>b.distanceTo(r.p)<=RANGE)
   if(choices.length<2&&r.p.z<LIMIT-2||!choices.length)return
   const opening=(this.lost+this.sequence+this.level)%3!==0&&this.player.p.distanceTo(r.p)>7
   const score=b=>b.distanceTo(r.p)-(opening?b.distanceTo(k.p)*.67:0)
   const b=choices.sort((a,b)=>score(a)-score(b))[0]
   this.windup={b,left:1.12-this.level*.10}
   this.audio('threat',this.pan(r.p))
  }else{
   const {b}=this.windup
   if(r.p.distanceTo(b)>RANGE){this.windup=null;return}
   if((this.windup.left-=dt)>0)return
   const a=this.ball.clone()
   this.windup=null
   if(a.distanceTo(b)>RANGE)return
   this.shot={a,b,d:a.distanceTo(b)/44,counter:true,direction:Math.sign(b.x-k.p.x)||1}
   this.phase='counterShot';this.elapsed=0;this.audio('shoot')
  }
 }
 result(text,cue,bonus=0){
  this.phase='result';this.elapsed=0;this.score+=bonus
  this.say(text,1.03);this.audio(cue)
 }
 airborne(dt){
  const {shot:s,phase}=this,pass=phase==='pass',counter=phase==='counterShot'
  const f=min(1,this.elapsed/s.d)
  this.ball.lerpVectors(s.a,s.b,f)
  this.ball.y+=sin(f*PI)*(pass?.94:counter?3.2:min(1.9,s.d*2.4))
  if(!counter){
   this.press(dt,this.ball,true)
   const block=this.foes.find(r=>r.stun<=0&&r.p.clone().add(vec(0,.47,0)).distanceTo(this.ball)<1.67+this.level*.15)
   if(block&&this.elapsed>.047){this.lose(block,true);return}
  }
  if(counter){
   const k=this.home
   if(this.elapsed>.22)speedTo(k,s.b.clone().add(vec(0,-.51,-3)),13,13,dt)
   if(k.p.clone().add(vec(0,.65,0)).distanceTo(this.ball)<2.6){
    s.guard=true;s.b=this.ball.clone();this.homeSaves++
    this.result('我方守门员扑出！','save');return
   }
  }
  if(!pass&&!counter){
   const k=this.keeper
   const reaction=.207-this.level*.036
   if(this.elapsed>reaction){
    const to=s.b.clone().add(vec(0,-.48,3))
    speedTo(k,to,13.6+this.level*2.1,14,dt)
   }else{k.p.addScaledVector(k.v,dt);k.v.multiplyScalar(exp(-dt*4))}
   const hit=k.p.clone().add(vec(0,.63,0))
   if(hit.distanceTo(this.ball)<2.55+this.level*.21){
    s.guard=true;s.b=this.ball.clone();this.saved++;this.result('守门员扑出！换个角度','block');return
   }
  }
  if(f<1)return
  if(pass){
   this.owner=s.receiver;this.passes++;this.phase='attack';this.elapsed=0
   this.player.v.multiplyScalar(.48);this.immunity=.24;this.passCd=.43
   this.say('传给了'+['哈利','罗恩','赫敏'][this.owner],.6)
   this.audio('receive',clamp((s.b.x-s.a.x)*.06,-.7,.7))
   this.shot=null
  }else if(counter){
   this.against+=10;this.turnovers++;this.result('对方反击得分  +10','block')
  }else if(nearest(this.ball).error<3.53){
   s.accurate=true;this.goals++;this.result('进球！  +10','goal',10)
  }else this.result('偏出球门','miss')
 }
 chase(dt){
  const u=this.elapsed
  this.fly.set(-5*cos(1.76*u)+6*sin(1.36*u),16+4.3*sin(u*1.8+.23),-9-4.08*u)
  const close=this.fly.distanceTo(this.player.p)<(this.owner===0?5.25:4.75)
  this.lock=clamp(this.lock+dt*(close?1:-2),0,1)
  this.ready=close&&this.lock>=(this.owner===0?.24:.37)
  if(u>=9)this.result('飞贼溜走了','miss')
 }
 resolve(dt){
  const s=this.shot,u=this.elapsed
  if(s?.d){
   this.ball.copy(s.b)
   if(s.guard)this.ball.add(vec(-9*s.direction*u,5*u-9*u*u,(s.counter?-13:13)*u))
   else this.ball.add(vec((s.b.x-s.a.x)*u*.54,-4*u-8*u*u,(s.counter?1:-1)*24*u))
  }
  if(this.tracking&&s?.catchPoint)this.fly.lerpVectors(s.catchPoint,this.hand(),1-exp(-9*u))
  if(u>1.08){
   if(this.score>=this.target||this.against>=this.target||this.time<=0)this.done=true
   else this.serve()
  }
 }
 tick(dt,input){
  this.elapsed+=dt;this.clock+=dt;this.playTime+=dt
  this.noticeTime-=dt;this.passCd-=dt;this.immunity-=dt;this.tackleCd-=dt
  updateDuel(this,dt)
  if(this.phase==='result'){this.resolve(dt);return}
  if(this.phase==='shot'||this.phase==='counterShot'){this.airborne(dt);return}
  this.time=max(0,this.time-dt)
  if(this.time<=0){this.done=true;return}
  if(this.phase==='pass'){this.airborne(dt);return}
  this.move(dt,input)
  if(this.phase==='chase'){this.chase(dt);return}
  for(const {r,target} of this.wings())speedTo(r,target,24,7,dt)
  this.guard(dt)
  if(this.phase==='defend'){this.counter(dt);return}
  this.press(dt)
  this.ball.copy(this.hand())
  const defender=this.foes.find(foe=>foe.stun<=0&&foe.p.distanceTo(this.player.p)<2.53+this.level*.135)
  if(this.immunity<=0&&defender){
   if(this.ward>0)repel(this,defender)
   else this.lose(defender)
  }
 }
 advance(seconds,input=noInput){
  // Substep so a fast shot or a sprint cannot skip a collision on slow frames.
  const n=max(1,Math.ceil(seconds*120-1e-8))
  for(let i=0;i<n&&!this.done;i++)this.tick(seconds/n,input)
 }
}
