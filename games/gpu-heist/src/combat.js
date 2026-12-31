import {patrol} from './patrol.js'
import {evasion} from './evasion.js'
import {vaultStep,targetable} from './vault.js'
import {friendly,bodyScale} from './allegiance.js'
import {labMotion} from './distill.js'
import {Vector3} from 'three'
import {march,starts,squadRoster,initSquad,planSquad} from './formation.js'
import {clamp,dist} from './data.js'
const V=Vector3
const sight=new V(),point=new V()
const player=(g,u)=>u===g.p||u?.remote
// Role selection is exclusive, so at most one player emits each field.
function emitter(g,id){
  if(g.p.hp&&g.special(id))return g.p
  return g.allies.find(a=>a.remote&&a.hp&&!a.disconnected&&a.roleId===id&&a.special>0)
}
function line(g,a,b,height=1.56){
  point.set(a.x,a.boss?2.21:(a.y||0)+height*bodyScale(g,a),a.z)
  sight.set(b.x,(b.y||0)+(b.boss?2.15:1.44*bodyScale(g,b)),b.z).sub(point)
  const len=sight.length()
  return g.phys.ray(point,sight.normalize(),len)>=len-.03
}
function pick(g,a,team,range){
  let best=null
  for(const b of team){
    if(!targetable(g,b)||friendly(g,a)===friendly(g,b))continue
    const distance=dist(a,b)
    if(g.coopRoster&&distance>range)continue
    const d=distance*(player(g,b)?.79:1)*(b===a.target?.88:1)
    if(d<range&&line(g,a,b)){range=d;best=b}
  }
  return best
}
export function setupTeam(g){
  for(const model of g.teammates.values())model.root.visible=false
  g.feed=[]
  g.eliminations=[]
  for(const b of g.bots)b.hunt=b.trackedTarget=null
  g.allies=squadRoster(g).map((name,i)=>{
    const model=g.teammates.get(name)
    const [x,z]=starts[i]
    model.root.visible=true
    model.root.position.set(x,0,z);model.root.rotation.y=Math.PI
    model.update(0)
    return {name,model,x,z,i,ally:true,hp:85,max:85,cd:1.23+.18*i,burst:0,flash:0,bump:0,target:null}
  })
  g.team=[g.p,...g.allies]
  initSquad(g)
  g.scanAt=0;g.lastShot={ally:0,enemy:0,boss:0}
}
export function down(g,who,from,head=false){
  g.eliminations.push(who)
  g.feed.push({from:from.name,to:who.name,head,friendly:friendly(g,from),victimOurs:friendly(g,who),at:g.t})
  if(g.feed.length>4)g.feed.shift()
}
function shoot(g,a,target){
  const {ally,boss}=a,ours=friendly(g,a)
  const support=ally&&a.role==='支援'
  if(a.burst<=0)a.burst=ally?(support?3:2):a.shots+(a.rage?2:0)
  a.flash=1
  const pos=a.model.muzzle.getWorldPosition(new V())
  const againstPlayer=!ours&&player(g,target)
  // A deliberate shot needs a steady target and time to sight in. The
  // physical trajectory, including any later movement, decides the hit.
  const precise=againstPlayer&&target.onFloor!==false&&target.steady>=.43&&a.tracked>=.34&&a.preciseAt<=g.t
  if(precise)a.preciseAt=g.t+(boss?1.15:1.48)
  const height=target.boss?2.13:(precise?1.65:1.19)*bodyScale(g,target)
  const aim=new V(target.x,(target.y||0)+height,target.z).sub(pos)
  const speed=boss?28:ally?24:ours?18:23
  const d=aim.length()
  // Lead a moving target, but lose the prediction when
  // the predicted point would put the shot into a wall.
  if((ours||againstPlayer)&&target.vx!=null){
    const lead=ours?Math.min(d/speed,.55):Math.min(d/speed*.56,.33)
    const next=aim.clone()
    next.x+=target.vx*lead
    next.z+=target.vz*lead
    if(againstPlayer&&!target.onFloor&&target.vy!=null){
      next.y+=Math.max(-(target.y||0),target.vy*lead-10*lead*lead)
    }
    const range=next.length()
    if(g.phys.ray(pos,next.normalize(),range)>=range-.03)aim.copy(next).multiplyScalar(range)
  }
  const err=(precise?.013:ally?(support?.022:.032):boss?.017:ours?.022:.019)*d
  aim.x+=(Math.random()-.5)*err*2;aim.y+=(Math.random()-.5)*err;aim.z+=(Math.random()-.5)*err*2
  if(boss&&!precise&&a.rage&&a.burst%2===0)aim.x+=a.burst===2?-1:1
  aim.normalize()
  const range=g.phys.ray(pos,aim,boss?55:42)
  const dmg=(ally?(support?10:8)*(g.active(8)?1.6:1):a.dmg)*(a.stats?a.stats.power/100:1)
  if(g.phys.ray({x:a.x,y:pos.y,z:a.z},sight.set(pos.x-a.x,0,pos.z-a.z).normalize(),Math.hypot(pos.x-a.x,pos.z-a.z))>=Math.hypot(pos.x-a.x,pos.z-a.z)-.04){
    g.fx.bolt(pos,aim,ours?'#79eaff':'#ff774f',speed,dmg,range,a)
    g.fx.burst(pos,ours?'#e5ffff':'#ff915a',3,1.7)
    const channel=boss?'boss':ours?'ally':'enemy'
    if(g.t>=g.lastShot[channel]&&dist(g.p,a)<46){
      g.spatial(channel,a)
      g.lastShot[channel]=g.t+(ours?.105:.075)
    }
  }
  a.cd=--a.burst>0?(boss?.17:.18):ally?1.26+a.i*.066:a.period*(a.rage?.64:1)
}
function pose(g,a,dt,target,motion,angle){
  a.flash=Math.max(0,a.flash-dt*8);a.bump=Math.max(0,a.bump-dt*6)
  const root=a.model.root
  root.position.set(a.x,0,a.z)
  const yaw=target?Math.atan2(target.x-a.x,target.z-a.z):angle
  const diff=yaw-root.rotation.y
  root.rotation.y+=Math.atan2(Math.sin(diff),Math.cos(diff))*clamp(dt*14)
  a.cd-=dt
  if(!a.ally){
    // Never carry a precision lock across two players or a lost sightline.
    const lock=target&&player(g,target)&&line(g,a,target)?target:null
    a.tracked=lock?(a.trackedTarget===lock?a.tracked+dt:dt):0
    a.trackedTarget=lock
  }
  if(!target||a.jammed){a.cd=Math.max(a.ally?.4:.48,a.cd);a.burst=0}
  else if(a.cd<=0&&Math.cos(diff)>.956&&line(g,a,target))shoot(g,a,target)
  a.model.update(g.t,motion,a.flash,a.bump,a.rage)
}
// A converted guard can cross a blind corner to confront a former teammate.
// Only pick() may turn a waypoint into an actual firing target.
function advance(g,b){
  if(!b.hunt||b.hunt.next<=g.t||b.hunt.map!==g.phys||!b.hunt.foe?.hp){
    let foe=null,best=36
    for(const u of g.bots){
      if(u.hacked||!u.hp)continue
      const d=dist(u,b)
      if(d<best){foe=u;best=d}
    }
    if(!foe)return null
    b.hunt={foe,path:g.phys.path(b,foe),next:g.t+.75,map:g.phys}
  }
  const path=b.hunt.path
  while(path.length&&dist(b,path[0])<.13)path.shift()
  return path[0]
}
export function battle(g,dt){
  const {p,phys}=g
  if(!g.staging&&p.walk>.1){
    const diff=p.yaw-g.squadYaw
    g.squadYaw+=Math.atan2(Math.sin(diff),Math.cos(diff))*clamp(dt*5)
  }
  if(g.nextFlow<=g.t){phys.flow(p);g.nextFlow=g.t+.27}
  const scan=g.scanAt<=g.t
  if(scan){
    planSquad(g,line)
    g.scanAt=g.t+.12
  }
  for(const a of g.allies){
    if(!a.hp)continue
    if(a.remote||g.coopRoster){a.visible=line(g,a,p);continue}
    const diverted=labMotion(g,a,dt)
    if(diverted){
      const {face,motion}=diverted
      pose(g,a,dt,null,motion,Math.atan2(face.x-a.x,face.z-a.z))
      a.visible=line(g,a,p)
      continue
    }
    if(a.target?.hacked){a.target=null;a.burst=0}
    const target=a.target?.hp?a.target:null
    const motion=march(g,a,dt)
    const facing=motion>.25?a.path[0]:a.watch
    const angle=facing?Math.atan2(facing.x-a.x,facing.z-a.z):a.model.root.rotation.y
    pose(g,a,dt,target,motion,angle)
    a.visible=line(g,a,p)
  }
  const silence=emitter(g,1),slow=emitter(g,9)
  const amnesia=g.amnesiaUntil>g.t,hidden=!targetable(g,p)
  const squad=scan&&g.controlled?.hp&&g.controlled.hacked?[...g.team,g.controlled]:g.team
  for(const b of g.bots){
    if(!b.hp)continue
    const {boss}=b
    b.visible=line(g,b,p)
    b.jammed=!!silence&&!boss&&!b.hacked&&dist(b,silence)<=12&&(silence===p?b.visible:line(g,b,silence))
    b.slowed=!!slow&&!boss&&!b.hacked&&dist(b,slow)<=12
    b.seen=b.visible&&(dist(b,p)<24||g.lastHit?.bot===b&&g.t-g.lastHit.at<1.3)||g.active(0)||boss
    b.aggro=Math.max(0,b.aggro-dt)
    b.stun=Math.max(0,b.stun-dt)
    // Recheck allegiance even between scans, including mid-burst changes.
    if(amnesia&&!b.hacked){
      b.target=null;b.burst=0;b.aggro=0;b.flash=0
    }else{
      if(b.target&&(!targetable(g,b.target)||friendly(g,b.target)===friendly(g,b))){
        b.target=null;b.burst=0;b.aggro=0
      }
      if(scan){
        const range=boss?42:b.aggro>0?35:20
        if(boss&&!g.coopRoster&&b.visible&&!hidden&&dist(b,p)<42)b.target=p
        else b.target=b.hacked?pick(g,b,g.bots,36):pick(g,b,squad,range)
      }
    }
    const diverted=labMotion(g,b,dt)
    if(diverted){
      const {face,motion}=diverted
      b.vx=b.vz=0;b.evade=null
      pose(g,b,dt,null,motion,Math.atan2(face.x-b.x,face.z-b.z))
      continue
    }
    if((hidden||b.hacked)&&!b.target)b.aggro=0
    const target=b.stun?null:b.target
    if(target)b.aggro=b.hacked?0:6
    if(!b.hacked||target)b.hunt=null
    if(target||b.aggro||b.recall||b.hacked)b.patrol=null
    const waypoint=b.hacked&&!target&&!b.stun?advance(g,b):
      b.security&&!target?patrol(g,b):null
    const goal=target||waypoint||p,d=dist(b,goal)||.01
    const ux=(goal.x-b.x)/d,uz=(goal.z-b.z)/d
    const startX=b.x,startZ=b.z
    if(boss){
      // Recheck sight between AI scans before committing to a new lane.
      const visible=target&&line(g,b,target)?target:null
      vaultStep(g,b,visible,dt)
      const {phase,aim}=b.vault
      const facing=phase==='charge'||phase==='beam'?aim:
        visible?Math.atan2(ux,uz):b.model.root.rotation.y
      b.vx=dt?(b.x-startX)/dt:0;b.vz=dt?(b.z-startZ)/dt:0
      pose(g,b,dt,phase==='hunt'?visible:null,clamp(Math.hypot(b.vx,b.vz)/b.speed),facing)
      continue
    }
    let motion=0
    const moving=!b.stun&&(target||waypoint||b.aggro>0&&!hidden)
    if(!moving||b.hacked||b.link||b.glitched||b.recall)b.evade=null
    if(moving){
      const direct=target&&d<(b.index===3?4:8.4)
      const approach=(target||waypoint?{x:ux,z:uz}:phys.steer(b))
      let dx=approach.x,dz=approach.z
      if(direct){
        const side=Math.sin(g.t*1.4+b.i*5)*.58
        const avoid=d<2.6?-.73:0
        dx=ux*avoid-uz*side;dz=uz*avoid+ux*side
      }
      if(!b.hacked&&!b.link&&!b.glitched&&!b.recall){
        // A visible hit from across the ring road still justifies a
        // sidestep, even when the rifle is out of range for return fire.
        const shooter=b.lastAttacker
        const distant=player(g,shooter)&&targetable(g,shooter)&&g.t-b.lastImpactAt<.96&&b.aggro>0&&line(g,b,shooter)
        const step=evasion(g,b,target||(distant?shooter:null),dt)
        if(step){dx=step.x;dz=step.z}
      }
      for(const other of g.bots){
        if(other===b||!other.hp)continue
        const gap=dist(b,other),r=other.boss?1.69:1.04
        if(gap<r&&gap>.001){
          dx+=(b.x-other.x)/gap*(r-gap)*2
          dz+=(b.z-other.z)/gap*(r-gap)*2
        }
      }
      motion=clamp(Math.hypot(dx,dz))
      const pace=b.speed*dt*(b.slowed?.5:1)*(b.security&&waypoint&&!b.patrol?.deploy ? .55 : 1)*(b.stats?b.stats.speed/100:1)
      phys.move(b,dx*pace,dz*pace,.42)
    }
    if(dt>0){
      b.vx=(b.x-startX)/dt
      b.vz=(b.z-startZ)/dt
    }
    pose(g,b,dt,target,motion,b.aggro||waypoint?Math.atan2(ux,uz):b.model.root.rotation.y)
  }
}

