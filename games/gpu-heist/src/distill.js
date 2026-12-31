import {friendly,bodyScale} from './allegiance.js'
import {Vector3} from 'three'
import {agents,factions,dist,clamp} from './data.js'

// All three ratings are percentages. A transfer conserves each rating across
// the roster. Equipment, healing and leaving the training zone never reset it.
const profiles=[
  [100,96,114],[104,95,108],[94,111,102],[97,100,116],[110,105,89],
  [107,94,105],[95,102,112],[108,93,101],[112,101,92],[94,112,97],
  [96,102,116],[106,95,111],[98,110,103],[113,103,90],[107,95,100],
  [98,102,108],[105,104,94],[94,112,102],[98,96,115],[110,98,96]
]
const names=[...agents.map(a=>a.name),...factions]
export function baseStats(name){
  if(name.startsWith('安保'))return {power:88,speed:98,mind:78}
  const [power,speed,mind]=profiles[names.indexOf(name)]||[100,100,100]
  return {power,speed,mind}
}
export const gain={power:10,speed:6,mind:12}
export const range=10, cooldown=12, limit=3, cleanse=1.2
const origin=new Vector3(),direction=new Vector3(),forward=new Vector3()
const side=(g,u)=>friendly(g,u)?0:1
const home=(g,u)=>g.homes[side(g,u)]
function inside(g,u){
  const h=home(g,u)
  return dist(u,h)<=h.r&&(u.y||0)<.6
}

export function resetLab(g){
  g.units=[...g.team,...g.bots]
  for(const u of g.units){
    Object.assign(u,{
      stats:g.lab?baseStats(u.name):{power:100,speed:100,mind:100},
      stacks:0,glitched:false,training:false,trained:0,credit:0,link:null,readyAt:0,
      escape:null,recall:false,redeploy:false,wildTarget:null,erraticAt:0,shieldUntil:0,distills:0
    })
  }
  g.drainAim=g.threat=null
  g.echoes=[]
  g.nextDrain=[4.6,3.1]
  g.labNotice=null
  g.drainHeld=false
}

function sight(g,a,b){
  origin.set(a.x,(a.y||0)+1.5*bodyScale(g,a),a.z)
  direction.set(b.x,(b.y||0)+1.38*bodyScale(g,b),b.z).sub(origin)
  const d=direction.length()
  return d<=range+.02&&g.phys.ray(origin,direction.normalize(),d)>=d-.03
}
function aligned(g,b,tracking){
  const {cam}=g
  direction.set(b.x,(b.y||0)+1.31*bodyScale(g,b),b.z).sub(cam.position)
  const d=direction.length()
  const dot=cam.getWorldDirection(forward).dot(direction)/d
  const tolerance=(tracking?.26:g.touch?.095:.054)+.43/Math.max(1,d)
  return dot>=Math.cos(tolerance)?dot-.0018*d:-1
}

function select(g){
  let candidate=null,best=0
  for(const u of g.units){
    if(u===g.p||!u.hp||dist(g.p,u)>range)continue
    const score=aligned(g,u,false)
    if(score>best&&sight(g,g.p,u)){candidate=u;best=score}
  }
  return candidate
}

export function unavailable(g,u){
  if(!u?.hp||u.boss)return '瞄准 10 米内的队友或对手'
  if(u.hacked)return '已策反的守卫无法蒸馏'
  if(u.glitched)return '对方已失智'
  if(u.stacks<=-limit)return '目标属性已达下限'
  if(u.shieldUntil>g.t||inside(g,u))return '目标受集群保护'
  if((u===g.p&&(g.active(1)||g.active(2)))||(u.roleId===1||u.roleId===2)&&u.active>0)return '目标受技能保护'
  return ''
}

function notify(g,text,color='#e2b3ff',duration=2.3){
  g.labNotice={text,color,until:g.t+duration}
}
function start(g,a,target){
  const duration=(a===g.p?1.4:1.75)*100/a.stats.mind
  a.link={target,elapsed:0,duration,damage:0}
  a.burst=0
  if(a===g.p){
    g.labNotice=null;g.staging=false;g.sound('link')
  }else controllerFor(g,target)?.sound('warn')
}

