import {bodyScale} from './allegiance.js'
import {securityPosts} from './patrol.js'
import {armour,interruptVault,overclock} from './vault.js'
import {createVaultFX} from './vaultfx.js'
import {resetSignature,activateSignature,tickSignature,afterShot,ignite,rewind} from './signature.js'
import {createSignatureFX} from './signaturefx.js'
import {heapBoxes} from './ascend.js'
import {homes,createClusters} from './clusters.js'
import {createDistillFX} from './distillfx.js'
import {resetLab,labTick} from './distill.js'
import {createTeamFX} from './teamfx.js'
import {setupTeam,down,battle} from './combat.js'
import * as T from 'three'
import {agents,weapons,factions,profiles,clamp,dist,defaultSquadSize} from './data.js'
import {stations,resetMission,mission} from './mission.js'
import {createBot} from './machines.js'
import {createHQ} from './hq.js'
import {createPhysics} from './physics.js'
import {createGear} from './gear.js'
import {createPulse,pulseRadius} from './pulse.js'
import {createEffects} from './effects.js'

const V=T.Vector3, exit={x:0,z:24}
// The ten AI models keep their original indices. Security patrols follow them, with the mech always last.
const guards=[[-27,6,0],[27,6,1],[-40,9,2],[40,9,3],[-15,-15,1],[15,-15,0],[-41,-14,3],[41,-14,1],[-52,-7,0],[52,-7,2],...securityPosts,[0,-18,4]]
// The longest unobstructed lane can exceed 100 m. Use one limit for
// rendering, target acquisition and shots, beyond the diagonal of the HQ.
const range=220
const colliders=[
  [[1.635,.284],[1.18,.366],[.80,.35],[.40,.31]],
  [[3.02,.51],[2.22,.79],[1.6,.91],[.85,.72],[.45,.62]]
]
export class Game{
  constructor(canvas){
    this.renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'high-performance'})
    this.scene=new T.Scene()
    this.scene.background=new T.Color(0x687783)
    this.scene.fog=new T.FogExp2(0x7e8b92,.016)
    this.cam=new T.PerspectiveCamera(72,1,.055,range)
    this.hq=createHQ(this.scene)
    this.phys=createPhysics(this.hq.boxes)
    this.pulse=createPulse(this.scene)
    this.gear=createGear(this.renderer)
    this.fx=createEffects(this.scene)
    this.vaultFX=createVaultFX(this.scene)
    this.teamFX=createTeamFX(this.scene)
    this.signatureFX=createSignatureFX(this.scene)
    this.homes=homes
    this.clusters=createClusters(this.scene)
    this.distillFX=createDistillFX(this.scene)
    this.weapons=weapons
    this.cards=stations(this.scene)
    this.meds=[[-18,20],[18,20],[6.7,7.42],[-18,-23],[18,-23],[-27,15],[27,15],[-52,3],[52,3],[-66,-19],[66,-19],[-21,-38.5],[21,-38.5],[-45,38],[45,38]].map(([x,z])=>this.fx.med(x,z))
    this.pool=guards.map(([x,z,index],i)=>{
      const boss=index===4,security=!boss&&i>=factions.length,securityIndex=i-factions.length
      const name=boss?'黑夹克':security?'安保'+String(securityIndex+1).padStart(2,'0'):factions[i]
      const model=createBot(boss?'boss':'guard',name)
      this.scene.add(model.root)
      const [max,speed,dmg,period,shots,color]=profiles[index]
      return {model,i,boss,name,security,securityIndex,max:security?Math.round(max*.7):max,speed,
        dmg:security?Math.round(dmg*.77):dmg,period:security?period*1.16:period,shots,color,startX:x,startZ:z,index}
    })
    this.teammates=new Map(agents.map(({name})=>{
      const model=createBot('guard',name)
      this.scene.add(model.root)
      return [name,model]
    }))
    this.castRay=new T.Raycaster()
    this.ray=this.castRay.ray
    this.contacts=[]
    this.ball=new T.Sphere()
    this.look=new V()
  }
  reset(agent,lab=this.lab??true,size=this.squadSize??defaultSquadSize){
    this.squadSize=Number.isInteger(size)?clamp(size,1,agents.length):defaultSquadSize
    const changed=Boolean(this.lab)!==lab
    this.lab=lab
    this.agent=agent
    this.p={name:agent.name,...exit,crouch:0,y:0,vx:0,vz:0,steady:0,yaw:0,pitch:.04,vy:0,onFloor:true,hp:agent.hp,max:agent.hp,slot:0,ammo:weapons.map(w=>w.mag),reload:0,delay:0,ads:0,sprint:0,walk:0,kick:0,cd:0,active:0,step:0,inv:0,bombs:2}
    this.pulse.reset()
    this.skillStats=null
    this.staging=true
    this.lastHit=this.aimTarget=this.lastWound=this.lastCritical=null
    this.contacts.length=0
    this.squadYaw=this.elapsed=this.blast=this.lower=0
    if(changed||this.hq.gates.some(d=>d.open)){
      for(const d of this.hq.gates)d.set(false)
      this.rebuildRoutes()
    }
    this.damage=this.hit=this.count=this.kills=this.headshots=this.t=this.nextFlow=this.toastUntil=0
    this.crit=this.frag=false
    this.result=this.toast=this.prompt=''
    this.boss=null;this.bots=[]
    this.fx.reset();this.vaultFX.reset();this.gear.reset();this.teamFX.reset()
    for(const m of this.meds){m.taken=false;m.root.visible=true}
    for(const b of this.pool){
      Object.assign(b,{x:b.startX,z:b.startZ,hp:b.max,vx:0,vz:0,aggro:0,stun:0,burst:0,cd:1.4,bump:0,flash:0,target:null,spot:null,seen:false,visible:false,rage:false})
      if(!b.boss)this.bots.push(b)
      Object.assign(b,{tracked:0,preciseAt:0,patrol:null,evade:null,lastImpactAt:-Infinity,lastAttacker:null,vault:null})
      b.model.root.visible=!b.boss
      b.model.root.position.set(b.x,0,b.z)
      b.model.root.rotation.y=Math.atan2(-b.x,24-b.z)
      b.model.update(0)
    }
    setupTeam(this)
    resetLab(this)
    resetSignature(this)
    this.clusters.reset(lab)
    this.distillFX.reset()
    resetMission(this)
    this.camera()
  }
  note(msg,dur=2){this.toast=msg;this.toastUntil=this.t+dur}
  sound(s,options){this.gear.sound(s,options)}
  spatial(s,source){
    const p=this.p,d=dist(source,p)||.001
    const pan=((source.x-p.x)*Math.cos(p.yaw)-(source.z-p.z)*Math.sin(p.yaw))/d
    this.sound(s,{pan,d,blocked:source.visible===false})
  }
  get quantized(){return this.agent.id===4&&this.p.special>0}
  special(id){return this.agent.id===id&&this.p.special>0}
  active(id){return this.agent.id===id&&this.p.active>0}
  teamActive(id){return this.coopRoster?this.team.some(a=>a.hp&&a.roleId===id&&a.active>0):this.active(id)}
  end(win){
    if(this.result)return
    this.result=win?'win':'lose'
    this.gear.quiet()
    this.sound(this.result)
  }
  hurt(n,who=this.p,from={name:'金库'},incoming=null,head=false,kind='shot'){
    if(!who.hp||this.result)return
    if(who!==this.p&&who.remote){
      const actor=this.remotePlayers.find(r=>r.p===who)
      if(actor)actor.hurt(n,who,from,incoming,head,kind)
      return
    }
    if(this.teamActive(7))n*=.4
    if(who!==this.p){
      if(who.link)who.link.damage+=Math.ceil(n*1.6)
      who.hp=Math.max(0,who.hp-Math.ceil(n*1.6))
      who.bump=1
      if(!who.hp){
        who.model.root.visible=false
        down(this,who,from)
        this.fx.burst(new V(who.x,1.45,who.z),'#6ff7ff')
      }
      return
    }
    const p=this.p
    if(this.active(1)){
      const stats=this.skillStats
      if(!stats.impact||this.t-stats.impact.at>.11)this.sound('block')
      const angle=incoming?Math.atan2(-incoming.x,incoming.z):from.x==null?-p.yaw:Math.atan2(from.x-p.x,p.z-from.z)
      stats.impact={angle,at:this.t}
      stats.blocks++
      return
    }
    if(this.active(2)||p.inv>0&&kind!=='beam')return
    const damage=Math.ceil(n*(head?2:1)*(this.active(5)?.5:1))
    const angle=incoming?Math.atan2(-incoming.x,incoming.z):from.x==null?null:Math.atan2(from.x-p.x,p.z-from.z)
    this.lastWound={angle,head,kind,damage,at:this.t,from:from.name}
    if(head||kind==='beam')this.lastCritical=this.lastWound
    if(head)this.sound('helmet')
    if(p.link)p.link.damage+=damage
    p.hp=Math.max(0,p.hp-damage)
    p.inv=.16;this.damage=1
    if(from.x!==undefined)this.spatial('hurt',from);else this.sound('hurt')
    if(!p.hp&&!rewind(this)){down(this,p,from,head);if(!this.coopRoster)this.end(false)}
  }
  hitBot(b,n,head,from=this.p){
    if(b.hp<=0||b.hacked&&from===this.p)return
    const mine=from===this.p
    if(mine&&this.teamActive(8))n*=1.6
    if(b.boss)n*=armour(b,head)*(mine?1:.46)
    b.lastImpactAt=this.t
    b.lastAttacker=from
    if(b.link)b.link.damage+=n
    b.hp=Math.max(0,b.hp-n)
    b.bump=1
    if(!b.hacked&&!(this.amnesiaUntil>this.t))b.aggro=9
    if(mine){this.hit=1;this.crit=head;this.frag=b.hp===0}
    if(b.hp===0){
      down(this,b,from,head)
      if(mine){this.sound('kill');this.kills++;this.headshots+=+head}
      b.model.root.visible=false
      this.fx.burst(new V(b.x,b.boss?1.9:1.2,b.z),b.color,b.boss?50:18,6)
      if(b.boss){this.note('黑夹克已瘫痪  ·  C 区展台解锁',3);this.p.hp=Math.min(this.p.max,this.p.hp+30)}
    }else if(b.boss&&b.hp<=b.max/2&&!b.rage){
      b.rage=true
      overclock(b)
      this.sound('alarm');this.note('黑夹克超频  ·  小心三路重炮')
    }
  }
  rebuildRoutes(){
    // Collision, AI steering and the radar all use the same passable doors.
    const boxes=this.hq.boxes.filter(b=>!b.open)
    this.phys=createPhysics(this.lab?boxes.concat(heapBoxes):boxes)
    this.routeGoal=null
    this.planAt=this.scanAt=this.nextRoute=this.nextFlow=0
  }
  aimBomb(){
    if(this.result||this.p.glitched||this.p.link)return false
    if(!this.p.bombs){this.note('脉冲炸弹已用完',1);return false}
    if(this.p.reload){this.note('补充 Token 中',.7);return false}
    this.camera()
    return this.pulse.aim(this)
  }
  throwBomb(){
    if(!this.pulse.aiming||!this.p.bombs||this.result)return false
    this.camera()
    if(!this.pulse.release(this))return false
    this.p.bombs--
    this.p.delay=Math.max(.25,this.p.delay)
    this.staging=false
    this.sound('toss')
    return true
  }
  detonate(pos){
    this.pulseEvents?.push([pos.x,pos.y,pos.z])
    this.spatial('pulse',pos)
    this.blast=clamp(1-dist(this.p,pos)/23)
    let door='',hits=0,broken=false
    const delta=new V()
    const clear=()=>{
      const d=delta.length()
      return d<.02||this.phys.ray(pos,delta.normalize(),d)>=d-.02
    }
    for(const gate of this.hq.gates){
      if(gate.open)continue
      const {x,z,w,h,d}=gate
      delta.set(clamp(pos.x,x-w/2,x+w/2),clamp(pos.y,0,h),clamp(pos.z,z-d/2,z+d/2)).sub(pos)
      if(delta.length()>2.2||!clear())continue
      gate.set(true)
      door=gate.id
      this.rebuildRoutes()
    }
    for(const b of this.bots){
      if(!b.hp||b.hacked)continue
      delta.set(b.x,b.boss?2.15:1.2,b.z).sub(pos)
      const d=delta.length()
      if(d>pulseRadius||!clear())continue
      hits++
      if(b.boss)broken=interruptVault(this,b)
      this.hitBot(b,Math.round((b.boss?300:175)*(1-.75*d/pulseRadius)),false)
      if(b.hp){
        b.stun=Math.max(b.stun,b.boss?1.2:2.5)
        b.target=null;b.burst=0
      }else if(b.boss)return
    }
    if(broken)this.note('重炮已打断  ·  瞄准头部',1.6)
    else if(door||hits)this.note([door&&door+' 区捷径已打开',hits?'脉冲命中 '+hits+' 名敌人':''].filter(Boolean).join('  ·  '),1.8)
  }
  castSpecial(){activateSignature(this)}
  cast(){
    const p=this.p,a=this.agent
    if(!p.hp||p.link||p.glitched)return
    if(p.cd>0){
      if(!p.active&&!this.toast)this.note('技能冷却中  ·  '+Math.ceil(p.cd)+' 秒',.95)
      return
    }
    this.staging=false
    p.cd=a.cool;p.active=a.duration
    this.skillStats={blocks:0,impact:null,healed:0,hits:0}
    if(a.id===1)this.damage=0
    this.sound('power')
    if(a.id===2){
      // Abort already queued volleys immediately, not just on the next AI scan.
      this.damage=0;this.scanAt=0
      for(const b of this.bots){
        b.aggro=0
        if(b.target===p){b.target=null;b.burst=0;b.cd=Math.max(.5,b.cd);b.flash=0}
      }
    }
    if(a.id===3){
      let targets=0
      for(const b of this.bots)if(!b.hacked&&b.hp>0&&dist(b,p)<=11){
        if(b.boss&&interruptVault(this,b))this.note('重炮已打断  ·  瞄准头部',1.6)
        targets++;b.stun=4;b.burst=0;this.hitBot(b,b.boss?265:96,false)
        this.fx.burst(new V(b.x,1.7,b.z),a.color)
      }
      this.skillStats.hits=targets
      if(!targets)this.note('11 米内没有敌人',1.3)
    }
    if(a.id===4||a.id===6)this.sound('cancelReload')
    if(a.id===4){p.reload=0;p.ammo[p.slot]=weapons[p.slot].mag}
    if(a.id===6){
      for(const u of this.team)if(u.hp>0){
        const gained=Math.min(u.max-u.hp,35)
        u.hp+=gained;this.skillStats.healed+=gained
      }
      p.ammo=weapons.map(w=>w.mag);p.reload=0
    }
    if(a.id===9)p.heal=0
    if(a.id===5){
      this.skillStats.healed=Math.min(p.max-p.hp,65)
      p.hp+=this.skillStats.healed
    }
    this.teamFX.cast(this)
  }
  swap(slot){
    const p=this.p
    if(slot===p.slot)return
    this.pulse.cancel()
    p.slot=slot;p.reload=0;p.delay=.225
    this.sound('switch')
  }
  reload(){
    if(this.p.link)return
    const p=this.p
    if(p.ammo[p.slot]<weapons[p.slot].mag&&!p.reload&&!this.active(4)){
      this.pulse.cancel()
      p.reload=.0001;this.sound('reload',{slot:p.slot})
    }
  }
  jump(){
    if(this.p.onFloor){this.p.vy=7.55;this.p.onFloor=false}
  }
  camera(){
    const p=this.p,cam=this.cam
    cam.position.set(p.x,p.y+(1.58+.024*p.walk*Math.sin(this.t*14))*bodyScale(this,p),p.z)
    cam.rotation.set(p.pitch+p.kick,p.yaw,0,'YXZ')
    this.scene.fog.density=.015-p.ads*.004
    cam.fov=(cam.aspect<1?84:71)-p.ads*24+p.sprint*4
    cam.updateProjectionMatrix();cam.updateMatrixWorld()
  }
  // Use exactly the same trace for the sight and the centre pellet.
  trace(touch,dx=0,dy=0){
    const {cam,ray,ball,castRay,contacts,look}=this
    ray.origin.copy(cam.position)
    ray.direction.set(dx,dy,-1).normalize().applyQuaternion(cam.quaternion)
    let length=this.phys.ray(ray.origin,ray.direction,range),bot=null,head=false
    for(const b of this.bots){
      if(!b.hp||b.hacked)continue
      ball.center.set(b.x,b.boss?1.8:1,b.z)
      const r=b.boss?2.5:1.24
      if(ray.distanceSqToPoint(ball.center)>r*r||ball.center.distanceTo(ray.origin)>length+r)continue
      const volumes=colliders[+b.boss]
      for(let j=0;j<volumes.length;j++){
        const [y,rad]=volumes[j]
        ball.center.set(b.x,y,b.z)
        ball.radius=rad+(touch?.12:0)
        if(!ray.intersectSphere(ball,look))continue
        const d=look.distanceTo(ray.origin)
        if(d<length){length=d;bot=b;head=j===0}
      }
      // At the silhouette, query the actual pose for shoulders, moving
      // feet and mech armour. The wall distance clips the mesh ray too.
      if(bot===b)continue
      const root=b.model.root
      root.updateWorldMatrix(true,true)
      castRay.far=length
      contacts.length=0
      castRay.intersectObject(root,true,contacts)
      const hit=contacts[0]
      if(hit&&hit.distance<length){
        length=hit.distance;bot=b
        head=hit.point.y>(b.boss?2.82:1.49)&&Math.hypot(hit.point.x-b.x,hit.point.z-b.z)<(b.boss?.72:.38)
      }
    }
    return {bot,length,head}
  }
  shoot(touch){
    if(this.p.glitched||this.p.link)return
    const {p,ray}=this,w=weapons[p.slot]
    const free=this.active(4)
    if(!p.ammo[p.slot]&&!free){this.reload();return}
    this.staging=false
    p.delay+=w.delay*(free?.5:1)
    if(!free)p.ammo[p.slot]--
    if(this.coopRoster)p.shots=(p.shots||0)+1
    this.gear.fire(p.slot,this.special(5))
    const focused=this.special(7)&&p.ads>=.5
    const spray=w.spread*(1-.24*p.crouch)*(1+p.walk*.64)*(1-.27*p.ads)
    let report=null
    for(let i=0;i<w.pellets;i++){
      const a=Math.random()*Math.PI*2,r=i===0?0:Math.sqrt(Math.random())*spray
      const {bot,length,head}=this.trace(touch,Math.cos(a)*r,Math.sin(a)*r)
      if(i<4)this.fx.burst(ray.at(length,this.look),bot?bot.color:'#f7c774',bot?5:2,2.8)
      if(!bot)continue
      const before=bot.hp
      this.hitBot(bot,w.damage*(p.stats.power/100)*(this.quantized ? .7 : 1)*(head?2:1)*(this.active(0)?1.8:1)*(focused?1.35:1),head)
      if(this.special(8))ignite(this,bot)
      if(!report)report={bot,head,phase:bot.vault?.phase,at:this.t,damage:0}
      if(report.bot===bot){
        report.damage+=before-bot.hp
        report.head||=head
      }
    }
    if(report){
      if(p.special)afterShot(this,report)
      this.lastHit=report
      this.crit=report.head
      this.frag=report.killed=!report.bot.hp
      if(!this.frag)this.sound('hit')
    }
    if(!this.special(5))p.kick+=[.016,.052,.025][p.slot]*(1-.2*p.crouch)*(1-p.ads*.6)
  }
  move(dt,input){
    const {p,phys}=this,keys=input.keys
    const startX=p.x,startZ=p.z
    const n=k=>+keys.has(k)
    p.yaw+=(n('ArrowLeft')-n('ArrowRight'))*dt*2.1
    p.pitch=clamp(p.pitch+(n('ArrowUp')-n('ArrowDown'))*dt*1.52,-1.41,1.41)
    const sx=n('KeyD')-n('KeyA')+input.stick.x,sz=n('KeyW')-n('KeyS')-input.stick.y
    const low=input.crouch?1:0
    const next=p.crouch+clamp(low-p.crouch,-dt*6.6,dt*7.5)
    if(next>=p.crouch||phys.fits(p,.35*p.scale,1.9*p.scale*(1-.34*next)))p.crouch=next
    const speed=Math.hypot(sx,sz),run=!input.crouch&&p.crouch<.1&&(n('ShiftLeft')||n('ShiftRight')||input.touch&&speed>.94)&&speed>0&&!input.aim&&!input.fire&&!p.reload&&!n('KeyJ')
    const f=1-Math.exp(-15*dt)
    this.lower+=(+this.pulse.aiming-this.lower)*f
    p.walk+=(Math.min(speed,1)-p.walk)*f
    p.sprint+=(+run-p.sprint)*f
    p.ads+=(+(input.aim&&!p.reload&&!this.pulse.aiming)-p.ads)*f
    p.kick*=Math.exp(-12*dt)
    if(this.active(9)){
      p.heal+=Math.min(dt,p.active)*6
      const add=Math.floor(p.heal+.00001)
      const gained=Math.min(p.max-p.hp,add)
      this.skillStats.healed+=gained
      p.hp+=gained;p.heal-=add
    }
    const radius=.35*p.scale,height=1.8*bodyScale(this,p)
    const mobile=this.special(7)&&p.ads<.5
    const dir=dt*(1-.52*p.crouch)*(mobile?1.3:1)*(p.stats.speed/100)*(this.quantized ? 1.4 : 1)*(p.glitched?.55:p.link?.45:1)*(4.85+2.5*p.sprint-2.36*p.ads)*(this.active(2)?1.45:this.active(9)?1.5:1)/Math.max(speed,1)
    const c=Math.cos(p.yaw),s=Math.sin(p.yaw)
    p.vy-=20*dt
    const y=phys.floor(p,radius,p.y)
    p.y=Math.max(y,p.y+p.vy*dt)
    if(!p.onFloor&&p.y<=y&&p.vy<-4&&!this.active(2))this.sound('land')
    p.onFloor=p.y<=y
    if(p.onFloor)p.vy=0
    phys.move(p,(sx*c-sz*s)*dir,(-sx*s-sz*c)*dir,radius,p.y,height)
    for(const b of this.bots){
      if(!b.hp)continue
      const d=dist(p,b),r=(b.boss?.88:.4)+radius
      if(d<r&&d>.001)phys.move(p,(p.x-b.x)*(r/d-1),(p.z-b.z)*(r/d-1),radius,p.y,height)
    }
    if(dt>0){
      p.vx=(p.x-startX)/dt;p.vz=(p.z-startZ)/dt
      p.steady=p.onFloor&&Math.hypot(p.vx,p.vz)<.6?p.steady+dt:0
    }
    if(this.staging&&dist(p,p.spawn||exit)>.5)this.staging=false
    if(speed>.12&&p.onFloor&&p.step<this.t&&!this.active(2)){this.sound('step',{run});p.step=this.t+(run?.27:p.crouch>.4?.57:.38)}
    p.inv=Math.max(0,p.inv-dt)
    if(p.delay>0)p.delay-=dt
    if(p.reload){
      const w=weapons[p.slot]
      p.reload+=dt/w.time
      if(p.reload>=1){p.ammo[p.slot]=w.mag;p.reload=0}
    }
    this.camera()
    if(p.delay<=0&&!p.reload&&!this.pulse.aiming){
      if(!p.glitched&&!p.link&&(input.fire||input.tap||n('KeyJ')))this.shoot(input.touch)
      else if(!p.ammo[p.slot])this.reload()
    }
    p.delay=Math.max(0,p.delay)
    input.tap=false
  }
  tick(dt,input){
    if(this.result)return
    this.t+=dt
    if(this.t>=this.toastUntil)this.toast=''
    this.hit=Math.max(0,this.hit-dt*5.9)
    this.damage=Math.max(0,this.damage-dt*2)
    this.touch=input.touch
    tickSignature(this,dt)
    this.remoteStep?.(dt)
    if(this.p.hp)this.move(dt,input)
    if(!this.staging)this.elapsed+=dt
    this.blast=Math.max(0,this.blast-dt*2.9)
    this.pulse.tick(this,dt)
    if(this.lab)labTick(this,dt,input)
    const busy=!this.p.hp||this.p.link||this.p.glitched
    mission(this,dt,!busy&&input.take,!busy&&(input.touch||input.keys.has('KeyE')))
    input.take=false
    battle(this,dt)
    this.fx.tick(dt,this)
    this.hq.tick(this.t)
    const p=this.p
    const cloaked=this.active(2)
    p.cd=p.cd<=dt+1e-8?0:p.cd-dt
    p.active=p.active<=dt+1e-8?0:p.active-dt
    if(cloaked&&!p.active)this.note('隐身结束',1.1)
    if(!p.active)this.skillStats=null
  }
  resize(w,h){
    this.cam.aspect=w/h
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.65,Math.sqrt(2100000/(w*h))))
    this.renderer.setSize(w,h,false)
    if(this.p)this.camera()
  }
  render(dt){
    this.vaultFX.update(this)
    this.teamFX.update(this)
    this.signatureFX.update(this)
    this.clusters.update(this)
    if(this.lab)this.distillFX.update(this)
    this.aimTarget=this.pulse.aiming?null:this.trace(this.touch).bot
    // Visual recoil only, so the blast never changes the player's aim.
    if(this.blast)this.cam.rotateZ(Math.sin(this.t*78)*this.blast*.032)
    this.renderer.render(this.scene,this.cam)
    if(this.blast)this.camera()
    const {slot,ads,walk,sprint,reload,active}=this.p
    this.gear.render({dt,scale:this.p.scale,t:this.t,aspect:this.cam.aspect,slot,ads,walk,sprint,reload,
      lower:this.lower,tint:this.agent.color,skill:active?this.agent.id:-1,
      remaining:active,elapsed:active?this.agent.duration-active:0})
  }
}
