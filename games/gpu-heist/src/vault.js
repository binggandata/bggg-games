import {Vector3} from 'three'
import {clamp,dist} from './data.js'
import {bodyScale} from './allegiance.js'

// Each attack snapshots its paths once. Effects, warnings and hits all refer
// to that same geometry, including the obstruction at the end of each ray.
const dir=new Vector3()
export function initVault(b){
  b.vault={phase:'hunt',left:1.18,duration:1.18,lanes:[],side:1,cycle:0,atRisk:false}
}
function phase(b,name,duration){
  const v=b.vault
  v.phase=name
  v.left=v.duration=duration
  if(name!=='beam'){
    v.lanes.length=0
    v.atRisk=false
    v.lock=null
  }
  b.burst=0
}
export function interruptVault(g,b){
  if(b.vault?.phase!=='charge')return false
  b.vault.nextDash=false
  phase(b,'vent',2.6)
  g.spatial('vent',b)
  return true
}
export function overclock(b){
  const v=b.vault
  // Cut the first opening short and move immediately. Never replace a
  // warning that the player is already reacting to with a different ray.
  if(!v)return
  if(v.phase==='charge'||v.phase==='beam')v.nextDash=true
  else if(v.phase!=='dash')phase(b,'hunt',0)
}
export function armour(b,head){
  switch(b.vault?.phase){
    case 'dash':return .30
    case 'charge':return .08
    case 'beam':return .22
    case 'vent':return head?1.18:.88
    case 'hunt':return .46
    default:return 1
  }
}
function startCharge(g,b,target,follow=false){
  const v=b.vault
  phase(b,'charge',follow?1.12:b.rage?1.32:1.62)
  v.follow=follow
  v.cycle++
  v.lock=target
  v.aim=Math.atan2(target.x-b.x,target.z-b.z)
  const d=Math.max(.1,dist(b,target))
  const y=1.81
  const slope=((target.y||0)+1.25*bodyScale(g,target)-y)/d
  const fan=clamp(Math.atan2(3.05,d),.12,.5)
  const origin={x:b.x,y,z:b.z}
  for(const offset of (b.rage&&!follow?[-fan,0,fan]:[0])){
    dir.set(Math.sin(v.aim+offset),slope,Math.cos(v.aim+offset)).normalize()
    const length=g.phys.ray(origin,dir,55)
    v.lanes.push({...origin,ex:b.x+length*dir.x,ey:y+length*dir.y,
      ez:b.z+length*dir.z,radius:b.rage?.81:.94})
  }
  g.spatial('charge',b)
}
// A cloak belongs to a single player. Re-evaluate it even after the
// cannon or a guard has locked on, independently of the next AI scan.
export function targetable(g,u){
  return u?.hp>0&&!u.disconnected&&!(u===g.p?g.active(2):u.remote&&u.roleId===2&&u.active>0)
}
// A unit's centre must be inside a marked lane and have an unobstructed
// path to the emitter. A nearby wall can shelter someone at a lane's edge.
export function exposed(g,v,u){
  if(!targetable(g,u))return false
  for(const lane of v.lanes){
    const {x,y,z,ex,ey,ez,radius}=lane
    const dx=ex-x,dz=ez-z,len2=dx*dx+dz*dz
    if(len2<.01)continue
    const k=((u.x-x)*dx+(u.z-z)*dz)/len2
    if(k<0||k>1||Math.hypot(x+k*dx-u.x,z+k*dz-u.z)>radius)continue
    const h=y+(ey-y)*k
    if(h<(u.y||0)-.1||h>(u.y||0)+1.9*bodyScale(g,u)+.12)continue
    dir.set(u.x-x,h-y,u.z-z)
    const range=dir.length()
    if(g.phys.ray(lane,dir.normalize(),range)>=range-.01)return true
  }
  return false
}
function discharge(g,b){
  const v=b.vault
  phase(b,'beam',.22)
  b.flash=1
  g.spatial('cannon',b)
  // Crossing two rays at close range still applies just one impact.
  const targets=g.controlled?[...g.team,g.controlled]:g.team
  for(const u of targets){
    if(!u.hp||!exposed(g,v,u))continue
    const damage=v.follow?52:v.lanes.length===3?66:56
    if(u.hacked)g.hitBot(u,damage,false,b)
    else g.hurt(damage,u,b,null,false,'beam')
  }
}
function startDash(g,b,target){
  const v=b.vault
  const d=dist(b,target)||1,ux=(target.x-b.x)/d,uz=(target.z-b.z)/d
  const reach=b.rage?3.85:3.25
  // Probe a move on both sides. Favour an open firing angle that doesn't
  // crowd the player's escape path or put the mech inside the vault door.
  let best=-Infinity
  for(const side of [-v.side,v.side]){
    const end={x:b.x,z:b.z}
    const bias=clamp((d-8)*.16,-1.6,1.1)
    g.phys.move(end,-uz*side*reach+ux*bias,ux*side*reach+uz*bias,1.01,0,3.5)
    end.z=clamp(end.z,-20.15,-11.95)
    const y=1.81
    dir.set(target.x-end.x,(target.y||0)+1.25*bodyScale(g,target)-y,target.z-end.z)
    const range=dir.length()
    const clear=g.phys.ray({x:end.x,y,z:end.z},dir.normalize(),range)>=range-.04
    const score=dist(b,end)+(clear?4:0)-Math.abs(end.x)*.33+(side!==v.side?.51:0)
    if(score>best){
      best=score
      v.dx=end.x-b.x;v.dz=end.z-b.z;v.nextSide=side
    }
  }
  v.side=v.nextSide
  phase(b,'dash',b.rage?.46:.56)
  g.spatial('surge',b)
}
// Called once per simulation step. Only the hunt phase also uses normal
// bursts. Avoid handing a live target to pose during telegraphs or recovery.
export function vaultStep(g,b,target,dt){
  if(!b.vault)initVault(b)
  const v=b.vault
  const blinded=g.amnesiaUntil>g.t
  const locked=v.phase==='charge'
  if(blinded||!targetable(g,target))target=null
  if(locked&&(blinded||!targetable(g,v.lock)||b.stun))interruptVault(g,b)
  if(v.phase==='hunt'){
    if(!target){
      if(!b.stun&&!blinded&&Math.abs(b.x)>.15)
        g.phys.move(b,-Math.sign(b.x)*dt*1.85,0,1.01,0,3.5)
      return
    }
    v.left-=dt
    if(v.left<=0)startDash(g,b,target)
    else{
      const d=dist(target,b)||1,ux=(target.x-b.x)/d,uz=(target.z-b.z)/d
      const side=v.side*(b.rage?1.55:1.08)
      const pace=dt*b.speed,forward=clamp((d-8)*.35,-.82,.84)
      g.phys.move(b,(ux*forward-uz*side)*pace,(uz*forward+ux*side)*pace,1.01,0,3.5)
      b.z=clamp(b.z,-20.15,-11.95)
    }
    return
  }
  const before=v.left
  v.left=Math.max(0,v.left-dt)
  if(v.phase==='dash'){
    if(!b.stun&&!blinded){
      const amount=.5*(Math.cos(Math.PI*v.left/v.duration)-Math.cos(Math.PI*before/v.duration))
      g.phys.move(b,v.dx*amount,v.dz*amount,1.01,0,3.5)
      b.z=clamp(b.z,-20.15,-11.95)
    }
    if(!v.left){
      if(target){startCharge(g,b,target);v.atRisk=exposed(g,v,g.p)}
      else phase(b,'hunt',.5)
    }
  }else if(v.phase==='charge'){
    v.atRisk=exposed(g,v,g.p)
    if(before>.42&&v.left<=.42)g.spatial('armed',b)
    if(!v.left)discharge(g,b)
  }else if(v.phase==='beam'&&!v.left){
    // Overclock fires a second, newly signalled single shot. Losing sight
    // during the first volley denies the mech a follow-up lock.
    if(v.lanes.length===3&&target){
      startCharge(g,b,target,true)
      v.atRisk=exposed(g,v,g.p)
    }else if(v.nextDash){
      v.nextDash=false
      phase(b,'hunt',.28)
    }else{
      phase(b,'vent',b.rage?2.12:2.25)
      g.spatial('vent',b)
    }
  }else if(v.phase==='vent'&&!v.left){
    phase(b,'hunt',b.rage?1.65:2.24)
    b.cd=.36
  }
}