const controllerFor=(g,u)=>u===g.p?g:u.remote?g.remotePlayers?.find(c=>c.p===u):null
function interrupted(g,a){
  const owner=controllerFor(g,a)
  if(owner)notify(owner,'蒸馏中断','#ffbf77',.85)
  else if(a.link&&controllerFor(g,a.link.target))notify(controllerFor(g,a.link.target),'已摆脱蒸馏','#75ecff',1.2)
  a.link=null
  if(!owner)a.readyAt=g.t+1.5
}
export function releaseLink(g){
  if(g.p.link)interrupted(g,g.p)
  g.drainHeld=false
}

function transfer(g,a,b){
  for(const stat in gain){
    a.stats[stat]+=gain[stat];b.stats[stat]-=gain[stat]
  }
  ++a.stacks;--b.stacks;++a.distills
  a.link=b.link=null
  a.readyAt=g.t+cooldown
  b.glitched=true;b.disorientedUntil=g.t+1.65;b.wildTarget=a;b.recall=true;b.escape=null;b.erraticAt=g.t+.32
  b.burst=0;b.target=null;b.patient=null;b.trained=0
  g.scanAt=g.planAt=g.nextRoute=0
  const victim=controllerFor(g,b),owner=controllerFor(g,a)
  if(victim){
    victim.pulse.cancel()
    b.active=0;victim.skillStats=null
    victim.sound('warn')
    notify(victim,a.name+' 蒸馏了你  ·  算力 −10   带宽 −6   推理 −12','#ff9a76',3)
  }
  if(friendly(g,a)&&!friendly(g,b)){
    // Snapshot, not live tracking. A guard can move away from the leaked spot.
    g.echoes=g.bots.filter(u=>u!==b&&!u.boss&&!u.hacked&&u.hp&&dist(u,b)<=18)
      .map(u=>({x:u.x,z:u.z,until:g.t+5}))
  }else if(!friendly(g,a)&&friendly(g,b)){
    for(const u of g.bots)if(!u.boss&&!u.hacked&&u.hp&&dist(u,a)<18)u.aggro=Math.max(u.aggro,5)
  }
  if(owner){
    owner.sound('distilled')
    notify(owner,'算力 +10   带宽 +6   推理 +12  ·  '+b.name+' 失智','#d7ff82',2.8)
  }else if(b!==g.p&&dist(g.p,b)<20&&!g.labNotice){
    notify(g,a.name+' 蒸馏了 '+b.name+'  ·  注意乱射')
  }
  g.fx.burst(new Vector3(b.x,(b.y||0)+1.32*bodyScale(g,b),b.z),'#df94ff',13,2)
}
function train(g,u,dt){
  const atBase=inside(g,u)
  if(!atBase){
    u.training=false;u.trained=u.credit=0
    return
  }
  const active=u.hp<u.max||u.glitched||u.stun>0||!!u.burn
  if(active){
    if(!u.training)controllerFor(g,u)?.sound('heal')
    u.trained+=dt
    u.credit+=40*dt
    const heal=Math.floor(u.credit+1e-7)
    u.credit-=heal
    u.hp=Math.min(u.max,u.hp+heal)
    if(u.trained+1e-7>=cleanse&&(u.glitched||u.stun>0||u.burn)){
      u.glitched=false;u.stun=0;u.burst=0;u.target=null;u.burn=null
      u.shieldUntil=g.t+3
      const c=controllerFor(g,u)
      if(c){
        c.sound('auth')
        notify(c,'训练完成  ·  控制恢复，属性维持当前值','#7cffee')
      }
    }
  }
  u.training=u.hp<u.max||u.glitched||u.stun>0||!!u.burn
  if(!u.training){
    if(u.recall&&u!==g.p&&!u.ally)u.redeploy=true
    u.recall=false;u.escape=null;u.trained=u.credit=0
    if(active)g.planAt=g.scanAt=0
  }
}

