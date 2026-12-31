import {bodyScale} from './allegiance.js'
import {cameraSight,identifyDistance} from './visibility.js'
import {glitchedPortrait} from './avatars.js'
import {Vector3} from 'three'
import {dist,clamp} from './data.js'
import {portraits} from './portraits.js'

const v=new Vector3()
const green='#c0ff54',ink='#081012dd'
// A single list drives radar, lock state and world-space markers. The end
// of the routed path identifies the selected goal even after taking a detour.
export function objectives(g){
  if(g.lab&&g.p.glitched)return [{o:g.homes[0],id:'+',title:'训练',color:'#6ffffc',current:true}]
  if(g.count===3)return [{o:{x:0,z:24},id:'↑',title:'撤离',color:'#64ffff',current:true}]
  if(g.boss?.hp)return [{o:g.cards[2],id:'C',title:'金库',lock:true,color:'#ff865a',current:true}]
  const goals=[]
  for(const c of g.cards){
    if(c.taken||c.id==='C'&&g.count<2)continue
    const lock=Boolean(c.auth&&!c.auth.done)
    goals.push({o:lock?c.auth:c,id:c.id,title:lock?'授权':'显卡',lock,color:lock?'#ffca65':green})
  }
  const end=g.trail?.at(-1)||g.p
  goals.sort((a,b)=>dist(a.o,end)-dist(b.o,end))
  if(goals.length)goals[0].current=true
  return goals
}

const typeface='Arial,"PingFang SC","Microsoft YaHei",sans-serif'
const red='#ff6a51',gold='#ffd36a'

// Leave the missing segment bright for a moment before easing down to real HP.
// This uses simulation time, so pausing never expires an impact on the HUD.
function health(ctx,bot,x,y,w,h,hit,age){
  const ratio=clamp(bot.hp/bot.max)
  const lost=hit?Math.min(1-ratio,hit.damage/bot.max):0
  const trail=lost*(1-clamp((age-.18)/.44))**2
  ctx.fillStyle='#412b31';ctx.fillRect(x,y,w,h)
  if(trail>0){
    ctx.fillStyle=hit.head?gold:'#fff2cd'
    ctx.fillRect(x,y,w*(ratio+trail),h)
  }
  ctx.fillStyle=bot.hacked?'#65ffdd':bot.stun?'#c49cff':red
  ctx.fillRect(x,y,w*ratio,h)
  if(h>4){
    ctx.fillStyle='#0c0d1490'
    for(let i=1;i<4;i++)ctx.fillRect(x+i*w/4,y,1.5,h)
  }
}

function targetCard(ctx,b,d,x,bottom,width,height,hit,age,aimed,identified){
  ctx.save()
  ctx.translate(Math.round(x-width/2),Math.round(bottom-height))
  if(!aimed)ctx.globalAlpha=clamp((1.05-age)/.26)
  const icon=height-7,left=identified?icon+9:10
  ctx.fillStyle='#070d13eb';ctx.fillRect(0,0,width,height)
  ctx.fillStyle=b.stun?'#c49cff':red;ctx.fillRect(0,0,3,height)
  if(identified&&portraits[b.name])ctx.drawImage(b.glitched?glitchedPortrait(b.name,portraits[b.name]):portraits[b.name],5,2,icon,icon)
  else if(identified){
    // The vault mech has no portrait. Give it a mechanical warning glyph.
    ctx.fillStyle='#64302b';ctx.fillRect(7,4,icon-2,icon-2)
    ctx.fillStyle=red;ctx.fillRect(11,icon/2-2,icon-10,5)
    ctx.fillStyle='#ffe4c1';ctx.fillRect(15,icon/2,icon-18,1)
  }
  const line=(height-10)/2
  if(identified){
    ctx.textAlign='left';ctx.font='bold 15px '+typeface
    ctx.fillStyle='#fff';ctx.fillText(b.name+(b.glitched?' · 失智':b.link?' · 蒸馏':''),left,line,width-left-111)
  }
  ctx.textAlign='right'
  ctx.font='bold 13px '+typeface;ctx.fillStyle='#c6d2d8'
  ctx.fillText(Math.round(d)+' m',width-68,line,39)
  ctx.font='bold 15px '+typeface;ctx.fillStyle=b.hp<=b.max*.25?'#ff967a':'#fff'
  ctx.fillText(Math.ceil(b.hp)+' HP',width-8,line,55)
  health(ctx,b,left,height-11,width-left-8,7,hit,age)
  ctx.restore()
}

