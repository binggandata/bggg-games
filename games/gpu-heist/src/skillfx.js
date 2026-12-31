import {clamp} from './data.js'

// Gameplay time drives every phase. The HUD composites this layer below
// nameplates and aiming information, at the same scale as the other controls.
const TAU=Math.PI*2
const phase=(i,step)=>((i+1)*step)%1

function arc(c,x,y,r,color,width,start=0,end=TAU){
  c.beginPath();c.arc(x,y,r,start,end)
  c.strokeStyle=color;c.lineWidth=width;c.stroke()
}

function light(c,x,y,r,color){
  const grad=c.createRadialGradient(x,y,0,x,y,r)
  grad.addColorStop(0,color+'b0')
  grad.addColorStop(.27,color+'58')
  grad.addColorStop(1,color+'00')
  c.fillStyle=grad;c.fillRect(x-r,y-r,2*r,2*r)
}

function bubble(c,x,y,r){
  // Warm rim facing the shield, cooler reflected light underneath.
  const glass=c.createRadialGradient(x-.16*r,y-.15*r,.22*r,x,y,r)
  glass.addColorStop(0,'#ffb54b04');glass.addColorStop(.74,'#ffc77335')
  glass.addColorStop(1,'#ffde87b0')
  c.fillStyle=glass;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()
  arc(c,x,y,r,'#fff6c4c9',1)
  arc(c,x,y,r*.76,'#fffce7',r*.14,3.64,4.47)
  arc(c,x,y,r*.86,'#ffeef7aa',r*.1,.5,1.37)
}

// One bowed honeycomb sheet for both sides of the visor. Only its
// illumination changes each frame. Rebuild the path on a viewport change.
let cells,cellW,cellH
function membrane(W,H){
  if(cellW===W&&cellH===H)return cells
  cells=new Path2D();cellW=W;cellH=H
  const r=clamp(Math.min(W,H)*.043,18,45),pitch=Math.sqrt(3)*r
  for(let col=-1;col<5;col++)for(let row=-1;row<=H/pitch+1;row++){
    for(let i=0;i<6;i++){
      const angle=i*TAU/6
      const y=(row+(col%2)/2)*pitch+Math.sin(angle)*(r-1)
      const bow=(y/H-.5)**2
      const x=(1.5*col*r+Math.cos(angle)*(r-1))*(.82+bow)+bow*H*.27
      if(!i)cells.moveTo(x,y)
      else cells.lineTo(x,y)
    }
    cells.closePath()
  }
  return cells
}

function shell(c,W,H,t,hit){
  const reach=Math.min(W*.24,H*.245)
  const glow=c.createLinearGradient(0,0,reach,0)
  glow.addColorStop(0,'#ffea93e6');glow.addColorStop(.08,'#ffb32599')
  glow.addColorStop(.45,'#ff8e2638');glow.addColorStop(1,'#ffbb3700')
  c.fillStyle=glow;c.fillRect(0,0,reach,H)
  const film=c.createLinearGradient(0,0,reach,0)
  film.addColorStop(0,'#fffaafdb');film.addColorStop(.45,'#ffe39077')
  film.addColorStop(1,'#ffe39000')
  c.strokeStyle=film;c.lineWidth=1.3+hit
  c.stroke(membrane(W,H))
  // The moving rim, short specular segments and rising bubbles trace
  // the curvature of the shield, leaving the firing lane clear.
  for(let i=0;i<3;i++){
    const x=reach*(.32+i*.12+.023*Math.sin(t*2.5+i))
    c.beginPath();c.moveTo(x,-2)
    c.bezierCurveTo(-x*.12,H*.28,-x*.12,H*.72,x,H+2)
    c.strokeStyle=['#ffffd8e5','#ffd77399','#ffea9555'][i]
    c.lineWidth=[2.3,1.3,5][i];c.stroke()
  }
  for(let i=0;i<11;i++){
    const x=reach*(.13+.65*phase(i,.618)+.09*Math.sin(t*1.25+i*3))
    const y=(1-(phase(i,.387)+t*(.063+phase(i,.39)*.095))%1)*H
    const r=reach*(.016+.061*phase(i,.714)**2)
    bubble(c,x,y,r)
  }
}

