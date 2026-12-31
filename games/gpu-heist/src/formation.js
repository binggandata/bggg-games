import {dist,clamp} from './data.js'

// These offsets are used once, at the elevator. After deployment each
// teammate has an assignment, its own route and its own firing position.
export const starts=[[-1.95,17.65],[1.95,17.65],[-3.65,18.95],[3.65,18.95],
  [-2.78,21.28],[2.78,21.28],[-5.65,20.85],[5.65,20.85],[-1.15,25.85]]
export const orders=['自主','固守','集合']
// Keep the original full squad order. Smaller teams get a scout first,
// then the medic, then one of each combat role before adding a second.
const smallRoles=['先锋','救护','侧翼','支援','后卫','先锋','支援','侧翼']
export function squadRoster(g){
  if(g.coopRoster)return g.coopRoster
  const available=[...g.teammates.keys()].filter(name=>name!==g.agent.name)
  const n=g.squadSize-1
  if(n>=2&&n<available.length){
    const medic=g.agent.name==='文心'?'百川':'文心'
    available.splice(available.indexOf(medic),1)
    available.splice(1,0,medic)
  }
  return available.slice(0,n)
}
export function initSquad(g){
  g.order=0;g.post=null;g.planAt=g.aidAt=0
  const full=g.allies.length===starts.length
  const medic=g.allies.find(a=>a.name==='文心')||g.allies.find(a=>a.name==='百川')
  for(const a of g.allies){
    if(full){
      const i=a===medic?8:a.i===8?medic.i:a.i
      a.role=['先锋','侧翼','支援','后卫','救护'][i>>1]
    }else a.role=smallRoles[a.i]
    a.side=a.i%2?1:-1
    a.task='待命';a.path=[];a.aid=0
  }
}

export function command(g){
  if(!g.allies.length)return
  g.order=(g.order+1)%orders.length
  g.post=g.order===1?{x:g.p.x,z:g.p.z,yaw:g.p.yaw}:null
  g.planAt=g.scanAt=0
  g.sound('click')
  g.note(['自主推进 · 分组掩护','固守此处 · 守住标记区域','小队集合 · 贴身保护'][g.order],1.4)
}

function offset(o,angle,forward,side){
  const x=Math.sin(angle),z=Math.cos(angle)
  return {x:o.x+x*forward-z*side,z:o.z+z*forward+x*side}
}
const bearing=(from,to)=>Math.atan2(to.x-from.x,to.z-from.z)

// Walk along the routed path, including its corners, so the advance pair
// can reach the next entrance even while the player is looking elsewhere.
function ahead(g,lead){
  let from=g.p,yaw=g.squadYaw+Math.PI
  for(const to of g.trail.slice(1)){
    const d=dist(from,to)
    if(d<.01)continue
    yaw=bearing(from,to)
    if(d>=lead)return {...offset(from,yaw,lead,0),yaw}
    lead-=d;from=to
  }
  return {x:from.x,z:from.z,yaw}
}

