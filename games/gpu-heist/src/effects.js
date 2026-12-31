import {friendly,bodyScale} from './allegiance.js'
import * as T from 'three'

// First contact in seconds along this frame's flight, clipped to the wall.
// For an upright cylinder, clip by height before solving in the XZ plane.
// Without a height, solve the same quadratic in 3D for a sphere.
function entry(x,y,z,velocity,limit,radius,height){
  let {x:vx,y:vy,z:vz}=velocity
  let start=0
  if(height!==undefined){
    if(vy){
      const a=-y/vy,b=(height-y)/vy
      start=Math.max(0,Math.min(a,b))
      limit=Math.min(limit,Math.max(a,b))
      if(start>limit)return Infinity
    }else if(y<0||y>height)return Infinity
    y=vy=0
  }
  const a=vx*vx+vy*vy+vz*vz,b=x*vx+y*vy+z*vz,c=x*x+y*y+z*z-radius*radius
  if(!a)return c<=0?start:Infinity
  const d=b*b-a*c
  if(d<0)return Infinity
  const root=Math.sqrt(d),first=Math.max(start,(-b-root)/a)
  return first<=limit&&first<=(-b+root)/a?first:Infinity
}

export function createEffects(scene) {
  const cube=new T.BoxGeometry(1,1,1), ring=new T.RingGeometry(.969,1,64)
  const mats=new Map(), live=[], pool=[]
  function mat(color){
    if(!mats.has(color))mats.set(color,new T.MeshBasicMaterial({color,side:T.DoubleSide}))
    return mats.get(color)
  }
  function block(root,x,y,z,w,h,d,color){
    const m=new T.Mesh(cube,mat(color))
    m.position.set(x,y,z);m.scale.set(w,h,d);root.add(m)
    return m
  }
  function med(x,z){
    const root=new T.Group()
    scene.add(root)
    root.position.set(x,.43,z)
    block(root,0,0,0,.74,.54,.34,'#218963')
    block(root,0,0,0,.80,.42,.29,'#164434')
    block(root,0,.31,0,.27,.08,.08,'#394347')
    block(root,0,0,0,.12,.36,.36,'#deffed')
    block(root,0,0,0,.36,.12,.36,'#deffed')
    const circle=new T.Mesh(ring,mat('#95ffc3'))
    circle.rotation.x=-Math.PI/2;circle.position.y=-.39;circle.scale.setScalar(.50);root.add(circle)
    return {x,z,root}
  }
  const lift=new T.Group();scene.add(lift)
  const disc=new T.Mesh(new T.CircleGeometry(2.16,64),new T.MeshBasicMaterial({color:0x37fff9,transparent:true,opacity:.26,depthWrite:false}))
  disc.rotation.x=-Math.PI/2;lift.add(disc)
  lift.position.set(0,.028,24)
  for(let r of [1.95,2.16]){
    const r1=new T.Mesh(ring,mat('#8bffff'));r1.rotation.x=-Math.PI/2;r1.scale.setScalar(r);lift.add(r1)
  }
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8
    block(lift,Math.sin(a)*2.13,.19,Math.cos(a)*2.13,.035,.37,.035,'#afffff')
  }
  function spawn(v,color,len,life,speed,tag){
    const m=pool.pop()||new T.Mesh(cube,mat(color))
    m.material=mat(color);m.position.copy(v);m.scale.setScalar(len);m.rotation.set(0,0,0)
    scene.add(m)
    const fx={m,len,life,total:life,speed,tag}
    live.push(fx);return fx
  }
  function burst(v,color,n=12,speed=3.8,scale=1){
    for(let i=0;i<n;i++){
      const vel=new T.Vector3(Math.random()-.5,Math.random()-.14,Math.random()-.5).multiplyScalar(speed)
      const p=spawn(v,i%3?color:'#ffef9c',(.024+Math.random()*.072)*scale,.19+Math.random()*.4,vel)
      p.m.rotation.set(Math.random()*5,Math.random()*4,Math.random()*5)
    }
  }
  function bolt(v,direction,color,speed,damage,range,source,wild=false){
    const b=spawn(v,color,.105,range/speed,direction.clone().multiplyScalar(speed),'bolt')
    // Hostility belongs to the fired round, not the shooter's current team.
    // Player projectiles here are only the indiscriminate glitch shots.
    b.ours=!!(source.ally||source.hacked)
    b.color=color;b.wild=wild;b.source=source;b.damage=damage;b.m.lookAt(v.clone().add(direction));b.m.scale.z=.74
  }
  // Snapshots carry only render data: position, effective velocity, remaining
  // seconds and colour. No source, target, damage or references leave the host.
  const mm=n=>Math.round(n*1000)/1000
  function snapshot(){
    const rows=[]
    for(const f of live)if(f.tag==='bolt'){
      const {x,y,z}=f.m.position,r=f.rate??1
      rows.push([mm(x),mm(y),mm(z),mm(f.speed.x*r),mm(f.speed.y*r),mm(f.speed.z*r),
        mm(f.life/r),f.m.material.color.getHex()])
    }
    return rows
  }
  function recycle(i){
    const {m}=live[i]
    scene.remove(m);pool.push(m);live.splice(i,1)
  }
  // A new packet replaces all previous bolts, leaving local sparks intact.
  // Pool guest materials by slot so arbitrary colours cannot grow the cache.
  const paints=[],point=new T.Vector3(),forward=new T.Vector3()
  let replaying=false
  function replay(rows){
    replaying=true
    for(let i=live.length-1;i>=0;i--)if(live[i].tag==='bolt')recycle(i)
    if(!Array.isArray(rows))return
    for(let i=0;i<Math.min(rows.length,512);i++){
      const row=rows[i]
      if(!Array.isArray(row)||row.length!==8||!row.every(Number.isFinite))continue
      const [x,y,z,vx,vy,vz,life,color]=row
      if(life<=0)continue
      const speed=new T.Vector3(vx,vy,vz)
      const f=spawn(point.set(x,y,z),0,.105,life,speed,'bolt')
      f.m.material=paints[i]??=mat(0).clone()
      f.m.material.color.setHex(color)
      f.m.lookAt(forward.copy(point).add(speed))
      f.m.scale.z=.74
    }
  }
  function tick(dt,g){
    for(let i=live.length-1;i>=0;i--){
      const f=live[i],v=f.m.position
      if(f.tag==='bolt'&&replaying){
        // Extrapolate between packets. Only the host handles collisions.
        v.addScaledVector(f.speed,Math.min(dt,f.life))
        f.life-=dt
      }else if(f.tag==='bolt'){
        const shooter=f.source
        // g.units includes security and both model squads. The mech is in
        // g.bots only. Enemy rounds can hit a temporary ally in either mode.
        const targets=f.wild?g.units:f.ours?g.bots:g.controlled?.hp?g.units:g.team
        // Wall range and collision sweeps use projectile time, including
        // rounds already in flight when the slowing field was activated.
        const slowed=!f.ours&&g.team.some(a=>a.hp&&a!==shooter&&
          (a===g.p?g.special(9):a.remote&&a.roleId===9&&a.special>0)&&Math.hypot(v.x-a.x,v.z-a.z)<=12)
        f.rate=slowed?.4:1
        const advance=dt*f.rate
        f.m.material=mat(slowed?'#72deff':f.color)
        let travel=Math.min(advance,f.life),victim=null,headshot=false
        for(const u of targets){
          if(!u.hp||u===shooter||!f.wild&&friendly(g,u)===f.ours)continue
          // A cloaked player cannot intercept projectiles intended for teammates.
          if(u===g.p?g.active(2):u.remote&&u.roleId===2&&u.active>0)continue
          const player=u===g.p||u.remote
          const scale=bodyScale(g,u),x=v.x-u.x,y=v.y-(u.y||0),z=v.z-u.z
          const body=entry(x,y,z,f.speed,travel,u.boss?1.04:.40*scale,
            u.boss?3.5:player?1.48*scale:1.89)
          const head=player?entry(x,y-1.63*scale,z,f.speed,travel,.27*scale):Infinity
          const at=Math.min(body,head)
          // Only the first actor on the segment is hit, regardless of roster order.
          if(at>=f.life||at===travel&&victim)continue
          victim=u;travel=at
          headshot=!f.wild&&!f.ours&&head<body
        }
        v.addScaledVector(f.speed,travel)
        f.life-=advance
        if(victim){
          const u=victim
          const from=shooter===g.p||friendly(g,shooter)===f.ours?shooter:
            {name:shooter.name,x:shooter.x,z:shooter.z,ally:f.ours}
          if(u!==g.p&&!u.remote&&!u.ally)g.hitBot(u,f.damage,false,from)
          else{
            g.hurt(f.damage,u,from,f.speed,headshot)
            // A burst at eye height would obscure the entire reticle.
            // Player feedback uses the directional arc and impact sound.
            if(u===g.p)f.blocked=true
            if(u===g.p&&g.active(1)){
              // The hit was already confirmed. Put the glints in front of
              // the camera, on the incoming path, without enlarging the hitbox.
              const dir=f.speed.clone().normalize().negate()
              v.addScaledVector(dir,g.phys.ray(v,dir,1.15))
              burst(v,'#ffdf72',9,1.45,.16)
            }
          }
          f.life=0
        }
      }else{
        f.life-=dt
        v.addScaledVector(f.speed,dt)
        f.speed.y-=9*dt
        f.m.scale.setScalar(f.len*Math.max(0,f.life/f.total))
      }
      if(f.life<=0||v.y<0){
        if(f.tag==='bolt'&&!replaying&&!f.blocked)burst(v,'#ff9945',3,2)
        recycle(i)
      }
    }
    lift.visible=g.count===3
    disc.material.opacity=.23+Math.sin(g.t*4)*.12
  }
  function reset(){
    for(const f of live){scene.remove(f.m);pool.push(f.m)}
    live.length=0;lift.visible=false;replaying=false
  }
  return {med,tick,burst,bolt,snapshot,replay,reset}
}