function impact(c,g,W,H,hit,elapsed){
  if(!hit)return
  const age=(g.t-hit.at)/.64
  if(age<0||age>=1)return
  const angle=hit.angle+g.p.yaw
  const x=Math.sin(angle),y=-Math.cos(angle)
  const scale=Math.min(W,H)
  c.save()
  c.translate(W*.5,H*.5);c.globalAlpha*=1-age*age
  c.lineCap='round'
  const radius=scale*(.21+age*.053)
  const start=angle-Math.PI/2
  arc(c,0,0,radius,'#ff8e20a0',10,start-.32,start+.32)
  arc(c,0,0,radius,'#fffece',3,start-.32,start+.32)
  const ox=W*x*.33,oy=H*y*.32
  const r=scale*(.035+.14*(1-(1-age)**3))
  light(c,ox,oy,r,'#ffbc41')
  arc(c,ox,oy,r*.94,'#ffdc60b2',3)
  arc(c,ox,oy,r*.72,'#fff6b9aa',1.8)
  for(let i=0;i<11;i++){
    const a=i*TAU/11+elapsed*.28,d=r*(.63+phase(i,.71)*.6)
    c.fillStyle='#fffbc3';c.fillRect(ox+Math.cos(a)*d,oy+Math.sin(a)*d,3,3)
  }
  c.restore()
}

function scanner(c,W,H,t){
  const pos=(t*.52)%1
  const x=pos*(W+110)
  const beam=c.createLinearGradient(x-106,0,x,0)
  beam.addColorStop(0,'#479aff00');beam.addColorStop(1,'#3abaff38')
  c.fillStyle=beam;c.fillRect(x-106,0,106,H)
  c.fillStyle='#a3eeffa6';c.fillRect(x,0,1.4,H)
  for(let y=0;y<H;y+=16)c.fillRect(x-7,y,7,1)
}

