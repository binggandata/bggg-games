import {Vector3} from 'three'
import {agents,clamp,dist,weapons} from './data.js'
import {createPulse} from './pulse.js'
import {signatures,tickSignature} from './signature.js'
import {guide} from './mission.js'
import {cameraSight} from './visibility.js'
import {exposed} from './vault.js'

// The relay gives each controller a seat. Only the host advances the world.
// Input contains buttons and a look direction, never positions, hits or HP.
const movement=['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','KeyE','KeyT','KeyJ']
const methods=['jump','swap','cast','castSpecial','reload','throwBomb']
const num=(n,l=1)=>Number.isFinite(n)?clamp(n,-l,l):0
const fields=s=>s.split(' ')
const playerKeys=fields('x y z vx vy vz yaw pitch crouch onFloor walk ads sprint steady kick slot ammo delay reload active cd hp max bombs special specialCD scale shots inv respawnAt outburst disconnected')
const feedback=fields('skillStats lastWound lastCritical damage hit crit frag kills headshots lower anchor splits refunds labNotice progress prompt toast toastUntil')
const shared=fields('elapsed staging count feed echoes amnesiaUntil result')
const labKeys=fields('stats stacks glitched training trained readyAt shieldUntil distills')
const enemyKeys=fields('x z hp flash bump stun hacked slowed jammed rage burn recall')
const pick=(o,keys)=>keys.map(k=>o[k]??null)
function assign(o,keys,values){
  if(Array.isArray(values))keys.forEach((k,i)=>{o[k]=values[i]})
}
function avatar(u,t){
  const root=u.model.root
  root.visible=u.hp>0
  root.position.set(u.x,u.y,u.z)
  root.rotation.y=u.yaw+Math.PI
  const size=u.scale||1
  root.scale.set(size,size*(1-.34*(u.crouch||0)),size)
  u.model.update(t,u.walk,u.flash||0,u.bump||0,false)
}
function makeActor(g,p,index){
  // Share the level, opponents, collision and mission, while giving each
  // player private hands, aiming camera, cast timers and damage feedback.
  const ctx=Object.create(g)
  const agent=agents[p.roleId]
  const effects=g.peerPulses??=[]
  const pulse=effects[index]??=createPulse(g.scene)
  pulse.reset()
  Object.assign(ctx,{
    p,agent,pulse,signature:signatures[agent.id],cam:g.cam.clone(),
    skillStats:null,lastHit:null,aimTarget:null,lastWound:null,lastCritical:null,
    hit:0,damage:0,crit:false,frag:false,kills:0,headshots:0,lower:0,
    anchor:null,splits:0,refunds:0,arcs:[],labNotice:null,drainHeld:false,
    drainAim:null,threat:null,progress:0,reading:null,prompt:'',toast:'',toastUntil:0,
    input:{keys:new Set(),stick:{x:0,y:0},aim:false,fire:false,touch:false,crouch:false},actions:[],sounds:[],lastPacket:0,
    gear:{fire(){p.flash=1;g.spatial('ally',p)}},
    teamFX:{cast(){}},
    sound(name,options){if(ctx.sounds.length<12)ctx.sounds.push([name,options])},
    spatial(name,source){if(name==='hurt')ctx.sound(name);else g.spatial(name,source)},
    rebuildRoutes(){g.rebuildRoutes()}
  })
  for(const key of ['staging','amnesiaUntil','controlled','scanAt','planAt','nextFlow','nextRoute']){
    Object.defineProperty(ctx,key,{get:()=>g[key],set:v=>{g[key]=v}})
  }
  ctx.camera()
  return ctx
}
function readControls(ctx,data){
  if(!data||typeof data!=='object')return
  const {input:i,p}=ctx
  p.yaw=num(data.yaw,1e5);p.pitch=num(data.pitch,1.41)
  i.keys.clear()
  movement.forEach((key,bit)=>{if(Number.isInteger(data.mask)&&(data.mask&(1<<bit)))i.keys.add(key)})
  i.stick.x=num(data.x);i.stick.y=num(data.y)
  i.crouch=!!data.low;i.fire=!!data.fire;i.aim=!!data.aim;i.touch=ctx.touch=!!data.touch
  i.take||=!!data.take;i.tap||=!!data.tap
  if(Array.isArray(data.actions))for(const pair of data.actions.slice(0,8)){
    if(!Array.isArray(pair)||ctx.actions.length>=12)continue
    const [method,arg]=pair
    if(methods.includes(method)&&(method!=='swap'||[0,1,2].includes(arg)))ctx.actions.push([method,arg])
  }
  ctx.lastPacket=performance.now()
}
function control(c,dt){
  const {p,input}=c
  if(c.t>=c.toastUntil)c.toast=''
  c.damage=Math.max(0,c.damage-dt*2);c.hit=Math.max(0,c.hit-dt*5.9)
  p.flash=Math.max(0,p.flash-dt*8);p.bump=Math.max(0,p.bump-dt*6)
  if(performance.now()-c.lastPacket>550){
    input.fire=input.aim=input.crouch=input.touch=false
    input.keys.clear();input.stick.x=input.stick.y=0
  }
  tickSignature(c,dt)
  if(p.hp){
    for(const [method,arg] of c.actions){
      if(method==='throwBomb'&&!c.aimBomb())continue
      c[method](arg)
    }
    c.move(dt,input)
    p.take=input.take&&!p.glitched&&!p.link
    p.hold=(input.touch||input.keys.has('KeyE'))&&!p.glitched&&!p.link
    p.cd=Math.max(0,p.cd-dt)
    p.active=Math.max(0,p.active-dt)
    if(!p.active)c.skillStats=null
  }else p.take=p.hold=false
  input.take=input.tap=false
  c.actions.length=0
  c.pulse.tick(c,dt)
  avatar(p,c.t)
}
function life(c){
  const {p}=c
  if(p.hp||p.disconnected)return
  if(!p.respawnAt){
    p.respawnAt=c.t+6
    p.link=null;p.active=0;p.reload=0
    c.pulse.cancel()
    if(p.model)p.model.root.visible=false
  }
  if(p.respawnAt>c.t)return
  Object.assign(p,{...p.spawn,hp:p.max,respawnAt:0,inv:2,glitched:false,recall:false,stun:0,
    y:0,vy:0,vx:0,vz:0,kick:0,delay:.3,onFloor:true,ammo:weapons.map(w=>w.mag)})
  c.lastWound=c.lastCritical=c.lastHit=null
  c.damage=c.hit=0
  c.note('已在基地重生  ·  2 秒保护',1.8)
  c.camera()
}
function capture(c){
  const hit=c.lastHit
  return {id:c.p.peer,body:pick(c.p,playerKeys),local:pick(c,feedback),
    lines:c.sounds?.splice(0),reading:c.reading?.id,aim:c.drainAim?.name,
    hit:hit&&{...hit,bot:hit.bot.i},arcs:c.arcs}
}
function snapshot(g){
  const v=g.boss?.vault
  return {
    t:g.t,final:!!g.result,shared:pick(g,shared),players:[g,...g.remotePlayers].map(capture),
    bots:g.bots.map(b=>[...pick(b,enemyKeys),b.model.root.rotation.y]),
    lab:g.lab?g.units.map(u=>[u.name,pick(u,labKeys),u.link&&[u.link.target.name,u.link.elapsed,u.link.duration]]):null,
    vault:v&&{phase:v.phase,duration:v.duration,left:v.left,lanes:v.lanes,follow:v.follow},
    cards:g.cards.map(c=>[c.taken,!!c.auth?.done]),meds:g.meds.map(m=>m.taken),
    gates:g.hq.gates.map(d=>d.open),bolts:g.fx.snapshot(),bombs:g.pulseEvents.splice(0)
  }
}
function replicate(g,s){
  const me=s.players.find(r=>r.id===g.p.peer)
  if(!me||!Number.isFinite(s.t)||s.t<g.t)return
  const {p}=g,{yaw,pitch,active,shots,hp}=p,oldCount=g.count
  const dt=Math.max(0,s.t-g.t)
  g.t=s.t
  assign(g,shared,s.shared)
  for(const row of s.players){
    const u=g.team.find(a=>a.peer===row.id)
    if(!u)continue
    const fired=(u.shots||0)<row.body[playerKeys.indexOf('shots')]
    if(u.hp&&!row.body[playerKeys.indexOf('hp')]&&!row.body[playerKeys.indexOf('disconnected')])g.eliminations.push(u)
    assign(u,playerKeys,row.body)
    if(u===p)continue
    u.flash=fired?1:Math.max(0,u.flash-8*dt)
    if(fired)g.spatial('ally',u)
    avatar(u,g.t)
  }
  p.yaw=yaw;p.pitch=pitch
  assign(g,feedback,me.local)
  g.reading=g.cards.find(c=>c.id===me.reading)||null
  g.lastHit=me.hit?{...me.hit,bot:g.pool[me.hit.bot]}:null
  g.arcs=(me.arcs||[]).map(a=>({start:new Vector3().copy(a.start),end:new Vector3().copy(a.end),at:a.at}))
  if(p.shots>shots)g.gear.fire(p.slot,g.special(5))
  if(p.active>active)g.teamFX.cast(g)
  if(hp>0&&!p.hp)g.pulse.cancel()
  for(const [name,options] of me.lines||[])g.sound(name,options||{})
  if(s.vault&&!g.boss){g.boss=g.pool.at(-1);g.bots.push(g.boss);g.sound('alarm')}
  if(s.vault){
    const phase=g.boss.vault?.phase
    g.boss.vault=s.vault
    if(phase!==s.vault.phase&&['charge','vent','fire'].includes(s.vault.phase))g.spatial(s.vault.phase==='fire'?'cannon':s.vault.phase,g.boss)
  }
  for(const [i,row] of s.bots.entries()){
    const b=g.pool[i],before=b.hp,flash=b.flash
    assign(b,enemyKeys,row)
    const root=b.model.root
    root.visible=b.hp>0
    if(!b.hp){
      if(before){g.eliminations.push(b);g.fx.burst(root.position.clone().setY(1.3),b.color)}
      continue
    }
    const walk=clamp(Math.hypot(b.x-root.position.x,b.z-root.position.z)/Math.max(.01,dt*3))
    root.position.set(b.x,0,b.z);root.rotation.y=row.at(-1)
    b.model.update(g.t,walk,b.flash,b.bump,b.rage)
    if(b.flash>flash&&dist(p,b)<42)g.spatial(b.boss?'boss':'enemy',b)
    if(before>b.hp)g.fx.burst(root.position.clone().setY(1.2),b.color,4)
  }
  g.controlled=g.bots.find(b=>b.hacked)||null
  if(s.lab){
    const map=new Map(g.units.map(u=>[u.name,u]))
    g.drainAim=map.get(me.aim)||null
    g.threat=null
    for(const [name,stats,link] of s.lab){
      const u=map.get(name)
      if(!u)continue
      assign(u,labKeys,stats)
      u.link=link?{target:map.get(link[0]),elapsed:link[1],duration:link[2]}:null
      if(u.link?.target===p)g.threat=u
    }
  }
  if(s.gates.some((open,i)=>open!==g.hq.gates[i].open)){
    s.gates.forEach((open,i)=>g.hq.gates[i].set(open))
    g.rebuildRoutes()
  }
  g.cards.forEach((c,i)=>{
    const [taken,done]=s.cards[i]
    c.taken=taken;c.model.root.visible=!taken
    if(c.auth&&done!==c.auth.done){c.auth.set(done);if(done)g.sound('auth')}

  })
  if(oldCount!==g.count&&!me.lines?.some(([name])=>name==='gpu'))g.sound('gpu')
  g.meds.forEach((m,i)=>{m.taken=s.meds[i];m.root.visible=!m.taken})
  if(g.boss?.hp)g.boss.vault.atRisk=exposed(g,g.boss.vault,p)
  for(const [x,y,z] of s.bombs){
    g.pulse.explodeAt({x,y,z});g.spatial('pulse',{x,z});g.blast=clamp(1-dist(p,{x,z})/23)
  }
  g.fx.replay(s.bolts)
  guide(g);g.camera()
  for(const a of g.allies)a.visible=a.hp>0&&cameraSight(g,a)
  g.hq.tick(g.t)
  if(g.result){g.gear.quiet();g.sound(g.result)}
}

