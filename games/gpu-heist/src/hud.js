import {glitchedPortrait} from './avatars.js'
import {unavailable,cleanse,limit,range as drainRange} from './distill.js'
import {signatureStatus} from './signature.js'
import {cameraSight,identifyDistance,mapContact} from './visibility.js'
import {objectives} from './targets.js'
import {portraits} from './portraits.js'
import {clamp,dist,timeText,skillTime} from './data.js'

const WHITE='#f7f9f7', LIME='#b2fc39', RED='#ff6947', INK='#070c0e'
const FRIEND='#5fe8f6', FOE='#ff8267', ORANGE='#ffad48'
const FACE='Arial,"PingFang SC","Microsoft YaHei",sans-serif'
const DIGITS='"SFMono-Bold",Consolas,"Liberation Mono",monospace'
const TAU=Math.PI*2

// Bake the floor once. The visible region rotates about the player, so forward
// always points up. All radar coordinates come from the actual collision map.
export function plan(boxes){
  const map=document.createElement('canvas'), s=12
  map.width=182*s;map.height=110*s
  const c=map.getContext('2d')
  c.translate(map.width/2,map.height/2);c.scale(s,s)
  c.fillStyle='#262e34'
  c.fillRect(-90,-54,180,108)
  c.strokeStyle='#353d43';c.lineWidth=.1
  c.beginPath()
  for(let i=-90;i<=90;i+=6){c.moveTo(i,-54);c.lineTo(i,54)}
  for(let i=-54;i<=54;i+=6){c.moveTo(-90,i);c.lineTo(90,i)}
  c.stroke()
  for(const {x,z,w,d,h,y=0,open} of boxes){
    // The destructible doors share the collision list, but not the floor cache.
    if(y>1.7||typeof open==='boolean')continue
    c.fillStyle=h>3?'#80888d':h>1.6?'#626b70':'#49545a'
    c.fillRect(x-w/2,z-d/2,w,d)
  }
  return map
}

export function hudLayout(w,h,touch){
    const unit=clamp(Math.min(w/1270,h/760),.73,1.65)
    const W=w/unit,H=h/unit,cx=W/2,cy=H/2
    const compact=touch||W<890||H<640
    const portrait=w/h<.8
    const pad=compact?13:25
    const radius=compact?Math.max(43,Math.min(67,W*.10,H*.126)):83
    return {unit,W,H,cx,cy,compact,portrait,pad,radius}
}

