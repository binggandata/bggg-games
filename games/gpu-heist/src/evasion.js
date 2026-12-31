import {dist} from './data.js'

// Sample a short, walkable sidestep. A box counts as cover only when
// it actually cuts the shooter's sightline at the guard's head height.
function exposed(phys,eye,x,z){
  const dx=x-eye.x,dy=1.56-eye.y,dz=z-eye.z
  const d=Math.hypot(dx,dy,dz)||.001
  return phys.ray(eye,{x:dx/d,y:dy/d,z:dz/d},d)>=d-.03
}

function choose(g,b,foe,state,dodge){
  const d=dist(foe,b)||.01
  const ux=(foe.x-b.x)/d,uz=(foe.z-b.z)/d
  const eye={x:foe.x,y:(foe.y||0)+1.58*(foe.scale||1),z:foe.z}
  // Advance diagonally at range, back away at close quarters. The
  // emergency move is mostly sideways even against a distant shooter.
  const forward=dodge ? (d<4 ? -.35 : 0) : d<4 ? -.7 : d>12 ? 1.25 : d>8 ? .65 : .05
  const stride=(dodge?2.1:1.55+state.offset*.45)/5
  let best=null,score=0
  for(const side of [state.side,-state.side]){
    const step=stride/Math.hypot(1,forward)
    const dx=(ux*forward-uz*side)*step,dz=(uz*forward+ux*side)*step
    let previous={x:b.x,z:b.z}
    for(let i=1;i<=5;i++){
      const x=b.x+dx*i,z=b.z+dz*i
      if(!g.phys.clear(b.x,b.z,x,z))break
      if(g.bots.some(u=>u!==b&&u.hp&&Math.hypot(u.x-x,u.z-z)<.86))break
      const covered=!exposed(g.phys,eye,x,z)
      // Prefer the first sheltered spot and remember the last visible
      // point. The return step uses this point even if the target moves.
      const value=i*stride+(side===state.side ? .24 : 0)+(covered&&dodge ? 2.2 : 0)
      if((!covered||dodge)&&value>score){
        best={x,z,side,peek:covered?previous:null}
        score=value
      }
      if(covered)break
      previous={x,z}
    }
  }
  return best
}

function toward(b,goal,rate,dt){
  const d=dist(b,goal)
  if(d<.04)return {x:0,z:0}
  const pace=b.speed*(b.stats?.speed??100)/100
  const k=Math.min(rate,d/(pace*dt||1))/d
  return {x:(goal.x-b.x)*k,z:(goal.z-b.z)*k}
}

// Return steering in units of normal movement speed. combat.js applies
// the same separation, swept collision and animation as for pursuit.
export function evasion(g,b,target,dt){
  const now=g.t
  if((!target&&!b.evade?.plan?.peek)||g.p.link?.target===b){
    b.evade=null
    return null
  }
  if(!b.evade){
    const offset=(b.i*.618+.13)%1
    b.evade={offset,side:b.i%2?1:-1,next:now+.2+.28*offset,ready:0,react:Infinity,impact:-Infinity}
  }
  const s=b.evade
  if(target&&b.lastImpactAt>s.impact){
    s.impact=b.lastImpactAt
    // Never anticipate input or postpone a reaction on each new pellet.
    if(now-s.impact<.18&&now>=s.ready&&s.react===Infinity){
      s.react=s.impact+.09+.045*s.offset
    }
  }
  const dodge=now>=s.react
  if(target&&(dodge||now>=s.next&&s.react===Infinity)){
    const shooter=b.lastAttacker===g.p&&b.visible&&!g.active(2)?g.p:target
    s.plan=choose(g,b,dodge?shooter:target,s,dodge)
    if(dodge){
      s.react=Infinity
      s.ready=now+1.15+.55*s.offset
    }
    if(!s.plan){
      s.next=now+.32
      return null
    }
    s.side=-s.plan.side
    s.rate=dodge?2.12:1.12
    const pace=b.speed*(b.stats?.speed??100)/100
    s.stop=now+dist(b,s.plan)/(pace*s.rate)
    s.resume=s.stop+.23+.15*s.offset+(s.plan.peek ? .16 : 0)
    s.next=s.resume+(s.plan.peek ? .32 : 0)
  }
  if(!s.plan)return null
  if(now<s.stop)return toward(b,s.plan,s.rate,dt)
  if(now<s.resume)return {x:0,z:0}
  if(s.plan.peek&&now<s.next)return toward(b,s.plan.peek,1.15,dt)
  if(!target)b.evade=null
  return null
}