function tryAI(g){
  for(let i=0;i<2;i++){
    if(i&&g.amnesiaUntil>g.t||g.nextDrain[i]>g.elapsed)continue
    g.nextDrain[i]=g.elapsed+.32
    let best=Infinity,actor=null,victim=null
    const peers=i?g.bots:g.allies
    for(const u of i?g.bots:g.allies){
      if(u.remote||!u.hp||u.boss||u.security||u.hacked||u.glitched||u.stun||u.recall||u.link||u.training||
         u.readyAt>g.t||u.stacks>=limit||u.hp<u.max*.27)continue
      const target=u.target
      if(!target?.hp||target.boss||target.hacked)continue
      let b=target
      // Only AI teammates may be donors for this fallback, never the player.
      if(dist(u,target)>range&&u.hp>u.max*.65&&u.stacks<1){
        const partner=peers.find(a=>a!==u&&!a.remote&&!a.boss&&a.hp&&a.hp<a.max*.32&&!a.link&&
          a.stacks>=0&&!unavailable(g,a)&&dist(u,a)<5&&sight(g,u,a))
        if(partner)b=partner
      }
      if(unavailable(g,b)||b.link?.target===u||g.units.some(o=>o.link?.target===b))continue
      const d=dist(u,b)
      const score=d-(b===g.p?1:0)-(u.stats.mind-100)*.05
      if(d<8.8&&score<best&&sight(g,u,b)){
        best=score;actor=u;victim=b
      }
    }
    if(actor){
      start(g,actor,victim)
      g.nextDrain[i]=g.elapsed+9
    }
  }
}

function drainControl(g,input){
  const {p}=g
  const hold=input.keys.has('KeyT')
  if(!hold)g.drainHeld=false
  g.drainAim=p.glitched||p.link||g.pulse.aiming?null:select(g)
  if(hold&&!g.drainHeld&&!p.link){
    const focus=g.drainAim
    let msg=''
    if(p.glitched)msg='失智中，返回我方集群'
    else if(p.reload||g.pulse.aiming||g.reading)msg='先结束当前动作'
    else if(p.readyAt>g.t)msg='蒸馏冷却中'
    else if(p.stacks>=limit)msg='属性增益已达上限'
    else msg=unavailable(g,focus)
    if(msg)notify(g,msg,'#ffd485',1.1)
    else start(g,p,focus)
    g.drainHeld=true
  }
}

export function labTick(g,dt,input){
  const {p}=g
  if(g.labNotice?.until<=g.t)g.labNotice=null
  if(g.echoes.length&&g.echoes[0].until<=g.t)g.echoes=[]
  for(const u of g.units){
    if(!u.hp){if(u.link)interrupted(g,u);u.training=false;continue}
    if(!u.hacked)train(g,u,dt)
  }
  if(p.hp)drainControl(g,input)
  for(const actor of g.remotePlayers||[]){
    if(actor.p.hp)drainControl(actor,actor.input)
    actor.threat=null
  }
  if(!g.staging)tryAI(g)
  g.threat=null
  for(const a of g.units){
    if(!a.link)continue
    const link=a.link,b=link.target,controller=a.remote?g.remotePlayers.find(r=>r.p===a):null
    const forgotten=g.amnesiaUntil>g.t&&!friendly(g,a)&&friendly(g,b)
    if(!a.hp||a.hacked||a.glitched||a.stun||forgotten||a.stacks>=limit||link.damage>=24||
      unavailable(g,b)||!sight(g,a,b)||a===p&&(!input.keys.has('KeyT')||aligned(g,b,true)<0)||controller&&(!controller.input.keys.has('KeyT')||aligned(controller,b,true)<0)){
      interrupted(g,a);continue
    }
    link.elapsed+=dt
    if(link.elapsed>=link.duration)transfer(g,a,b)
    else if(b===p)g.threat=a
    else if(b.remote){const c=g.remotePlayers.find(r=>r.p===b);if(c)c.threat=a}
  }
  if(g.threat&&!g.threat.link)g.threat=null
  if(p.hp&&p.glitched)wildFire(g,p)
  for(const actor of g.remotePlayers||[]){
    if(actor.labNotice?.until<=g.t)actor.labNotice=null
    if(actor.p.hp&&actor.p.glitched)wildFire(actor,actor.p)
  }
}