// Damage stays beside the reticle when the player changes targets.
function impact(ctx,hit,age,x,y){
  const dead=hit.killed
  const accent=hit.head?gold:dead?red:'#fff'
  ctx.save()
  ctx.translate(x,y-12*(1-(1-clamp(age/.48))**2))
  ctx.globalAlpha=clamp((.86-age)/.25)
  ctx.textAlign='left';ctx.shadowColor='#06080d';ctx.shadowBlur=4
  const text='−'+Math.round(hit.damage)
  ctx.font='900 '+Math.round(22+5*(1-clamp(age/.13)))+'px '+typeface
  ctx.fillStyle=accent;ctx.fillText(text,0,0)
  const status=dead?(hit.head?'爆头击倒':'击倒'):
    hit.phase==='charge'?'护盾减伤':hit.head&&hit.phase==='vent'?'弱点暴击':hit.head?'爆头':''
  if(status){
    ctx.font='bold 13px '+typeface
    ctx.fillText(status,0,20)
  }
  ctx.restore()
}

export function drawTargets(g,ctx,w,h){
  const s=clamp(Math.min(w/1270,h/760),.78,1.45)
  const W=w/s,H=h/s,{p,cam,boss}=g
  ctx.save();ctx.scale(s,s)
  ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.imageSmoothingEnabled=false
  const compact=H<650||W<890
  const cx=W/2,cy=H/2,scan=g.active(0)
  const occupied=[[cx,cy,30,27]]
  if(g.coachRect){
    const {left,top,width,height}=g.coachRect
    occupied.push([(left+width/2)/s,(top+height/2)/s,width/2/s,height/2/s])
  }
  const busy=(x,y,rx,ry)=>occupied.some(([u,v,a,b])=>Math.abs(u-x)<rx+a+4&&Math.abs(v-y)<ry+b+4)
  const top=compact?108:137
  const feed=g.feed?.some(item=>g.t-item.at<4)
  const bossOn=Boolean(boss?.hp)
  const radarEdge=compact?Math.min(172,Math.max(122,H*.25+30)):210
  const safeTop=x=>{
    const upper=x<radarEdge+34?radarEdge+53:0
    const right=x>W-(compact?248:308)&&feed?(compact?192:181):0
    const mid=Math.abs(x-W/2)<216?top+(bossOn?42:0):0
    return Math.max(upper,right,mid,82)
  }
  function position(o,y){
    const f=(o.x-p.x)*-Math.sin(p.yaw)-(o.z-p.z)*Math.cos(p.yaw)
    const side=Math.cos(p.yaw)*(o.x-p.x)-Math.sin(p.yaw)*(o.z-p.z)
    v.set(o.x,y,o.z).project(cam)
    const behind=f<=0||!Number.isFinite(v.x)||!Number.isFinite(v.y)
    const x=behind?(side>0?W:0):(1+v.x)*W*.5
    const sy=(1-v.y)*H*.5
    const onScreen=!behind&&v.z<1&&v.z>-1&&x>=0&&x<=W&&sy>=0&&sy<=H
    return {x,y:sy,off:behind||x<52||x>W-52,onScreen,
      visible:onScreen&&x>=14&&x<=W-14&&sy>safeTop(x)&&sy<H*.85}
  }
  const friends=g.allies.filter(a=>a.hp&&a.visible).map(a=>({
    head:position(a,(a.y||0)+(a.name==='DeepSeek'?2.13:2.04)*bodyScale(g,a)),d:dist(a,p),a
  }))
  const obscured=(pos,d)=>!scan&&friends.some(({head,d:near})=>
    head.onScreen&&near<d&&Math.abs(head.x-pos.x)<Math.max(42,H*.26/near)&&
    pos.y>head.y-22&&pos.y<head.y+H/near)
  const age=g.lastHit?g.t-g.lastHit.at:Infinity
  const shot=age>=0&&age<1.05?g.lastHit:null
  const aimed=!g.pulse?.aiming&&g.aimTarget?.hp>0?g.aimTarget:null
  const previous=shot?.bot
  // Keep a distant aim anonymous. The confirmed damage number survives
  // losing sight, but it cannot attach a live health bar to hidden targets.
  const identify=b=>scan||dist(p,b)<=identifyDistance
  let focus=aimed&&cameraSight(g,aimed)?aimed:null
  if(!focus&&previous?.hp>0&&identify(previous)&&cameraSight(g,previous)){
    const torso=position(previous,previous.boss?2.1:1.25)
    if(torso.onScreen&&!obscured(torso,dist(p,previous)))focus=previous
  }
  if(focus){
    const head=position(focus,focus.boss?3.8:2.09)
    const identified=identify(focus)
    const width=identified?(compact?208:230):121,height=identified?(compact?35:40):33
    const topClear=(bossOn?136:99)+height
    const ceiling=Math.min(cy-35,Math.max(topClear,cy-Math.min(132,H*.16)))
    const bottom=clamp(head.onScreen?head.y-11:cy-H*.13,ceiling,cy-(compact?35:49))
    const x=aimed?cx:clamp(head.x,Math.max(width/2+8,cx-100),Math.min(W-width/2-8,cx+100))
    targetCard(ctx,focus,dist(focus,p),x,bottom,width,height,
      previous===focus?shot:null,age,aimed===focus,identified)
    occupied.push([x,bottom-height/2,width/2,height/2])
  }
  if(shot&&age<.86){
    impact(ctx,shot,age,cx+43,cy-11)
    occupied.push([cx+77,cy-13,35,25])
  }

  function pin({o,id,title,color,lock,current}){
    const d=dist(o,p)
    if(d<2.45&&id!=='↑')return
    const card=id!=='↑'&&id!=='+'
    const height=lock?2.45:2.82
    const pos=position(o,height+Math.max(0,d-7)*.27)
    const width=card?76:50,edge=width/2+19
    const baseX=clamp(pos.x,edge,W-edge)
    const bottom=Math.min(H-74,H*.72)
    let x=baseX,y=clamp(pos.off?H*.45:pos.y,20,bottom)
    // Keep mission markers visible when their bearing crosses the reticle.
    // Try vertical offsets before moving a marker sideways.
    const sign=baseX<cx?-1:1
    const offsets=pos.off?[0]:[0,sign*90,-sign*90,sign*166,-sign*166]
    place:for(const dx of offsets){
      const u=clamp(baseX+dx,edge,W-edge)
      const minY=Math.max(20,Math.min(safeTop(u),bottom-61))
      const baseY=clamp(y,minY,bottom)
      for(const dy of [0,-61,61,-122,122]){
        const v=clamp(baseY+dy,minY,bottom)
        if(busy(u,v+12,width/2+4,27))continue
        x=u;y=v
        break place
      }
    }
    occupied.push([x,y+12,width/2+4,27])
    ctx.save();ctx.translate(x,y)
    ctx.fillStyle=ink;ctx.fillRect(-width/2,-14,width,28)
    ctx.strokeStyle=color;ctx.lineWidth=current?1.6:1
    ctx.strokeRect(-width/2,-14,width,28)
    if(card){
      ctx.fillStyle=color;ctx.fillRect(-37,-13,22,26)
      ctx.font='bold 16px Arial';ctx.fillStyle='#0a1318';ctx.fillText(id,-26,1)
      ctx.fillStyle=color
      if(lock){
        ctx.beginPath();ctx.arc(-4,-2,3,Math.PI,2*Math.PI);ctx.stroke()
        ctx.fillRect(-9,-2,10,8);ctx.fillStyle=ink;ctx.fillRect(-5,0,2,4)
      }else{
        ctx.fillRect(-10,-5,13,10);ctx.fillStyle=ink
        for(const u of [-7,0]){ctx.beginPath();ctx.arc(u,0,2.1,0,2*Math.PI);ctx.fill()}
      }
    }
    ctx.font='bold 14px Arial,"PingFang SC",sans-serif'
    ctx.fillStyle=color;ctx.fillText(title,card?20:0,1)
    ctx.font='bold 13px Arial';ctx.shadowColor='#000';ctx.shadowBlur=3;ctx.fillStyle='#fff'
    ctx.fillText(Math.ceil(d)+' m',0,26)
    ctx.fillStyle=color;ctx.beginPath()
    if(pos.off){
      const sign=x<W/2?-1:1
      ctx.moveTo(sign*(width/2+12),0);ctx.lineTo(sign*(width/2+4),-6);ctx.lineTo(sign*(width/2+4),6)
    }else{ctx.moveTo(-5,35);ctx.lineTo(0,40);ctx.lineTo(5,35)}
    ctx.fill();ctx.restore()
  }
  for(const goal of objectives(g))pin(goal)
  // Budget nearby labels around the crosshair. Only an active DeepSeek
  // scan can identify enemies at range or through cover.
  const tags=[]
  for(const b of g.bots){
    if(!b.hp||!identify(b))continue
    const d=dist(p,b)
    const pos=position(b,b.boss?3.8:2.09)
    if(!pos.visible)continue
    const blocked=!cameraSight(g,b)
    if(blocked&&!scan)continue
    if(scan){
      const center=position(b,b.boss?1.88:1)
      const l=clamp(H/Math.max(d,2)*.69,16,280)*(b.boss?2:1)
      ctx.save()
      if(blocked)ctx.setLineDash([4,4])
      ctx.strokeStyle='#5fd8ff99';ctx.lineWidth=1.5
      ctx.strokeRect(center.x-l*.49,center.y-l,l*.98,l*1.96)
      ctx.restore()
    }
    if(b.boss||b===focus||obscured(pos,d))continue
    tags.push({b,d,pos,blocked,score:Math.abs(pos.x-cx)+Math.abs(pos.y-cy)*.55+d*.5})
  }
  tags.sort((a,b)=>a.score-b.score)
  let room=scan?tags.length:(compact?3:5)-Number(Boolean(focus))
  for(const {b,d,pos,blocked} of tags){
    if(room<=0)break
    const r=Math.max(38,21+4*b.name.length)+(blocked?20:0)+(b.hacked?23:0)
    const scale=clamp(1.26-d*.024,.87,1.1)
    const x=clamp(pos.x,r*scale+4,W-r*scale-4)
    const natural=pos.y-15*scale
    const y=[natural,natural-33,natural-64].find(y=>
      y-14*scale>=safeTop(x)&&!busy(x,y,r*scale,14*scale))
    if(y===undefined)continue
    occupied.push([x,y,r*scale,14*scale])
    room--
    ctx.save();ctx.translate(x,y);ctx.scale(scale,scale)
    ctx.fillStyle=ink;ctx.fillRect(-r,-14,r*2,28)
    ctx.drawImage(b.glitched?glitchedPortrait(b.name,portraits[b.name]):portraits[b.name],-r+1,-14,27,25)
    ctx.fillStyle=b.hacked?'#76ffe9':blocked?'#94daff':'white';ctx.font='bold 14px '+typeface
    ctx.fillText((b.hacked?b.name+' · 策反':b.glitched?'失智':b.link?'蒸馏中':b.training?'训练中':b.stun?'眩晕':b.name)+(blocked?' · 遮挡':''),12,-1,r*2-28)
    health(ctx,b,-r,10,r*2,4,previous===b?shot:null,age)
    ctx.restore()
  }
  for(const {a,head:pos,d} of friends){
    if(d>16)continue
    if(!pos.visible||Math.abs(pos.x-cx)<48&&Math.abs(pos.y-cy)<60||busy(pos.x,pos.y-5,5,4))continue
    const task=(a.glitched||a.link||a.training)||!g.staging&&d<13&&H>630&&W>920
    const width=task?55:33
    const full=W>880&&p.ads<.45&&!busy(pos.x,pos.y-18,width,15)
    ctx.save();ctx.translate(pos.x,pos.y-2)
    ctx.fillStyle=a.glitched?'#ff97e6':a.link?'#deb4ff':'#66efff';ctx.shadowColor='#041b27';ctx.shadowBlur=3
    ctx.beginPath();ctx.moveTo(-5,-6);ctx.lineTo(5,-6);ctx.lineTo(0,0);ctx.fill()
    if(full){
      occupied.push([pos.x,pos.y-18,width,15])
      ctx.font='bold 13px Arial,"PingFang SC",sans-serif'
      ctx.fillText(task?a.name+' · '+(a.glitched?'失智':a.link?'蒸馏':a.training?'训练':a.task):a.name,0,-17,width*2)
      if(a.hp<a.max){
        ctx.fillStyle=ink;ctx.fillRect(-21,-30,42,3)
        ctx.fillStyle='#66efff';ctx.fillRect(-21,-30,42*a.hp/a.max,3)
      }
    }
    ctx.restore()
  }
  ctx.restore()
}