export function createHud(canvas,floor){
  const ctx=canvas.getContext('2d')
  function rect(x,y,w,h,color){
    ctx.fillStyle=color;ctx.fillRect(x,y,w,h)
  }
  function circle(x,y,r,color,stroke=0){
    ctx.beginPath();ctx.arc(x,y,r,0,TAU)
    if(stroke){
      ctx.lineWidth=stroke;ctx.strokeStyle=color;ctx.stroke()
    }else{ctx.fillStyle=color;ctx.fill()}
  }
  function poly(points,color){
    ctx.fillStyle=color;ctx.beginPath()
    for(let i=0;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1])
    ctx.closePath();ctx.fill()
  }
  function label(str,x,y,size,color=WHITE,align='left',mono=false,maxWidth=1000){
    ctx.font='bold '+size+'px '+(mono?DIGITS:FACE)
    ctx.fillStyle=color
    ctx.textAlign=align
    ctx.textBaseline='middle'
    ctx.shadowColor='#000d';ctx.shadowBlur=4
    ctx.fillText(str,x,y,maxWidth)
    ctx.shadowBlur=0
  }
  function bar(x,y,w,h,fraction,n,color){
    rect(x-1,y-1,w+2,h+2,'#050809c0')
    const end=clamp(fraction)*w
    for(let i=0;i<n;i++){
      const a=i*w/n,b=(i+1)*w/n-(i<n-1?1.5:0)
      rect(x+a,y,b-a,h,'#69706e88')
      if(end>a)rect(x+a,y,Math.min(end,b)-a,h,color)
    }
  }
  function key(k,x,y,color){
    rect(x,y,19,18,color)
    ctx.fillStyle=INK;ctx.font='bold 14px '+FACE
    ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.fillText(k,x+9.5,y+10)
  }

  function grenade(x,y,scale,color){
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(scale,scale)
    ctx.rotate(.28)
    circle(-5,-8,2.9,color,1.7)
    poly([-3,-10,4,-10,9,-6,10,0,8,0,7,-5,3,-8,-3,-8],color)
    rect(-3,-7,6,3,color)
    poly([-4,-4,4,-4,7,-1,7,6,4,10,-4,10,-7,6,-7,-1],color)
    poly([1,-3,-4,4,-.7,4,-2,9,4,1,1,1,3,-3],INK)
    ctx.restore()
  }

  function radar(g,pad,r){
    const {x,z,yaw}=g.p
    const gates=g.hq?.gates||[]
    const goals=objectives(g)
    const goal=goals[0]?.o
    const scale=r/(26+clamp(((goal?Math.hypot(goal.x-x,goal.z-z):0)-22)/50)*16)
    const cs=Math.cos(yaw)*scale,sn=Math.sin(yaw)*scale
    ctx.save()
    ctx.translate(pad+r,pad+r)
    circle(0,0,r+2,'#060c10d8')
    circle(0,0,r+1,'#d4e2eb66',1)
    ctx.save()
    ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.clip()
    ctx.save()
    ctx.rotate(yaw)
    ctx.globalAlpha=.9
    ctx.drawImage(floor,(-floor.width/24-x)*scale,(-floor.height/24-z)*scale,floor.width*scale/12,floor.height*scale/12)
    for(const gate of gates){
      if(gate.open)continue
      rect((gate.x-x-gate.w/2)*scale,(gate.z-z-gate.d/2)*scale,
        gate.w*scale,gate.d*scale,ORANGE)
    }
    ctx.restore()
    const cone=ctx.createRadialGradient(0,0,0,0,0,r*.86)
    cone.addColorStop(0,'#bbff5077');cone.addColorStop(1,'#b2fc3900')
    ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,r,-2.29,-.85)
    ctx.closePath();ctx.fillStyle=cone;ctx.fill()
    function project(o,edge=false){
      const u=cs*(o.x-x)-sn*(o.z-z),v=sn*(o.x-x)+cs*(o.z-z)
      const k=edge?Math.min(1,(r-12)/Math.max(1,Math.hypot(u,v))):1
      return [u*k,v*k]
    }
    if(g.active(3)){
      const wave=clamp((g.agent.duration-g.p.active)*1.7)
      circle(0,0,11*scale*wave,'#b483ff38')
      circle(0,0,11*scale*wave,'#debbff',1.3)
    }
    if(g.trail?.length>1){
      ctx.save()
      ctx.lineJoin='round';ctx.lineCap='round'
      ctx.beginPath();ctx.moveTo(0,0)
      for(let i=1;i<g.trail.length;i++)ctx.lineTo(...project(g.trail[i]))
      ctx.strokeStyle='#081117';ctx.lineWidth=5;ctx.stroke()
      ctx.strokeStyle=goals[0]?.color||LIME;ctx.lineWidth=2.8;ctx.stroke()
      ctx.setLineDash([2,10]);ctx.lineDashOffset=-g.t*15
      ctx.strokeStyle=WHITE;ctx.lineWidth=1.8;ctx.stroke()
      ctx.restore()
    }
    if(g.lab){
      for(const [i,home] of g.homes.entries()){
        const [u,v]=project(home)
        const col=i?FOE:FRIEND
        circle(u,v,home.r*scale,col+'4a')
        circle(u,v,home.r*scale,col,1.5)
        rect(u-1.5,v-5,3,10,col);rect(u-5,v-1.5,10,3,col)
      }
      for(const ghost of g.echoes){
        if(g.t>=ghost.until)continue
        const [u,v]=project(ghost,true)
        ctx.save();ctx.translate(u,v);ctx.rotate(Math.PI/4)
        ctx.strokeStyle='#f0a9ff';ctx.lineWidth=2.2
        ctx.strokeRect(-4,-4,8,8);ctx.restore()
      }
    }
    for(const med of g.meds){
      if(med.taken)continue
      const [u,v]=project(med)
      rect(u-4,v-4,8,8,'#146749')
      rect(u-1,v-3,2,6,WHITE);rect(u-3,v-1,6,2,WHITE)
    }
    for(const gate of gates){
      if(gate.open)continue
      const [u,v]=project(gate)
      if(Math.hypot(u,v)>r+7)continue
      const size=r<65?6.5:8
      circle(u,v,size,'#21180d')
      circle(u,v,size,ORANGE,1)
      grenade(u,v,size/13,ORANGE)
    }
    if(g.post){
      const [u,v]=project(g.post,true)
      circle(u,v,9,'#ffda72',2)
      rect(u-1,v-4,2,9,'#ffda72');rect(u,v-4,5,4,'#ffda72')
    }
    for(const ally of g.allies||[]){
      if(ally.hp<=0)continue
      const [u,v]=project(ally)
      const size=r<68?2.6:3
      circle(u,v,size+1.1,'#03272e')
      circle(u,v,size,ally.glitched?'#fa79e0':FRIEND)
    }
    for(const b of g.bots){
      if(!mapContact(g,b))continue
      if(b.hacked){
        const [u,v]=project(b,true)
        circle(u,v,6,'#0a1820')
        circle(u,v,5,'#b288ff',1.7)
        circle(u,v,3,FRIEND)
        continue
      }
      const [u,v]=project(b)
      const size=b.boss?5:3
      circle(u,v,size+1.3,'#380904')
      if(b.security)rect(u-size,v-size,size*2,size*2,'#ffaf55')
      else circle(u,v,size,'#ff5b42')
      if(b.boss)circle(u,v,8,RED,1.4)
    }
    const markers=[]
    for(const {o,id,color,lock,current} of goals){
      let [a,b]=project(o,true)
      const k=r<65?8:9.6
      if(markers.some(([x,y])=>Math.hypot(x-a,y-b)<k*2.6)){
        const angle=Math.atan2(b,a)+k*2.85/(r-14)
        a=Math.cos(angle)*(r-14);b=Math.sin(angle)*(r-14)
      }
      markers.push([a,b])
      if(current)circle(a,b,k+3,color,1.15)
      if(lock){
        rect(a-k-1,b-k-1,2*k+2,2*k+2,INK)
        rect(a-k,b-k,2*k,2*k,color)
        ctx.beginPath();ctx.arc(a,b-k,4,Math.PI,TAU)
        ctx.strokeStyle=INK;ctx.lineWidth=4;ctx.stroke()
        ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke()
      }else{
        poly([a,b-k-1,a+k+1,b,a,b+k+1,a-k-1,b],INK)
        poly([a,b-k,a+k,b,a,b+k,a-k,b],color)
      }
      ctx.font='bold '+(k+2)+'px '+FACE;ctx.textAlign='center';ctx.textBaseline='middle'
      ctx.fillStyle=INK;ctx.fillText(id,a,b+.6)
    }
    poly([0,-9,7,7,0,4,-7,7],INK)
    poly([0,-7,5.5,5.5,0,2.9,-5.5,5.5],WHITE)
    ctx.restore()
    const zoneSize=r<65?13:14
    const width=zoneSize*g.zone.length+22
    rect(-width/2,r-4,width,23,'#0b1015bd')
    label(g.zone,0,r+8,zoneSize,WHITE,'center')
    ctx.restore()
  }

  // Edge lighting keeps the centre clear, even when aiming down sights.
  function stealth(g,W,H){
    const pulse=.83+.09*Math.sin(g.t*3.6)
    ctx.save()
    ctx.scale(W,H)
    ctx.globalAlpha=pulse*Math.min(1,g.p.active*3)
    const veil=ctx.createRadialGradient(.5,.5,.27,.5,.5,.71)
    veil.addColorStop(0,'#658bff00')
    veil.addColorStop(.43,'#5545ff22')
    veil.addColorStop(.73,'#7652f595')
    veil.addColorStop(1,'#7ccaf9d0')
    rect(0,0,1,1,veil)
    ctx.restore()
    for(const side of [0,1]){
      ctx.save()
      if(side){ctx.translate(W,0);ctx.scale(-1,1)}
      const edge=Math.min(W*.18,H*.22)
      const glow=ctx.createLinearGradient(0,0,edge,0)
      glow.addColorStop(0,'#b5ecffb5');glow.addColorStop(.09,'#5a9dff6a')
      glow.addColorStop(.48,'#7750e52e');glow.addColorStop(1,'#503ae000')
      rect(0,0,edge,H,glow)
      // Fine refracted contours drift independently along the screen edges.
      for(let j=0;j<3;j++){
        ctx.beginPath()
        for(let n=0;n<=36;n++){
          const u=n/36
          const wave=Math.sin(u*10+g.t*1.7+side+j)+.42*Math.sin(u*22-g.t*.88)
          ctx.lineTo(edge*(.085+j*.121+.044*wave+Math.abs(u-.5)**3),H*u)
        }
        ctx.strokeStyle=['#def7ff69','#89bcff46','#d6bbff2c'][j]
        ctx.lineWidth=1.3;ctx.stroke()
      }
      ctx.restore()
    }
  }

  function skillStatus(g,x,y,maxWidth){
    const {agent:a,p}=g
    const hidden=g.active(2)
    const stats=g.skillStats
    const benefit=[
      '增伤 80%',stats.blocks?'已格挡 '+stats.blocks+' 次':'伤害免疫',
      '隐身','命中 '+stats.hits+' 人','射速 ×2','减伤 50%',
      stats.healed?'共恢复 '+stats.healed+' HP':'Token 已补满','全队减伤 60%',
      '全队增伤 60%','移速 +50%'
    ][a.id]
    const wide=maxWidth>=226
    const title=wide?a.skill+'  ·  '+benefit:benefit
    ctx.font='bold 14px '+FACE
    const w=Math.min(maxWidth,Math.max(168,Math.ceil(ctx.measureText(title).width)+92)),h=28
    const color=hidden?'#b5c5ff':a.color
    const left=x-w/2,right=x+w/2
    rect(left,y-h/2,w,h,hidden?'#21153ae5':'#07121ee0')
    rect(left,y+h/2-2,w,2,'#8ba4b75c')
    rect(left,y+h/2-2,w*clamp(p.active/a.duration),2,color)
    ctx.save();ctx.translate(left+16,y-1)
    ctx.strokeStyle=color;ctx.lineWidth=1.8;ctx.lineJoin='round';ctx.lineCap='round'
    ctx.beginPath()
    if(hidden||a.id===0){
      ctx.moveTo(-9,0);ctx.quadraticCurveTo(0,-11,9,0)
      ctx.quadraticCurveTo(0,11,-9,0);ctx.stroke()
      circle(0,0,2.6,color)
      if(hidden){ctx.beginPath();ctx.moveTo(-7,7);ctx.lineTo(7,-7);ctx.stroke()}
    }else if(a.id===1||a.id===7){
      ctx.moveTo(0,-8);ctx.lineTo(7,-5);ctx.lineTo(6,3);ctx.lineTo(0,8)
      ctx.lineTo(-6,3);ctx.lineTo(-7,-5);ctx.closePath();ctx.stroke()
    }else if(a.id===5||a.id===6){
      rect(-7,-2,14,4,color);rect(-2,-7,4,14,color)
    }else if(a.id===3){
      circle(0,0,7,color,1.5);circle(0,0,3,color,1.5)
    }else poly([1,-9,-7,1,-1,1,-3,9,7,-2,1,-2],color)
    ctx.restore()
    label(title,left+32,y,14,WHITE,'left',false,w-86)
    label(skillTime(p.active),right-9,y,14,color,'right',true)
  }

  function mission(g,x,y,width,compact,touch){
    const size=compact?15:16
    ctx.font='bold '+size+'px '+FACE
    const taskW=Math.max(40,Math.min(width-74,ctx.measureText(g.task).width))
    const left=x-(taskW+70)/2
    label(timeText(g.elapsed),x,y+14,compact?23:28,WHITE,'center',true)
    if(g.allies){
      const ours=g.allies.reduce((n,a)=>n+(a.hp>0),Number(g.p.hp>0))
      const theirs=g.bots.reduce((n,b)=>n+(b.hp>0&&!b.boss),0)
      const span=compact?58:72
      const font=compact?21:24
      for(const side of [-1,1]){
        const own=side<0,color=own?FRIEND:FOE
        const mx=x+side*span
        label(own?ours:theirs,mx,y+14,font,color,'center',true)
        if(width>=2*(span+54)){
          label(own?'我方':'敌方',mx+side*34,y+14,compact?13:14,color,'center')
        }
      }
    }
    const line=y+(compact?40:44)
    label(g.task,left,line,size,WHITE,'left',false,taskW)
    const gx=left+taskW+11
    rect(gx,line-6,20,12,LIME)
    for(let i=0;i<2;i++)circle(gx+5.5+9*i,line,3.3,INK)
    rect(gx+2,line+6,11,2,LIME)
    rect(gx-2,line-7,2,16,LIME)
    label(g.count+'/3',gx+27,line+1,17,LIME,'left',true)
    if(g.boss?.hp>0){
      const b=g.boss,v=b.vault,hp=clamp(b.hp/b.max),w=Math.min(width,328)
      const cy=line+31,narrow=w<235,phase=v?.phase
      const danger=phase==='charge'&&v.atRisk,vent=phase==='vent'
      const color=danger?'#ff7048':vent?'#ffde73':phase==='charge'?FRIEND:b.rage?'#ff9056':'#dae3ee'
      const timer=v?skillTime(v.left):''
      const status=phase==='charge'?(danger?(v.follow?'追击 · 再闪':'横移躲炮'):'避开红线')+'  '+timer:
        phase==='beam'?'重炮齐射':vent?'散热 · 打头  '+timer:phase==='dash'?'侧冲  ·  准备横移':
        b.rage?'超频  ·  三路重炮':'装甲防御'
      rect(x-w/2-5,cy-14,w+10,36,danger?'#451207ec':'#080d14dc')
      label(narrow?'机甲':'黑夹克',x-w/2,cy,14)
      label(status,x,cy,14,color,'center',false,w-(narrow?68:100))
      label(Math.ceil(hp*100)+'%',x+w/2,cy,14,RED,'right',true)
      bar(x-w/2,cy+11,w,7,hp,10,RED)
      if(phase==='charge'||vent)rect(x-w/2,cy-14,w*v.left/v.duration,2,color)
      if(danger)rect(x-w/2-5,cy-14,3,36,'#ff6248')
    }
    if(g.p.special>0){
      const special=g.signature
      const cy=line+(g.boss?.hp>0?72:29)+(g.p.active?33:0)
      const info=signatureStatus(g)
      const w=Math.min(width,Math.max(269,74+15*(special.name.length+info.length)))
      const labelText=w<230?info:special.name+'  ·  '+info
      rect(x-w/2,cy-14,w,28,'#100d1ced')
      rect(x-w/2,cy+12,w*g.p.special/special.duration,2,special.color)
      label(labelText,x-w/2+9,cy,14,WHITE,'left',false,w-66)
      label(skillTime(g.p.special),x+w/2-9,cy,14,special.color,'right',true)
    }
    if(g.p.active>0)skillStatus(g,x,line+(g.boss?.hp>0?72:29),width)
    else if(g.staging&&!g.boss?.hp){
      label(g.lab?(touch?'瞄准 10 米内角色 · 长按蒸馏':'瞄准 10 米内角色 · 按住 T 蒸馏'):(touch?'移动出发 · 点雷达看部署':'移动出发 · 按住 Tab 查看部署'),x,line+26,compact?14:15,FRIEND,'center',false,width)
    }
  }

  function feed(g,right,top,compact,limit){
    if(!g.feed?.length)return
    const font=compact?14:15
    const maxName=compact?84:106
    const line=compact?24:28
    ctx.save()
    // The newest entries sit closest to the top. Hide old rows without
    // mutating simulation state or requiring a separate UI timer.
    for(let i=g.feed.length-1,n=0;i>=0&&n<limit;i--){
      const {from,to,friendly,victimOurs,at,head}=g.feed[i]
      const age=g.t-at
      if(age>=4)break
      if(age<0)continue
      const color=friendly?FRIEND:FOE
      const cy=top+line*(n+.5)
      n++
      ctx.font='bold '+font+'px '+FACE
      const ax=Math.min(maxName,ctx.measureText(from).width)
      const bx=Math.min(maxName,ctx.measureText(to).width)
      const width=ax+bx+58,icon=right-bx-29
      ctx.globalAlpha=clamp((4-age)*2.5)
      rect(right-width,cy-line/2+1,width,line-2,'#080e14b8')
      rect(right-2,cy-line/2+1,2,line-2,color)
      label(from,icon-18,cy+.5,font,color,'right',false,maxName)
      label(to,right-11,cy+.5,font,victimOurs?FRIEND:FOE,'right',false,maxName)
      if(head){
        label('爆头',icon,cy,12,'#ffca65','center')
        continue
      }
      if(friendly===victimOurs){
        label('误伤',icon,cy,12,'#ff95df','center')
        continue
      }
      // A small, single-colour rifle silhouette reads at mobile sizes.
      ctx.save()
      ctx.translate(icon,cy)
      poly([-13,-3,-8,-3,-7,-2,0,-2,0,-4,4,-4,4,-2,8,-2,8,-1,13,-1,13,1,6,1,7,5,3,5,2,1,-2,1,-3,5,-6,5,-5,1,-8,1,-13,3],WHITE)
      ctx.restore()
    }
    ctx.restore()
  }

  function incoming(g,cx,cy,pad,H,compact,touch){
    const h=g.lastWound
    if(!h)return
    const age=g.t-h.at
    if(h.angle!==null&&age<.78){
      ctx.save()
      ctx.translate(cx,cy)
      ctx.rotate(h.angle+g.p.yaw)
      ctx.globalAlpha=clamp((.78-age)*2.7)
      const r=compact?52:72
      ctx.lineCap='round'
      ctx.beginPath()
      ctx.arc(0,0,r,-Math.PI*.625,-Math.PI*.375)
      ctx.strokeStyle='#3a0802bb';ctx.lineWidth=7;ctx.stroke()
      ctx.strokeStyle=h.head?'#ffc062':'#ff5139';ctx.lineWidth=4;ctx.stroke()
      poly([0,-r-10,-6,-r,6,-r],'#fff2ce')
      ctx.restore()
    }
    const crit=g.lastCritical
    if(crit&&g.t-crit.at<1.55){
      const y=H-pad-(compact?62:78)-18-(touch?0:30*(+g.lab+Number(!!g.signature)))
      const source=g.bots.find(b=>b.name===crit.from)
      const known=source?.hp&&(g.active(0)||dist(g.p,source)<=identifyDistance&&cameraSight(g,source))
      const text=(known?crit.from+'  ·  ':'')+(crit.head?'头部中弹':'重炮命中')
      ctx.save()
      ctx.globalAlpha=clamp((1.55-(g.t-crit.at))*3.5)
      rect(pad,y-13,196,26,'#421511ec');rect(pad,y-13,3,26,RED)
      label(text,pad+9,y,14,'#ffdea4','left',false,139)
      label('−'+crit.damage,pad+188,y,16,'#ff9071','right',true,40)
      ctx.restore()
    }
  }

  function vitals(g,x,y,compact,touch){
    const p=g.p,agent=g.agent
    const hp=p.hp/p.max,color=hp<=.3?RED:LIME
    const img=p.glitched?glitchedPortrait(agent.name,portraits[agent.name]):portraits[agent.name]
    const size=compact?45:58
    const total=compact?216:287
    const start=x+size+12,right=x+total
    const h=compact?62:78
    ctx.save()
    ctx.translate(0,y-h)
    if(img?.naturalWidth||img?.width){
      rect(x,2,size,size,'#101416a8')
      ctx.drawImage(img,x,2,size,size)
      rect(x,size+2,size,3,agent.color)
    }
    label(agent.name,start,compact?15:19,compact?14:16,WHITE,'left',false,total-size-88)
    const health=Math.max(0,Math.ceil(p.hp))+''
    const font=compact?24:32
    const xp=right-health.length*font*.603-16
    rect(xp,compact?13:17,12,4,color)
    rect(xp+4,compact?9:13,4,12,color)
    label(health,right,compact?15:19,font,hp<=.3?RED:WHITE,'right',true)
    bar(start,compact?30:38,right-start,compact?7:10,hp,compact?15:20,color)
    const active=p.active>0, ready=p.cd<=0
    const accent=active?agent.color:ready?LIME:'#cad0d1'
    if(active&&(agent.id===5||agent.id===9)&&g.skillStats.healed){
      const until=agent.duration-p.active
      if(agent.id===9||until<2){
        const str='恢复 +'+g.skillStats.healed
        rect(right-85,-24,85,22,'#07161bef')
        label(str,right-7,-12,14,'#86ffbb','right')
      }
    }
    if(active&&agent.id===1){
      const pulse=g.skillStats.impact&&g.t-g.skillStats.impact.at<.28
      // Keep the actual HP bar visible underneath the shield timer.
      rect(start,compact?25:31,(right-start)*p.active/agent.duration,4,pulse?'#fff9ac':'#ffb43c')
    }
    if(g.signature&&!touch){
      const extra=g.signature
      const color=p.glitched?'#ff9cd9':p.specialCD&&!p.special?'#bfc9d0':extra.color
      const top=g.lab?-47:-17,span=170
      rect(x,top-12,span,25,'#080c15ca')
      key('C',x+3,top-9,color)
      label(extra.name,x+31,top,14,color)
      const state=p.glitched?'失控':p.special>0?skillTime(p.special):p.specialCD?Math.ceil(p.specialCD)+'s':'就绪'
      label(state,x+span-9,top,14,color,'right',true)
      if(p.specialCD)rect(x,top+12,span*(p.special?p.special/extra.duration:1-p.specialCD/extra.cool),2,color)
    }
    if(g.lab&&!touch){
      const y=-17,tint=p.glitched?'#fface1':'#dfb6ff'
      const status=p.glitched?'失智':p.link?'连接中':p.readyAt>g.t?Math.ceil(p.readyAt-g.t)+'s':p.stacks>=limit?'已满':'就绪'
      rect(x,y-12,135,25,'#080c15bf')
      key('T',x+3,y-9,tint)
      label('蒸馏',x+31,y,14,tint)
      label(status,x+125,y,14,tint,'right')
    }
    if(!touch)key('F',start,h-19,accent)
    label(p.glitched?'技能失控':agent.skill,start+(touch?0:26),h-9,14,p.glitched?'#ff9cd9':WHITE)
    label(p.glitched?'回训':active?skillTime(p.active):ready?'就绪':Math.ceil(p.cd)+' s',right,h-9,14,accent,'right')
    if(active||!ready){
      const ratio=active?p.active/agent.duration:1-p.cd/agent.cool
      rect(start,h+4,right-start,2,'#ffffff44')
      rect(start,h+4,clamp(ratio)*(right-start),2,accent)
    }
    ctx.restore()
  }

  function inventory(g,x,y,compact){
    const n=g.p.bombs
    if(!Number.isFinite(n))return
    const color=n>0?ORANGE:'#a0a5a9'
    const aiming=g.pulse?.aiming
    // Keep a gap above the weapon selector even at compact desktop sizes.
    const width=154,left=x-width,cy=y-(compact?87:154)
    rect(left,cy-15,width,30,aiming?'#48280bed':'#090d10cb')
    rect(x-2,cy-15,2,30,color)
    key('G',left+6,cy-9,color)
    grenade(left+41,cy+.5,.98,color)
    label('脉冲炸弹',left+56,cy+1,14,n?WHITE:color)
    label(n,x-24,cy+1,18,color,'right',true)
    label('/3',x-6,cy+1,13,'#c2cace','right',true)
    if(aiming)rect(left,cy+13,width,2,ORANGE)
  }

  function weapon(g,x,y,compact,nearJump){
    const {slot,reload,ammo}=g.p
    const w=g.weapons[slot],n=ammo[slot]
    const overdrive=g.active(4),low=!overdrive&&n<=w.mag*.2
    const wide=compact?132:154
    const line=compact?54:72
    const quantity=compact?33:43
    if(!compact){
      for(const [i,gun] of g.weapons.entries()){
        const cy=y-line-25*(2-i)
        const selected=i===slot
        rect(x-wide,cy-11,wide,22,selected?'#090d10bf':'#090d1066')
        if(selected)rect(x-2,cy-11,2,22,LIME)
        label(i+1,x-wide+11,cy+1,13,selected?LIME:'#c2cace','left',true)
        label(gun.name,x-12,cy+1,14,selected?WHITE:'#c2cace','right')
      }
    }else label(w.name,x-(nearJump?68:0),y-line,15,LIME,'right')
    if(overdrive){
      label('∞',x,y-(compact?25:32),quantity+8,g.agent.color,'right',true)
      label('无限 Token',x-49,y-(compact?25:32),15,WHITE,'right')
      bar(x-wide,y-6,wide,6,g.p.active/g.agent.duration,18,g.agent.color)
      return
    }
    const baseline=y-(compact?25:32)
    if(reload>0){
      label('补充 Token',x-wide,baseline,compact?14:16,LIME)
      label(Math.floor(reload*100)+'%',x,baseline,compact?19:23,WHITE,'right',true)
      bar(x-wide,y-6,wide,6,reload,1,LIME)
      return
    }
    label('Token',x-wide,baseline+1,compact?14:16,low?RED:LIME)
    label(n,x-42,baseline,quantity,low?RED:WHITE,'right',true)
    label('/',x-32,baseline+2,18,'#c6cbcf','center')
    label('∞',x,baseline+1,26,'#dce4e7','right')
    bar(x-wide,y-6,wide,6,n/w.mag,w.mag,low?RED:WHITE)
  }

  function reticle(g,x,y){
    const {ads,walk}=g.p
    ctx.save()
    ctx.translate(x,y)
    if(ads<.98){
      const gap=(5+4*walk)*(1-ads*.55)
      ctx.globalAlpha=1-ads
      for(let i=0;i<4;i++){
        rect(-2,gap-1,4,9,'#040609ce')
        rect(-1,gap,2,7,WHITE)
        ctx.rotate(TAU/4)
      }
      rect(-2,-2,4,4,INK);rect(-1,-1,2,2,WHITE)
    }
    if(ads>.8&&!g.pulse.aiming){
      ctx.globalAlpha=clamp((ads-.8)*5)
      circle(0,0,2.15,'#210b0bba')
      circle(0,0,1.36,'#ff4936')
    }
    if(g.hit>0){
      const gap=7+(1-g.hit)*5
      const c=g.frag?RED:g.crit?LIME:WHITE
      ctx.globalAlpha=Math.sqrt(clamp(g.hit))
      ctx.rotate(TAU/8)
      for(let i=0;i<4;i++){
        rect(-2.2,gap-1,4.4,10,'#161415c9')
        rect(-1.25,gap,2.5,8,c)
        ctx.rotate(TAU/4)
      }
    }
    ctx.restore()
  }

  function labStatus(g,cx,cy,W,H,touch,portrait){
    const {p,drainAim,threat,labNotice}=g
    const enemy=threat?.link?.target===p
    const link=enemy?threat.link:p.link
    const violet='#dfb2ff',pink='#ff97de',ice='#7dffec'
    let title='',col=violet,ratio=-1
    if(p.glitched&&!p.training){
      const width=Math.min(115,W*.1)
      for(const side of [-1,1]){
        ctx.save()
        if(side>0){ctx.translate(W,0);ctx.scale(-1,1)}
        const grad=ctx.createLinearGradient(0,0,width,0)
        grad.addColorStop(0,'#ff52ba8c');grad.addColorStop(1,'#e95bff00')
        rect(0,0,width,H,grad)
        for(let i=0;i<16;i++){
          const t=g.t*3+i*16.5
          rect(0,H*((i/16+g.t*.13)%1),width*(.5+.4*Math.sin(t)),2+i%6,'#ff91ea70')
        }
        ctx.restore()
      }
    }
    if(link){
      col=enemy?'#ff947e':violet
      ratio=clamp(link.elapsed/link.duration)
      const wait=skillTime(link.duration-link.elapsed)
      title=enemy?threat.name+' 正在蒸馏你  ·  躲避或还击  '+wait:
        '蒸馏 '+(link.target.ally?'队友 ':'')+link.target.name+'   '+wait
      circle(cx,cy,28,'#090916ae',5)
      ctx.beginPath();ctx.arc(cx,cy,28,-Math.PI/2,TAU*ratio-Math.PI/2)
      ctx.strokeStyle=col;ctx.lineWidth=3;ctx.stroke()
    }else if(p.training){
      ratio=p.glitched?clamp(p.trained/cleanse):p.hp/p.max;col=ice
      title=p.glitched?'集群训练  ·  净化中   '+skillTime(cleanse-p.trained):'集群训练  ·  每秒恢复 40 生命'
    }else if(p.glitched){
      col=pink
      title=p.outburst?.until>g.t?'失控开火  →  '+p.outburst.name:labNotice&&labNotice.text.includes('蒸馏了你')?labNotice.text:'失智  ·  减速乱射，返回青色集群'
    }else if(labNotice){
      col=labNotice.color;title=labNotice.text
    }else if(drainAim?.hp&&dist(p,drainAim)<=drainRange&&cameraSight(g,drainAim)&&!g.pulse.aiming&&!g.reading&&!p.reload&&p.readyAt<=g.t&&p.stacks<limit){
      const u=drainAim
      const reason=unavailable(g,u)
      col=u.glitched?pink:u.ally?'#ffcf86':violet
      title=reason?u.name+'  ·  '+reason:(touch?'长按蒸馏 ':'按住 T 蒸馏 ')+u.name+(u.ally?'  ·  队友会失控':'')
    }else if(g.echoes.length){
      title='上下文泄露  ·  雷达标记 '+g.echoes.length+' 人   '+skillTime(g.echoes[0].until-g.t)
    }
    if(!title)return
    const y=cy+(touch&&portrait&&H<900?39:Math.min(70,H*.103))
    const font=H<520?14:16
    ctx.font='bold '+font+'px '+FACE
    const width=Math.min(W*(touch&&!portrait?.47:.87),Math.max(148,ctx.measureText(title).width+32))
    const left=cx-width/2
    rect(left,y-15,width,30,'#090c17e6')
    rect(left,y-15,3,30,col)
    label(title,cx,y+1,font,col,'center',false,width-18)
    if(ratio>=0){
      rect(left,y+15,width,3,'#151623')
      rect(left,y+15,width*ratio,3,col)
    }
  }

  function messages(g,x,y,width,touch,oneLine){
    if(!touch&&g.pulse?.aiming){
      const w=Math.min(width,236)
      rect(x-w/2,y-18,w,36,'#110f0bea')
      rect(x-w/2,y-18,3,36,ORANGE)
      grenade(x-w/2+22,y,.92,ORANGE)
      label('松开 G 投掷 · 右键取消',x+14,y+1,16,WHITE,'center',false,w-49)
      return
    }
    const progress=clamp(g.progress||0)
    const interacting=Boolean(g.prompt||progress)
    if(!g.toast&&!interacting)return
    ctx.save()
    ctx.font='bold 16px '+FACE
    if(interacting){
      const reading=progress>0||/显卡|读取|传输|按住|长按/.test(g.prompt)&&!g.prompt.includes('授权')
      const remaining=(Math.ceil((1-progress)*20)/10).toFixed(1)+'s'
      let msg=(g.prompt||'读取显卡').replace(/^(?:按住|长按|按)?\s*E\s*/i,'')
      if(reading){
        msg=msg.replace(/^(按住|长按|持续按住|自动)/,'').replace(/\s*2\s*秒$/,'')
        if(touch)msg='自动'+msg
      }
      const gap=touch?12:reading?75:39
      const extra=reading?56:12
      const w=Math.min(width,Math.max(reading?204:0,ctx.measureText(msg).width+gap+extra))
      const left=x-w/2
      rect(left,y-17,w,reading?40:34,'#050a0ee6')
      if(!touch){
        if(reading)label('按住',left+10,y+1,16)
        key('E',left+gap-29,y-9,LIME)
      }
      label(msg,left+gap+(w-gap-extra)/2,y+1,16,WHITE,'center',false,w-gap-extra)
      if(reading){
        label(remaining,left+w-10,y+1,15,LIME,'right',true)
        rect(left,y+18,w,5,'#485353')
        rect(left,y+18,w*progress,5,LIME)
      }
    }
    if(g.toast&&!(interacting&&oneLine)&&!(g.p.active&&g.toast.includes(g.agent.skill))){
      const cy=y+(interacting?47:0)
      ctx.font='bold 16px '+FACE
      const w=Math.min(width,ctx.measureText(g.toast).width+37)
      rect(x-w/2,cy-17,w,34,'#050a0eb8')
      rect(x-w/2,cy-17,3,34,LIME)
      label(g.toast,x,cy+1,16,WHITE,'center',false,w-24)
    }
    ctx.restore()
  }

  return function draw(g,w,h,touch=false){
    if(w<=0||h<=0)return
    const {unit,W,H,cx,cy,compact,portrait,pad,radius}=hudLayout(w,h,touch)
    ctx.save()
    ctx.scale(unit,unit)
    const shadow=ctx.createLinearGradient(0,0,0,H)
    shadow.addColorStop(0,'#061019a8')
    shadow.addColorStop(.21,'#06101900')
    shadow.addColorStop(.70,'#070d1000')
    shadow.addColorStop(1,'#04080cc5')
    rect(0,0,W,H,shadow)
    if(!g.active(1)&&!g.active(2)&&(g.damage>0||g.p.hp/g.p.max<.3)){
      const strength=Math.max(g.damage,g.p.hp/g.p.max<.3?.17+.06*Math.sin(g.t*5):0)
      ctx.save()
      ctx.scale(W,H)
      ctx.globalAlpha=clamp(strength)
      const damage=ctx.createRadialGradient(.5,.5,.18,.5,.5,.68)
      damage.addColorStop(0,'#bd1d0000')
      damage.addColorStop(.58,'#db22022b')
      damage.addColorStop(1,'#f72c03e6')
      rect(0,0,1,1,damage)
      ctx.restore()
    }
    if(g.active(2))stealth(g,W,H)
    radar(g,pad,radius)
    const inset=pad+radius*2+10
    const landscapeBar=h<=580&&w>=h
    const right=portrait?75:g.boss?.hp>0?(landscapeBar?167:230)/unit:76/unit
    const available=W-inset-right
    // In a short, nearly square viewport the director portrait can occupy
    // most of the top row. Move the score below the radar in this case.
    const stacked=available<150
    const wide=stacked?170:Math.min(342,available)
    const center=stacked?pad+wide/2:clamp(cx,inset+wide/2,W-right-wide/2)
    const missionTop=stacked?Math.max(90/unit,inset+12):pad-1
    mission(g,center,missionTop,wide,compact,touch)
    const feedTop=(landscapeBar?53:g.boss?.hp>0?90:67)/unit
    const overlaps=center+wide/2+8>W-pad-(compact?226:270)
    const missionEnd=missionTop+(compact?40:44)+(g.boss?.hp>0?43:0)+(g.p.active>0?48:g.staging?40:15)+(g.p.special>0?33:0)
    feed(g,W-pad,Math.max(feedTop,overlaps?missionEnd:0),compact,portrait||h<440?2:3)
    incoming(g,cx,cy,pad,H,compact,touch)
    vitals(g,pad,H-pad,compact,touch)
    const bossBelow=portrait&&g.boss?.hp>0
    const jumpBeside=touch&&bossBelow&&h<708
    const weaponX=W-pad-(jumpBeside?62:0),weaponY=H-pad-(bossBelow?65:0)
    weapon(g,weaponX,weaponY,compact,touch&&(h<490||bossBelow&&!jumpBeside))
    if(!touch)inventory(g,weaponX,weaponY,compact)
    if(g.lab)labStatus(g,cx,cy,W,H,touch,portrait)
    reticle(g,cx,cy)
    const shortTouch=touch&&!portrait&&w<500
    const toastY=touch&&portrait?Math.max(cy+31,Math.min(H*.605,H*.78-140/unit)):H*(touch?.605:.71)
    const labBusy=g.lab&&(g.p.glitched||g.p.training||g.p.link||g.threat||g.labNotice||g.drainAim||g.echoes.length)
    const messageY=labBusy?Math.max(toastY,cy+Math.min(70,H*.103)+46):toastY
    if(shortTouch)messages(g,W*.32,H-pad-87,W*.57,true,true)
    else messages(g,cx,messageY,Math.min(W*(touch&&!portrait?.42:.83),535),touch,touch&&portrait&&h<830)
    ctx.restore()
  }
}