// The remaining effects are drawn in local coordinates from each edge.
function edge(c,W,H,id,t,color,movement){
  const reach=Math.min(W*.23,H*.24)
  const stripe=c.createLinearGradient(0,0,reach,0)
  stripe.addColorStop(0,color+'a5');stripe.addColorStop(.27,color+'42')
  stripe.addColorStop(1,color+'00');c.fillStyle=stripe;c.fillRect(0,0,reach,H)
  c.strokeStyle=color;c.lineWidth=1.7;c.lineJoin='round'
  switch(id){
    case 0:
      for(let i=0;i<32;i++){
        const y=(i+.5)*H/32
        c.fillStyle=i%4===0?'#bcf9ff':'#87d3ffac'
        c.fillRect(9,y,i%4===0?22:9,1.5)
      }
      light(c,12,(t*.52%1)*H,42,'#77deff')
      break
    case 3:
      for(let i=0;i<3;i++){
        c.beginPath()
        for(let j=0;j<=108;j++){
          const f=j/108
          const wave=Math.sin(f*40-t*7+i)*(.5+.5*Math.cos(f*18+t*4))**2
          c.lineTo(reach*(.17+.12*i+wave*.14),f*H)
        }
        c.strokeStyle=i===0?'#ecdeff':color+'9d';c.stroke()
      }
      break
    case 4:
      for(let i=0;i<17;i++){
        const y=H*(i+.5)/17
        const f=(i/17+t*.84)%1
        c.fillStyle=f<.2?'#ffe4f4':color+'9c'
        const x=14+Math.abs(y-H*.5)*.13
        c.beginPath();c.moveTo(x,y-5);c.lineTo(x+16,y-12)
        c.lineTo(x+16,y);c.lineTo(x,y+7);c.closePath();c.fill()
        if(f<.2)light(c,x,y,32,color)
      }
      break
    case 5: case 6:
      for(let i=0;i<13;i++){
        const age=(phase(i,.382)+t*(id===5?.23:.52))%1
        const x=reach*(.12+.85*phase(i,.562)),y=H*(1-age)
        const r=4+7*phase(i,.733)
        c.fillStyle=i%3?color:'#eafffb'
        if(id===6){
          c.beginPath();c.moveTo(0,y-x*.48);c.lineTo(x*.62,y);c.lineTo(x,y)
          c.strokeStyle=color+'77';c.stroke()
        }
        c.fillRect(x-r,y-r*.3,2*r,.6*r);c.fillRect(x-r*.3,y-r,.6*r,2*r)
      }
      break
    case 7:
      for(let i=-1;i<10;i++){
        const y=H*i/9,r=H/9*.47,x=reach*(.14+.12*Math.sin(i*.76+t*1.4)**2)
        c.beginPath();c.moveTo(0,y-r);c.lineTo(x,y-r);c.lineTo(x+r*.33,y)
        c.lineTo(x,y+r);c.lineTo(0,y+r)
        c.fillStyle='#58ffe738';c.fill();c.stroke()
        c.fillStyle='#adfff2';c.fillRect(x+5,y-2,8,4)
      }
      break
    case 8:
      for(let i=0;i<39;i++){
        const f=(phase(i,.382)+t*(.23+.26*phase(i,.156)))%1
        const x=reach*(phase(i,.532)+.16*Math.sin(i+t*3))
        const y=(1-f)*H,r=1.3+phase(i,.74)*2
        if(i%6===0)light(c,x,y,r*8,'#ff8a25')
        c.fillStyle=i%3?'#ffb236':'#fff3a5'
        c.beginPath();c.moveTo(x,y);c.lineTo(x+r,y+r*3);c.lineTo(x-r,y+r*5);c.fill()
      }
      break
    case 9:
      for(let i=0;i<32;i++){
        const f=(phase(i,.755)+t*(.86+.65*phase(i,.34)))%1
        const x=reach*(1-f),y=H*(.5+(phase(i,.618)-.5)*(1-.26*(1-f)))
        const dx=reach*(.14+movement*.36)*(1-f*.62)
        c.beginPath();c.moveTo(x,y);c.lineTo(x-dx,y+(y-H*.5)*dx/(W*.5-x))
        c.strokeStyle=i%4===0?'#ecffffa4':color+'b3';c.stroke()
      }
      break
  }
}

export function drawSkill(g,c,w,h){
  const {agent,p,skillStats}=g
  if(!p.active||agent.id===2)return // Kimi has her own refracted veil.
  const id=agent.id,color=agent.color,age=agent.duration-p.active
  const impactAge=skillStats.impact?g.t-skillStats.impact.at:Infinity
  const hit=clamp(1-impactAge/.55)
  const size=Math.min(w,h)
  c.save()
  c.globalAlpha=clamp(p.active*4)*(.93+.07*Math.cos(4*age))*(1-p.ads*.28)
  // The outward wave makes the actual activation frame easy to see.
  const intro=age/(id===3?.83:.48)
  if(intro<1){
    c.save();c.globalAlpha*=1-intro
    const r=Math.max(30,size*.12)+Math.hypot(w,h)*.54*intro
    arc(c,w*.5,h*.5,r,color+'56',16)
    arc(c,w*.5,h*.5,r,'#ffffffe0',1.8)
    if(id===3)arc(c,w*.5,h*.5,r*.78,color,3.5)
    c.restore()
  }
  c.save()
  c.scale(w,h)
  const glow=c.createRadialGradient(.5,.5,.28,.5,.5,.68)
  glow.addColorStop(0,color+'00');glow.addColorStop(.39,color+'08')
  glow.addColorStop(.8,color+(id===1?'6c':'3e'));glow.addColorStop(1,color+'b4')
  c.fillStyle=glow;c.fillRect(0,0,1,1);c.restore()
  for(let side=0;side<2;side++){
    c.save()
    if(side){c.translate(w,0);c.scale(-1,1)}
    const t=age+side*.29
    if(id===1)shell(c,w,h,t,hit)
    else edge(c,w,h,id,t,color,p.walk)
    c.restore()
  }
  if(id===0)scanner(c,w,h,age)
  if(id===1)impact(c,g,w,h,skillStats.impact,age)
  c.restore()
}
