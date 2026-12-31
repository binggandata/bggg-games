import {mapContact} from './visibility.js'

// The full map is north-up. Reuse the exact floor painted for the rotating radar.
const cyan='#5eeeff',red='#ff6a54',gold='#ffda72',ink='#081015',green='#b2fc39'
export function drawTactics(canvas,g,floor){
  const c=canvas.getContext('2d')
  c.drawImage(floor,0,0)
  c.save()
  c.translate(canvas.width/2,canvas.height/2)
  c.scale(12,12)
  function box(x,z,w,h,col){
    c.fillStyle=col
    c.fillRect(x-w/2,z-h/2,w,h)
  }
  function mark({x,z},r,col){
    c.beginPath();c.arc(x,z,r,0,Math.PI*2)
    c.fillStyle=col;c.fill()
    c.lineWidth=.36;c.strokeStyle=ink;c.stroke()
  }
  function text(x,z,words,col,size=3.3){
    c.font='bold '+size+'px "PingFang SC",Arial,sans-serif'
    c.textAlign='center';c.textBaseline='middle'
    c.fillStyle=col;c.fillText(words,x,z)
  }
  if(g.staging){
    box(0,21,17,11,cyan+'24')
    box(0,-18,36,15,red+'17')
    for(const s of [-1,1]){
      box(41*s,-5,35,36,red+'17')
      box(74*s,-26,26,45,'#ffb76216')
    }
  }
  if(g.trail.length){
    c.beginPath()
    for(const p of g.trail)c.lineTo(p.x,p.z)
    c.lineWidth=.76;c.strokeStyle=green;c.stroke()
  }
  if(g.lab){
    for(const [side,{x,z,r,name}] of g.homes.entries()){
      const color=side?red:cyan
      const labelX=x+r+13
      box(labelX,z,22.8,5.64,ink)
      text(labelX,z+.15,name,color)
      box(x+r+.98,z,2.5,.44,color)
      mark({x,z},r,color)
      box(x,z,3.1,1,ink)
      box(x,z,1,3.1,ink)
    }
  }
  for(const gate of g.hq.gates){
    if(gate.open)continue
    box(gate.x,gate.z,3.8,5.6,ink)
    for(let j=-1;j<=1;j++)box(gate.x+j*1.1,gate.z,.74,4.8,'#ff9e39')
  }
  for(const card of g.cards){
    if(card.taken)continue
    const locked=card.auth?!card.auth.done:!g.boss||g.boss.hp>0
    const color=locked?'#d9e0e4':green
    box(card.x,card.z,6.3,6.3,ink)
    box(card.x,card.z,5.5,5.5,color)
    text(card.x,card.z+.25,card.id,ink,4.1)
    if(card.auth&&!card.auth.done){
      const {x,z}=card.auth
      c.save();c.translate(x,z);c.rotate(Math.PI/4)
      box(0,0,5.3,5.3,ink);box(0,0,4.5,4.5,gold);c.restore()
      text(x,z+.12,card.id,ink,3.1)
    }
  }
  if(g.count===3){
    box(0,24,11,5,cyan);text(0,24,'撤离',ink)
  }
  if(g.post){
    c.beginPath();c.arc(g.post.x,g.post.z,5.5,0,Math.PI*2)
    c.strokeStyle=gold;c.lineWidth=.52;c.stroke()
    text(g.post.x,g.post.z,'守',gold,3.5)
  }
  for(const b of g.bots){
    if(!mapContact(g,b))continue
    if(b.hacked){mark(b,1.6,cyan);continue}
    if(b.security){
      box(b.x,b.z,3.1,3.1,ink);box(b.x,b.z,2.26,2.26,'#ffb65b')
    }else mark(b,b.boss?2.2:1.37,red)
  }
  for(const a of g.allies)if(a.hp)mark(a,1,cyan)
  // The leaked positions stay where they were sampled even after the
  // guards leave. Hollow marks distinguish them from visible enemies.
  if(g.lab)for(const echo of g.echoes){
    if(g.t>=echo.until)continue
    c.save();c.translate(echo.x,echo.z);c.rotate(Math.PI/4)
    c.strokeStyle=ink;c.lineWidth=1.34;c.strokeRect(-1.9,-1.9,3.8,3.8)
    c.strokeStyle='#d990ff';c.lineWidth=.76;c.strokeRect(-1.9,-1.9,3.8,3.8)
    c.restore()
  }
  if(g.staging){
    for(const s of [-1,1]){
      box(s*43,20,32,6.7,ink)
      text(s*43,20,(s<0?'西翼':'东翼')+' · 4 主力',red,3.9)
    }
    box(0,-14.5,24,6,ink);text(0,-14.5,'金库 · 2 人',red)
    for(const s of [-1,1]){
      box(74*s,9,26,6.4,ink);text(74*s,9,'安保 × 8','#ffb65b',3.9)
    }
    const south=g.lab?10:11
    box(0,south,27,6,ink);text(0,south,'南区 · '+g.team.length+' 人',cyan)
  }
  for(const [z,tag] of [[-48,'北环快线'],[46,'南区货运港']]){
    box(0,z,30,6.6,ink);text(0,z+.15,tag,'#c5d8df',4)
  }
  c.translate(g.p.x,g.p.z);c.rotate(-g.p.yaw)
  c.beginPath()
  c.moveTo(0,-2.35);c.lineTo(1.72,1.62);c.lineTo(0,.95);c.lineTo(-1.72,1.62);c.closePath()
  c.strokeStyle=ink;c.lineWidth=.74;c.stroke();c.fillStyle='#fff';c.fill()
  c.restore()
}
