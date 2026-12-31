import {corners,curvature,height,pitch} from './routes.js'

export const powers={banana:'香蕉皮',dash:'火箭冲刺',shield:'防护罩'}
const cap=(x,a,b)=>Math.max(a,Math.min(b,x))
const gravity=22
const lanes=[
  [0,-3.25,3.4,0,-3.25],
  [0,3.25,-3.25,3.25,0],
  [0,-3.25,3.25,-3.25,3.25],
  [0,3.25,-3.25,0,-3.25]
]
export function arcadeRider(){
  return {y:0,vy:0,air:false,ramp:null,slip:0,skidDir:1,drift:0,driftDir:0,driftLock:0,
    surge:0,shield:0,land:0,trick:0,airtime:0,lastPad:null}
}
export function prepare(r){
  r.ramps=[];r.pads=[];r.rings=[];r.boxes=[];r.bananas=[]
  r.stats={jumps:0,rings:0,tricks:0,drifts:0,traps:0}
  r.power='banana';r.powerIndex=0;r.actionHeld=false
  r.turns=corners[r.id]
  // Leave two routes through each stunt section, with a clean landing zone.
  for(const [i,base] of [0,850,1710,2580,3440].entries()){
    const x=lanes[r.id][i],s=base+(i===0?129:79),side=x?Math.sign(x):i%2?1:-1
    const length=11,lip=s+length
    r.ramps.push({x,s,length,width:i===0?6.2:5.1,height:1.72})
    r.pads.push({x:-side*4.85,s:s+2,width:3.35,length:12})
    r.rings.push({x,s:lip+38,y:6.25,taken:false})
    r.bananas.push({x,s:lip+31},{x:cap(x+2.2*side,-6,6),s:lip+42})
    r.bananas.push({x:-side*4.5,s:lip+63})
    const row=base+(i===0?295:235)
    for(const bx of [-3.85,0,3.85])r.boxes.push({x:bx,s:row,taken:false})
    if(i)r.bananas.push({x:side*2.4,s:base+22})
  }
  for(const [i,c] of r.turns.entries()){
    if(i%2===0)r.bananas.push({x:c.dir*3.5,s:c.start+(c.end-c.start)*.51})
    if(i%2===1)r.pads.push({x:c.dir*2.2,s:c.end-14,width:3.8,length:10})
  }
  // Keep ordinary repair and nitro icons away from the jump lane and the item rows.
  r.items=r.items.filter(o=>!r.ramps.some(a=>o.s>a.s-20&&o.s<a.s+127)&&
    ![...r.boxes,...r.bananas,...r.pads].some(a=>Math.abs(a.s-o.s)<20))
  for(let i=0;i<r.items.length;i++)r.items[i].kind=i%3===1?'hp':'boost'
}
export function upcoming(r,a=r.p){
  return r.turns.find(c=>c.end>a.s)
}
export function clearRide(a){
  a.y=a.vy=a.trick=a.slip=a.shield=a.surge=a.drift=a.driftDir=a.airtime=a.land=0
  a.air=false;a.ramp=null;a.preTrick=false
}
export function block(r,a){
  if(!a.shield)return false
  a.shield=0;a.inv=.72
  r.emit('blocked')
  return true
}
function burst(a,seconds,add){
  a.surge=Math.max(a.surge,seconds)
  a.v=Math.max(a.v,Math.min(92,a.v+add))
}
function aerial(r,p){
  if(!p.trick&&p.vy> -3&&p.air){
    p.trick=.001
    r.emit('trick')
  }
}
export function usePower(r,input){
  const p=r.p,fire=input.action&&!r.actionHeld
  r.actionHeld=!!input.action
  if(!fire||p.out||p.slip)return
  if(p.air){aerial(r,p);return}
  if(p.ramp){p.preTrick=true;return}
  const kind=r.power
  if(!kind)return
  if(kind==='banana')r.bananas.push({s:p.s-2.4,x:p.x,owner:p,ttl:15})
  if(kind==='shield')p.shield=6
  if(kind==='dash')burst(p,1.42,18)
  r.power=null;r.emit('power',{kind})
}
function skid(r,a,peel){
  if(block(r,a))return
  a.skidDir=Math.sign(a.x-peel.x)||1;a.slip=.73;a.v*=.57
  a.push=a.skidDir*5.8;a.stun=.48;a.vx*=.15
  a.nitro=false;a.surge=a.drift=a.warn=a.attack=0;a.target=null
  a.guard=.51
  if(a===r.p)r.emit('slip')
  else if(peel.owner===r.p){
    r.stats.traps++;r.p.boost=Math.min(100,r.p.boost+12)
    r.emit('trap',{b:a})
  }
}
function jump(r,a,ramp){
  a.ramp=null;a.air=true;a.airtime=0;a.y=ramp.height
  // World-space vertical velocity includes the tangent of the road at takeoff.
  a.vy=cap(10.1+a.v*.038,10.6,13.4)+a.v*Math.tan(pitch(a.s,r.id))
  a.takeoff=a.s;a.trick=0
  if(a===r.p){
    r.stats.jumps++;r.emit('takeoff')
    if(a.preTrick)aerial(r,a)
    a.preTrick=false
  }
}
function flight(r,a,old,dt){
  a.airtime+=dt
  a.y+=a.vy*dt-gravity*dt*dt*.5+height(old,r.id)-height(a.s,r.id)
  a.vy-=gravity*dt
  if(a.trick)a.trick=Math.min(1,a.trick+dt/.56)
  if(a===r.p)for(const ring of r.rings){
    if(ring.taken||old>ring.s||a.s<ring.s)continue
    if(Math.hypot(a.x-ring.x,a.y+.9-ring.y)<2.07){
      ring.taken=true;r.stats.rings++;a.boost=Math.min(100,a.boost+22)
      r.emit('ring')
    }
  }
  if(a.y>0)return
  const trick=a.trick===1
  a.y=a.vy=a.airtime=a.trick=0;a.air=false;a.land=.25
  if(trick){burst(a,1.03,13);r.stats.tricks++}
  if(a===r.p)r.emit('land',{trick,meters:Math.round(a.s-a.takeoff)})
}
export function surface(r,a,old,dt){
  if(a.out||a.done||a.retire)return
  if(a.air){flight(r,a,old,dt);return}
  if(!a.ramp&&!a.slip){
    const board=r.ramps.find(q=>old<=q.s&&a.s>=q.s&&Math.abs(a.x-q.x)<q.width/2)
    if(board)a.ramp=board
  }
  if(a.ramp){
    const ramp=a.ramp
    a.x=cap(a.x,ramp.x-ramp.width*.5,ramp.x+ramp.width*.5)
    a.y=ramp.height*(a.s-ramp.s)/ramp.length
    if(a.s>=ramp.s+ramp.length)jump(r,a,ramp)
    return
  }
  for(const pad of r.pads){
    if(a.lastPad===pad||a.s<pad.s||a.s>pad.s+pad.length||Math.abs(a.x-pad.x)>pad.width*.5)continue
    a.lastPad=pad
    if(!a.slip){
      burst(a,.86,12)
      if(a===r.p)r.emit('pad')
    }
  }
  if(!a.inv&&!a.slip)for(const peel of r.bananas){
    if(peel.taken||peel.owner===a||Math.abs(a.s-peel.s)>1.04||Math.abs(a.x-peel.x)>1.17)continue
    peel.taken=true;skid(r,a,peel);break
  }
  if(a!==r.p)return
  for(const box of r.boxes){
    if(box.taken||Math.abs(a.s-box.s)>1.1||Math.abs(a.x-box.x)>1.5)continue
    box.taken=true
    const choice=(r.powerIndex++ + r.id + Math.sign(box.x)+3)%3
    const next=['shield','dash','banana'][choice]
    if(r.power)a.boost=Math.min(100,a.boost+10)
    r.power=next;r.emit('crate',{kind:r.power});break
  }
}
export function drive(r,input,dt){
  const p=r.p,model=r.bike,corner=upcoming(r),bend=curvature(p.s,r.id)
  const inCorner=corner&&p.s>=corner.start
  p.steer=input.steer||0
  const steer=p.steer*(p.slip?.09:p.stun?.42:p.air?.34:p.ramp?.22:1)
  const drift=inCorner&&input.brake&&p.steer*corner.dir>.5&&p.v>24&&!p.air&&!p.stun&&!p.slip&&!p.driftLock
  if(drift){
    p.driftDir=corner.dir
    p.drift=Math.min(1,p.drift+dt*1.12)
  }else if(p.drift){
    if(p.drift>=.45&&!p.stun&&!p.slip&&!p.wall&&(!input.brake||!inCorner)){
      burst(p,.36+p.drift*.62,5+9*p.drift)
      r.stats.drifts++;p.driftLock=.75;r.emit('driftBoost')
    }
    p.drift=p.driftDir=0
  }
  p.nitro=!!(input.nitro&&!input.brake&&!p.slip&&!p.surge&&p.boost>(p.nitro?0:13))
  p.boost=cap(p.boost+(p.nitro?(model.electric?-20:-27):model.electric?4.4:2.25)*dt,0,100)
  const boosted=p.nitro||p.surge>0
  let top=(model.top-pitch(p.s,r.id)*37)*(boosted?1.26:input.gas?1:.855)
  const scrubbing=inCorner&&!drift&&Math.abs(bend)>.003
  if(scrubbing){
    const margin=p.steer*corner.dir>0?12:2
    top=Math.min(top,corner.speed+margin)
  }
  const accel=p.air?-.8:p.slip?-2:drift?cap((corner.speed-p.v)*3,-30,8):input.brake?-36:
    p.v>top?(scrubbing?-30:-11):boosted?36:model.accel*(input.gas?1:.8)
  p.v=cap(p.v+accel*dt,0,Math.max(top,p.v))
  // Outward velocity grows with speed squared. A controlled drift trades speed for grip.
  const slip=cap(bend*p.v*p.v*.126,-15,15)
  const lateral=drift?corner.dir*(2.6-p.drift*.98):steer*model.steer*(.3+.7*Math.min(1,p.v/24))-slip
  p.vx+=(lateral-p.vx)*(1-Math.exp(-(drift?9:7.5)*dt))
  r.moveX(p,dt)
  const bank=drift?corner.dir*.93:cap(steer*.52+bend*p.v*.53,-.84,.84)
  p.lean+=(bank-p.lean)*(1-Math.exp(-7*dt))
  // Shorter inner line, wider outer line.
  const was=p.s
  p.s+=p.v*dt/cap(1-p.x*bend,.9,1.11)
  surface(r,p,was,dt)
  r.high=Math.max(p.v,r.high)
  return steer
}
export function botLine(r,b,goal,targetSpeed){
  const c=upcoming(r,b),ahead=c?c.start-b.s:Infinity
  if(ahead<85){
    const catchup=cap((r.p.s-b.s-12)/4,0,22)*cap((r.track.len-b.s-220)/550,0,1)
    const speed=c.speed+1.55*b.i-3+1.5*r.id+catchup
    targetSpeed=Math.min(targetSpeed,Math.sqrt(speed*speed+2*18*Math.max(ahead-7,0)))
    if(ahead<34&&!b.warn)goal=.5*goal+(ahead>0?-1.6:2.05)*c.dir
  }
  for(const a of r.bananas){
    if(a.taken||a.s-b.s<1||a.s-b.s>29||Math.abs(b.x-a.x)>2||b.launch||b.warn||b.i%3===0)continue
    goal=a.x+2.45*(Math.abs(a.x)>4?-Math.sign(a.x):Math.sign(b.x-a.x)||1)
  }
  if(b.surge&&ahead>55)targetSpeed=Math.max(targetSpeed,83)
  return {goal,targetSpeed}
}
