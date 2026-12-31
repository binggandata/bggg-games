import {Vector3} from 'three'
import {dist} from './data.js'

// C is independent of the original F cooldown. The definitions also drive
// the loadout, field manual and ability timers.
export const signatures={
  0:{name:'多头注意力',short:'分流',sound:'inject',duration:6,cool:20,color:'#74caff',desc:'6 秒内，命中溅射 45% 枪伤至 8 米内另两敌'},
  1:{name:'语音打断',short:'禁枪',sound:'compress',duration:5,cool:21,color:'#ff99aa',desc:'5 秒内，12 米内无遮挡的守卫无法开枪'},
  2:{name:'上下文压缩',short:'压缩',sound:'compress',duration:4,cool:20,color:'#8bddff',desc:'清除敌方追踪，全队 4 秒内不会被锁定'},
  3:{name:'提示词注入',short:'注入',sound:'inject',duration:8,cool:24,color:'#d8a2ff',desc:'瞄准 20 米内的守卫，策反对方 8 秒'},
  4:{name:'模型量化',short:'量化',sound:'quantize',duration:7,cool:20,color:'#ff9acb',desc:'缩至 60%，移速 +40%，枪伤 −30%，持续 7 秒'},
  5:{name:'代码补全',short:'补全',sound:'quantize',duration:7,cool:20,color:'#69f9ff',desc:'7 秒内无后坐力，命中返还 1 Token'},
  6:{name:'记忆回溯',short:'回溯',sound:'auth',duration:6,cool:26,color:'#65ffb4',desc:'6 秒内再按或受致命伤，回到原位并回复生命'},
  7:{name:'混合专家',short:'专家',sound:'power',duration:8,cool:20,color:'#c1b4ff',desc:'8 秒内腰射移速 +30%，开镜改为枪伤 +35%'},
  8:{name:'自回归续写',short:'点燃',sound:'inject',duration:6,cool:22,color:'#ffae57',desc:'6 秒内命中点燃 2 秒，每半秒造成 8 点伤害'},
  9:{name:'流量控制',short:'限流',sound:'compress',duration:6,cool:22,color:'#80d8ff',desc:'6 秒内，12 米内守卫减速 50%，来弹减速 60%'}
}
// All ten skills share one timer bar, but describe their actual state.
export function signatureStatus(g){
  const {p}=g
  switch(g.agent.id){
    case 0:return g.splits?'累计分流 '+g.splits+' 次':'8 m 双目标分流'
    case 1:return '12 m 禁枪 × '+g.bots.filter(b=>b.hp&&b.jammed).length
    case 2:return '全队脱锁'
    case 3:return g.controlled.name+' · 已策反'
    case 4:return '移速 +40%   枪伤 −30%'
    case 5:return '零后坐 · 返还 '+g.refunds
    case 6:return (g.touch?'再点回溯':'再按 C 回溯')+' · '+g.anchor.hp+' HP'
    case 7:return p.ads>=.5?'开镜 · 枪伤 +35%':'腰射 · 移速 +30%'
    case 8:return '灼烧 × '+g.bots.filter(b=>b.hp&&b.burn).length
    case 9:return '12 m 来弹减速 60%'
  }
}

export function resetSignature(g){
  g.signature=signatures[g.agent.id]||null
  g.controlled=null
  g.amnesiaUntil=0
  Object.assign(g.p,{special:0,specialCD:0,scale:1})
  g.anchor=null
  g.splits=g.refunds=0
  g.arcs=[]
  for(const b of g.pool){
    b.hacked=b.jammed=b.slowed=false
    b.hunt=b.burn=null
  }
  g.signatureFX.reset()
}
function forget(b){
  b.target=b.spot=null
  b.aggro=b.burst=b.flash=0
  b.vx=b.vz=0
  b.cd=Math.max(.38,b.cd)
}
function changeSide(g,b,convert){
  forget(b)
  b.hacked=convert
  b.hunt=null
  b.link=null
  g.controlled=convert?b:null
  for(const a of [...g.allies,...g.bots]){
    if(a.target===b){a.target=null;a.burst=0}
    if(a.link?.target===b)a.link=null
  }
  if(convert){
    b.stun=0
    b.redeploy=false
    g.lastHit=g.aimTarget=g.drainAim=null
  }
  g.scanAt=g.planAt=0
}