function assignment(g,a,contact){
  const p=g.p,s=a.side,r=a.role
  const guard=r==='后卫',flank=r==='侧翼',scout=r==='先锋'
  const base=g.post||p
  const front=g.post?base.yaw+Math.PI:g.squadYaw+Math.PI
  // Spread a small team across the formation instead of filling only
  // the first few positions of the nine-person circle.
  const n=g.allies.length
  const ring=n===1?Math.PI/3:(a.i+(n===starts.length?1:.5))*Math.PI*2/n
  function order(task,pos,watch=contact,hide=false){
    return {task,pos,watch,hide}
  }
  if(a.patient)return order('救护',a.patient,null)
  if(a.hp<a.max*.36){
    const away=contact?bearing(contact,base):front+Math.PI
    return order('避险',offset(base,away,3,s*2.2),contact,true)
  }
  if(g.post)return order('固守',offset(base,front+ring,scout?5.5:3.8,0),contact||offset(base,front+ring,10,0))
  if(g.order===2)return order('集结',offset(base,front+ring,guard?4.1:2.9,0))
  if(g.reading||g.cards.some(c=>!c.taken&&dist(p,c)<3.4)){
    // Leave the pedestal clear and watch separate approach angles.
    const post=offset(p,ring,5,0)
    return order('警戒',post,contact||offset(p,ring,10,0))
  }
  if(contact){
    const yaw=bearing(p,contact),range=dist(p,contact)
    if(flank||scout){
      const advance=clamp(range-(scout?6:9),-1,scout?13:10)
      return order(flank?'包抄':'压制',offset(p,yaw,advance,s*(flank?6.2:2.5)))
    }
    return order(guard?'断后':'掩护',offset(p,yaw,guard?-3:1.5,s*(guard?3:4)))
  }
  if(!g.count&&!g.cards.some(c=>c.auth?.done)&&Math.abs(p.x)<7.5&&p.z>17){
    // Scout as far as the lobby exits. Waiting at the elevator must not
    // send both wings into combat just because the player took one step.
    const x=scout?8.8:flank?10:guard?3.1:r==='救护'?1.8:2.5
    const z=scout?16.4:flank?20.3:guard?24.7:r==='救护'?22.4:18.4
    return order(scout?'探路':flank?'侧应':guard?'断后':'掩护',{x:x*s,z},{x:s*14,z:guard?25:4})
  }
  if(scout||flank){
    const point=ahead(g,scout?12:7)
    return order(scout?'探路':'侧应',offset(point,point.yaw,0,s*(flank?4:1.9)),ahead(g,18))
  }
  const yaw=ahead(g,6).yaw
  if(guard)return order('断后',offset(p,yaw,-4,s*3),offset(p,yaw,-12,s*6))
  return order(r==='救护'?'支援':'掩护',offset(p,yaw,r==='救护'?-1.6:2,s*(r==='救护'?1.9:3.6)))
}

function firingPosition(g,a,job,enemy,reserved,line){
  const {phys,p}=g,{pos,hide}=job
  let best=pos,score=Infinity
  // Sample both sides of nearby cover. For a wounded unit prefer a solid
  // screen, for a shooter prefer a clear upper line over a low obstacle.
  for(let i=0;i<17;i++){
    const spot=i?offset(pos,i*Math.PI/4,i<=8?1.6:3.2,0):pos
    if(!phys.walkable(spot.x,spot.z)||dist(p,spot)<1.45)continue
    let cost=dist(spot,pos)+dist(a,spot)*.17
    if(!phys.clear(a.x,a.z,spot.x,spot.z))cost+=1.3
    if(reserved.some(other=>dist(other,spot)<1.65))cost+=4
    if(enemy){
      const visible=line(g,spot,enemy)
      if(hide?visible:!visible)cost+=hide?12:6
      else if(visible&&!line(g,spot,enemy,.62))cost-=2.2
      if(dist(spot,enemy)<3)cost+=6
    }
    if(cost<score){score=cost;best=spot}
  }
  return best
}

export function planSquad(g,line){
  if(g.coopRoster||!g.allies.length)return
  const {p,phys}=g,base=g.post||p,claims=new Map()
  const latest=g.lastHit&&g.t-g.lastHit.at<1.4?g.lastHit.bot:null
  for(const a of g.allies){
    if(!a.hp||a.glitched||a.training||a.recall||a.link)continue
    let best=null,score=Infinity
    for(const b of g.bots){
      if(!b.hp||b.hacked)continue
      const range=dist(a,b)
      const reach=b.boss?31:b===latest?34:a.role==='支援'?27:23
      if(range>reach||!line(g,a,b))continue
      // Brief, stationary sighting. Never track a moving enemy through a wall.
      b.spot={x:b.x,z:b.z,at:g.t}
      const value=range+(claims.get(b)||0)*2.8-(b===a.target?3:0)-(b.target===p?5:0)-(b===latest?5:0)
      if(value<score){best=b;score=value}
    }
    a.target=best
    if(best)claims.set(best,(claims.get(best)||0)+1)
  }
  if(g.staging||g.planAt>g.t)return
  g.planAt=g.t+.4
  const contacts=g.bots.filter(b=>b.hp&&!b.hacked&&b.spot&&g.t-b.spot.at<1.6&&dist(b.spot,base)<24)
  contacts.sort((a,b)=>dist(a.spot,base)-dist(b.spot,base))
  const reserved=[]
  for(const a of g.allies){
    if(!a.hp||a.glitched||a.training||a.recall||a.link)continue
    if(a.role==='救护'){
      const wounded=u=>u.hp>0&&u.hp<=u.max*.65&&dist(u,a)<15&&dist(u,base)<13
      const patient=g.t<g.aidAt?null:g.team.filter(wounded).sort((u,v)=>(u===p?-1:u.hp/u.max)-(v===p?-1:v.hp/v.max))[0]
      if(a.patient!==patient)a.aid=0
      a.patient=patient
    }
    const enemy=a.target?.spot||contacts[0]?.spot
    const job=assignment(g,a,enemy)
    const goal=a.patient||firingPosition(g,a,job,enemy,reserved,line)
    a.task=job.task;a.watch=job.watch
    a.path=phys.path(a,goal)
    a.goal=a.path.at(-1)||goal
    reserved.push(a.goal)
  }
}