// A malfunction changes who a projectile may hit, never wall collision.
// The player keeps the camera and movement so they can navigate back.
function wildFire(g,u){
  if(u.stun||u.jammed||u.training||g.t<u.erraticAt)return
  u.erraticAt=g.t+.37
  const player=u===g.p
  if(player&&(u.reload||!u.ammo[u.slot]||u.delay>0))return
  const targets=g.units.filter(b=>b!==u&&b.hp&&!(b===g.p&&g.active(2))&&!(b.roleId===2&&b.active>0)&&dist(u,b)<range&&sight(g,u,b))
  if(!targets.length)return
  const b=targets[Math.floor(Math.random()*targets.length)]
  u.erraticAt=g.t+.84+Math.random()*.52
  u.wildTarget=b
  if(player){
    u.ammo[u.slot]--;u.delay=g.weapons[u.slot].delay;u.kick+=.018
    g.gear.fire(u.slot)
    u.outburst={name:b.name,until:g.t+.64}
  }else{
    u.flash=1
    g.spatial(u.ally?'ally':'enemy',u)
  }
  const pos=new Vector3(u.x,(u.y||0)+1.38*bodyScale(g,u),u.z)
  const dir=new Vector3(b.x,(b.y||0)+1.27*bodyScale(g,b),b.z).sub(pos).normalize()
  const len=g.phys.ray(pos,dir,15)
  g.fx.bolt(pos,dir,'#ff78eb',22,10*u.stats.power/100,len,u,true)
}

// Both factions follow a walkable route to their OWN cluster, then rejoin
// the squad or guard post. Replan if a breach changed the collision field.
export function labMotion(g,u,dt){
  if(!g.lab||u.boss||u.hacked)return null
  if(u.link)return {motion:0,face:u.link.target}
  if(g.p.link?.target===u&&u.ally)return {motion:0,face:g.p}
  if(!u.glitched&&!u.stun){
    const partner=g.units.find(a=>a.link?.target===u&&friendly(g,a)===friendly(g,u))
    if(partner)return {motion:0,face:partner}
  }
  if(!u.recall&&!u.redeploy&&!u.training&&u.hp<u.max*.28&&!u.target&&!u.stun){
    u.recall=true;u.escape=null
  }
  if(!u.glitched&&!u.recall&&!u.redeploy&&!u.training)return null
  if(u.glitched){
    wildFire(g,u)
    if(g.t<u.disorientedUntil)return {motion:0,face:u.wildTarget||g.p}
  }
  const back=u.redeploy&&!u.recall&&!u.training
  const goal=back?{x:u.startX,z:u.startZ}:home(g,u)
  u.task=u.glitched?'失智':u.training?'训练':back?'归队':'回训'
  if(!u.escape||g.t>u.escape.next||u.escape.map!==g.phys||u.escape.back!==back){
    u.escape={path:g.phys.path(u,goal),next:g.t+1.6,map:g.phys,back}
  }
  const path=u.escape.path
  while(path.length>1&&(dist(u,path[0])<.16||g.phys.clear(u.x,u.z,path[1].x,path[1].z)))path.shift()
  const target=path[0]||goal
  const d=dist(u,target)
  let motion=0
  if(!u.stun&&!u.training&&d>.02){
    const step=Math.min(d,dt*(u.ally?6.4:u.speed)*u.stats.speed/100*(u.glitched?.55:1)*(u.slowed?.5:1))
    g.phys.move(u,(target.x-u.x)*step/d,(target.z-u.z)*step/d,.42)
    motion=clamp(step/(dt*4||1))
  }
  if(back&&(dist(u,goal)<.6||u.target?.hp)){
    u.redeploy=false;u.escape=null
  }
  return {motion,face:u.glitched&&u.wildTarget?.hp?u.wildTarget:target}
}