export function activateSignature(g){
  const {p,signature:s}=g
  if(!s||g.result||p.glitched||p.link||g.pulse.aiming)return
  if(g.anchor&&p.special){
    rewind(g)
    return
  }
  if(p.specialCD>0){
    if(!p.special)g.note(s.name+'冷却中  ·  '+Math.ceil(p.specialCD)+' 秒',.95)
    return
  }
  if(g.agent.id===3){
    g.camera()
    const target=g.trace(g.touch).bot
    if(!target||target.boss||dist(p,target)>20){
      g.note(target?.boss?'机甲无法注入':'请瞄准 20 米内的守卫',1.25)
      return
    }
    if(target.glitched||target.recall||target.training){
      g.note('失智或回训中的守卫无法注入',1.2)
      return
    }
    changeSide(g,target,true)
  }
  if(g.agent.id===2){
    g.amnesiaUntil=g.t+s.duration
    for(const b of g.bots){
      forget(b)
      b.link=null
    }
    g.threat=null;g.scanAt=0
  }
  if(g.agent.id===6)g.anchor={x:p.x,y:p.y,z:p.z,hp:p.hp}
  if(g.agent.id===5)p.kick=0
  g.splits=g.refunds=0
  p.special=s.duration;p.specialCD=s.cool
  g.staging=false
  g.sound(s.sound)
}

function expire(g){
  const b=g.agent.id===3&&g.controlled
  if(b){
    changeSide(g,b,false)
    if(b.hp)g.note('注入结束  ·  '+b.name+' 已恢复敌对',1.4)
  }
  if(g.agent.id===2&&g.amnesiaUntil>0){
    g.amnesiaUntil=0;g.scanAt=0
  }
  g.anchor=null
  g.p.special=0
}

// Save position and HP only. Collected cards, transferred attributes,
// spent ammunition, cooldowns and enemy state are never undone.
export function rewind(g){
  const {p,anchor}=g
  if(!anchor||!p.special||p.glitched)return false
  const {x,y,z,hp}=anchor
  g.fx.burst(new Vector3(p.x,p.y+.7,p.z),'#68ffc1',14)
  Object.assign(p,{x,y,z,vx:0,vy:0,vz:0,hp:Math.max(hp,p.hp),inv:.35,link:null})
  p.onFloor=y<=g.phys.floor(p,.35,y)
  g.reading=null;g.progress=0;g.damage=0
  g.pulse.cancel()
  g.planAt=g.scanAt=g.nextRoute=g.nextFlow=0
  expire(g)
  g.camera()
  g.sound('heal')
  g.note('记忆回溯  ·  已返回标记点',1.35)
  return true
}

function centre(b){
  return new Vector3(b.x,b.boss?2.15:1.24,b.z)
}
function split(g,report){
  const start=centre(report.bot)
  const near=[]
  for(const b of g.bots){
    if(!b.hp||b===report.bot||b.hacked||dist(report.bot,b)>8)continue
    const end=centre(b),dir=end.clone().sub(start),length=dir.length()
    if(g.phys.ray(start,dir.normalize(),length)>=length-.03)near.push({b,end,length})
  }
  near.sort((a,b)=>a.length-b.length)
  for(const {b,end} of near.slice(0,2)){
    g.hitBot(b,.45*report.damage,false)
    g.fx.burst(end,'#7ad7ff',8)
    g.arcs.push({start,end,at:g.t})
    ++g.splits
  }
}

// Per trigger, not per pellet. A shotgun refunds at most one Token and
// transfers only the first target's actual damage. Burns refresh in place.
export function afterShot(g,report){
  const {p,agent}=g
  if(agent.id===0)split(g,report)
  if(agent.id===5){p.ammo[p.slot]++;g.refunds++}
}
export function ignite(g,b){
  if(!b.hp)return
  if(!b.burn)b.burn={next:g.t+.5}
  b.burn.until=g.t+2
}
function fireTicks(g){
  for(const b of g.bots){
    const burn=b.burn
    if(!burn)continue
    if(b.hp&&burn.next<=g.t+1e-8&&burn.next<=burn.until+1e-8){
      burn.next+=.5
      g.hitBot(b,8,false)
      g.fx.burst(centre(b),'#ff9048',4,1.9)
      if(!b.hp&&g.lastHit?.bot===b){
        g.lastHit.killed=true
        g.lastHit.head=false
      }
    }
    if(!b.hp||g.t>=burn.until-1e-8)b.burn=null
  }
}

export function tickSignature(g,dt){
  const {p}=g
  if(!g.signature)return
  if(g.arcs.length)g.arcs=g.arcs.filter(a=>g.t-a.at<.27)
  if(g.agent.id===8)fireTicks(g)
  p.specialCD=p.specialCD<=dt+1e-8?0:p.specialCD-dt
  if(p.special){
    if(!p.hp||p.glitched||p.special<=dt+1e-8||(g.controlled&&!g.controlled.hp))expire(g)
    else p.special-=dt
  }
  if(g.agent.id===4){
    // Ease eye height, hitbox and hands together. Keep full weapon stats
    // and locomotion independent of interpolation at the end of a cast.
    const amount=Math.max(0,Math.min(1,(g.signature.duration-p.special)/.23,p.special/.23))
    const scale=1-.4*amount*amount*(3-2*amount)
    if(scale>p.scale)g.phys.expand(p,.35*scale,1.8*scale*(1-.34*(p.crouch||0)))
    p.scale=scale
  }
}