function firstAid(g,a,dt){
  const u=a.patient
  if(!u)return
  if(!u.hp||u.hp>u.max*.65){a.patient=null;a.aid=0;return}
  if(dist(a,u)>2.7||!g.phys.clear(a.x,a.z,u.x,u.z)){a.aid=0;return}
  a.aid+=dt
  if(a.aid<.7)return
  u.hp=Math.min(u.max,u.hp+25)
  a.aid=0;a.patient=null;g.aidAt=g.t+18
  if(u===g.p){g.sound('heal');g.note(a.name+' 为你恢复 25 生命',1.35)}
}

export function march(g,a,dt){
  if(dt<=0||a.hp<=0||g.staging)return 0
  firstAid(g,a,dt)
  const {p,phys}=g,x=a.x,z=a.z
  const path=a.path
  while(path.length>1&&phys.clear(x,z,path[1].x,path[1].z))path.shift()
  const goal=path[0]
  let vx=0,vz=0
  if(goal){
    const d=dist(a,goal)
    const max=dist(a,g.post||p)>14?8.9:a.target?4.3:6.8
    const speed=path.length>1?max:clamp((d-(a.patient?1.7:.32))*4,0,max)
    if(d>.001){vx=(goal.x-x)*speed/d;vz=(goal.z-z)*speed/d}
  }
  const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz)
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw)
  const forward=-s*dx-c*dz,lateral=c*dx-s*dz
  // Yield the player's firing lane without rotating the entire squad.
  const crossing=goal&&lateral*((goal.x-p.x)*c-(goal.z-p.z)*s)<0
  if((!crossing||p.ads>.2)&&forward>-.3&&forward<9&&Math.abs(lateral)<1.55&&phys.clear(p.x,p.z,x,z)){
    const side=Math.sign(lateral)||a.side
    const push=Math.max(0,(1.55-Math.abs(lateral))*6-side*(c*vx-s*vz))
    vx+=c*side*push;vz-=s*side*push
  }
  if(d<1.8){
    const push=(1.8-d)*7
    vx+=push*(d>.001?dx/d:a.side);vz+=push*(d>.001?dz/d:0)
  }
  const wantedX=vx,wantedZ=vz
  for(const team of [g.allies,g.bots])for(const other of team){
    if(!other.hp||other===a)continue
    const ax=x-other.x,az=z-other.z
    const space=other.boss?2:other.ally?1.4:1.1
    if(Math.abs(ax)>=space||Math.abs(az)>=space)continue
    const gap=Math.hypot(ax,az)
    if(gap>=space)continue
    const push=(space-gap)*8+Math.max(0,space-.48-gap)*21
    vx+=push*(gap>.001?ax/gap:a.side);vz+=push*(gap>.001?az/gap:0)
    if(path.length>1){vx-=az;vz+=ax}
  }
  const repel=Math.hypot(vx-wantedX,vz-wantedZ)
  if(repel>4.4&&path.length>1){
    vx=wantedX+(vx-wantedX)*4.4/repel
    vz=wantedZ+(vz-wantedZ)*4.4/repel
  }
  const scale=dt*(a.stats.speed/100)*Math.min(1,9/(Math.hypot(vx,vz)||1))
  phys.move(a,vx*scale,vz*scale,.42)
  return clamp(Math.hypot(a.x-x,a.z-z)/(dt*5.3))
}