export function createCoop(g,match,send){
  const guest=match.id!==match.host
  const {players,code}=match
  const others=players.filter(row=>row.id!==match.id)
  for(const [i,u] of g.team.entries()){
    const seat=i?others[i-1]:players.find(r=>r.id===match.id)
    const agent=agents[seat.role]
    if(i){
      const {name,model,x,z,stats}=u
      Object.assign(u,g.p,{name,model,x,z,stats,remote:true,ally:true,role:'真人',task:'协作',
        flash:0,bump:0,ammo:weapons.map(w=>w.mag)})
    }
    const n=players.indexOf(seat)
    u.x=[0,-1.75,1.75][n];u.z=n?21:24
    if(i)avatar(u,g.t)
    Object.assign(u,{peer:seat.id,roleId:seat.role,spawn:{x:u.x,z:u.z},shots:0,hp:agent.hp,max:agent.hp,crouch:0})
  }
  g.camera()
  g.pulseEvents=[]
  g.remotePlayers=guest?[]:g.allies.map((u,i)=>makeActor(g,u,i))
  if(!guest)g.remoteStep=dt=>{for(const c of g.remotePlayers)control(c,dt)}
  // Keep rendering smooth between snapshots without simulating a second
  // battle. Project only the view along confirmed velocity, clipped by the
  // same walls as movement. A fresh packet always replaces the projection.
  const projected={x:0,z:0,y:0}
  const smooth={x:0,z:0}
  let first=true
  function camera(dt){
    const {p}=g
    const ahead=Math.min(.05,(performance.now()-seen)/1000)
    Object.assign(projected,{x:p.x,y:p.y,z:p.z})
    g.phys.move(projected,p.vx*ahead,p.vz*ahead,.35*p.scale,p.y,1.8*p.scale*(1-.34*p.crouch))
    if(first||dist(smooth,p)>.85||!p.hp){
      smooth.x=p.x;smooth.z=p.z;first=false
    }else{
      const blend=1-Math.exp(-dt*48)
      g.phys.move(smooth,(projected.x-smooth.x)*blend,(projected.z-smooth.z)*blend,.35*p.scale,p.y,1.8*p.scale*(1-.34*p.crouch))
    }
    g.camera()
    g.cam.position.x=smooth.x;g.cam.position.z=smooth.z
    g.cam.updateMatrixWorld()
  }
  let delay=0,nextSend=0,previous='',seen=performance.now(),finished=false
  const actions=[]
  return {guest,code,
    status(){
      const n=g.team.filter(a=>!a.disconnected).length
      if(guest&&performance.now()-seen>1800)return '等待房主同步…'
      return (guest?'队员':'房主')+'  '+code+'  ·  '+n+' 人合作'
    },
    act(method,arg){
      if(method==='throwBomb'){
        if(!g.pulse.aiming)return
        g.pulse.cancel()
      }
      if(method==='swap'||method==='reload')g.pulse.cancel()
      if(actions.length<8)actions.push([method,arg])
    },
    receive(id,data){
      const c=g.remotePlayers.find(a=>a.p.peer===id&&!a.p.disconnected)
      if(c)readControls(c,data)
    },
    step(dt,input){
      g.tick(dt,input)
      if(!g.team.some(a=>a.hp))g.end(false)
      if(!g.result){life(g);for(const c of g.remotePlayers)life(c)}
    },
    publish(dt){
      delay-=dt
      if(finished||delay>0&&!g.result)return
      delay=1/24
      finished=!!g.result
      send('state',snapshot(g))
    },
    apply(s){
      if(!guest||g.result)return
      seen=performance.now()
      replicate(g,s)
    },
    frame(dt,i){
      const {p}=g,now=performance.now(),n=k=>+i.keys.has(k)
      g.touch=i.touch
      p.yaw+=(n('ArrowLeft')-n('ArrowRight'))*2.1*dt
      p.pitch=clamp(p.pitch+(n('ArrowUp')-n('ArrowDown'))*dt*1.52,-1.41,1.41)
      const mask=movement.reduce((m,key,bit)=>m|n(key)<<bit,0)
      const state={mask,x:i.stick.x,y:i.stick.y,low:i.crouch,fire:i.fire,aim:i.aim,touch:i.touch}
      const key=JSON.stringify(state)
      if(now>=nextSend||actions.length||i.tap||i.take||key!==previous){
        send('input',{...state,take:i.take,tap:i.tap,actions:actions.splice(0),yaw:p.yaw,pitch:p.pitch})
        nextSend=now+25;previous=key
        i.tap=i.take=false
      }
      g.blast=Math.max(0,g.blast-dt*2.9)
      camera(dt);g.pulse.tick(g,dt);g.fx.tick(dt,g)
    },
    drop(id){
      const u=g.allies.find(a=>a.peer===id)
      if(!u)return
      Object.assign(u,{hp:0,link:null,disconnected:true,task:'离线'})
      u.model.root.visible=false
      g.note(u.name+' 已离开小队',2.4)
    },
    dispose(){
      for(const c of g.remotePlayers)c.pulse.reset()
      for(const u of g.allies)u.model.root.scale.setScalar(1)
      g.remotePlayers=null;g.remoteStep=null;g.pulseEvents=null
    }
  }
}
