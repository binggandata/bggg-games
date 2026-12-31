import {rects} from './bounds'
import {arenas} from './sbf/generated/openStageRegistry'
import {advance,motionTrack,drawPose} from './motion'
import {tau,clip,ring,orb,glow,line,aura,missile,swing} from './effects'
const images={},team=['#85ffff','#ff9c83','#ffe481','#cfb0ff']
const compact=matchMedia('(pointer:coarse),(max-width:1050px)')
let baseline=654
let arena,cast,fx,view,clock,shake,flash,notice,bg,tracks,isDuo,projectiles,feed
const alive=f=>f.state!=='ko'&&f.stocks>0
export async function preload(roster,i){
 const keep=new Set(['relics',i<2?'floors2':'floors',arenas[i].id,...roster.flatMap(h=>h.pic>=12?['stances','relics2','acts'+h.pic]:['fig'+h.pic,'acts'+h.pic])])
 for(const k of Object.keys(images))if(!keep.has(k))delete images[k]
 await Promise.all([...keep].map(k=>{
  if(!images[k]){const img=new Image();images[k]=img;img.src=MEDIA[k]}
  return images[k].decode()
 }))
}
export function startScene(i,heroes,duo){
 isDuo=duo;arena=i;cast=heroes;fx=[];view={x:0,y:0,z:.773,first:true};tracks=heroes.map(motionTrack)
 shake=flash=clock=0;notice=null;bg=images[arenas[i].id];projectiles=new Map();feed=[]
}
const pfx=(pos,color,count=12,force=1,dir=null)=>{
 for(let j=0;j<count;j++){
  const a=dir==null?Math.random()*tau:dir+(Math.random()-.5)*1.72,v=(Math.random()*10+2)*force,n=Math.random()*17+9
  fx.push({x:pos.x,y:-pos.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,size:1+Math.random()*2.5,color,n,max:n})
 }
}
const player=i=>i===0?'1P':i===1&&isDuo?'2P':'电脑 '+(i+1)
render.events=s=>{
 for(const f of fx){f.x+=f.vx;f.y+=f.vy;if(!f.shock&&!f.dust)f.vy+=.21;f.vx*=.96;f.n--}
 fx=fx.filter(f=>f.n>0).slice(-330)
 shake*=.77;flash*=.73
 if(notice&&--notice.n<=0)notice=null
 feed=feed.filter(n=>--n.life>0).slice(-2)
 for(const f of s.fighters)advance(tracks[f.slot],f,s,cast[f.slot])
 for(const [id] of projectiles)if(!s.projectiles.some(p=>p.id===id))projectiles.delete(id)
 for(const p of s.projectiles){
  // A reflected weapon keeps its original appearance and changes direction.
  if(!projectiles.has(p.id))projectiles.set(p.id,{h:cast[p.owner],points:[]})
  const item=projectiles.get(p.id)
  item.points.push({x:p.position.x,y:-p.position.y})
  if(item.points.length>13)item.points.shift()
  if(s.frame%2===0)pfx(p.position,item.h.tint,2,.29)
 }
 for(const e of s.events){
  const col=cast[e.slot]?.tint||'#ffe6a0'
  if(e.type==='match-start')notice={msg:'开战',n:31}
  if(e.type==='sudden-death')notice={msg:'决胜',n:56}
  if(e.type==='ko'){
   feed.push({life:85,color:team[e.slot],msg:(e.target!=null?player(e.target)+' 击飞 ':'')+player(e.slot)+(e.value===0?'　出局':e.target==null?'　坠落':'')})
   shake=12;flash=.16
  }
  if(!e.position)continue
  if(['hit','throw','shield-hit','shield-break','clank'].includes(e.type)){
   const power=e.type==='shield-hit'?.45:clip((e.damage||9)/10,.56,1.6)
   const dir=e.velocity?Math.atan2(-e.velocity.y,e.velocity.x):null
   shake=Math.max(shake,5*power)
   pfx(e.position,col,20,power,dir);pfx(e.position,'#fff1c1',12,1.4)
   fx.push({x:e.position.x,y:-e.position.y,vx:0,vy:0,n:13,max:13,shock:true,color:col,dir:dir||0,power})
  }
  if(['land','jump','dodge'].includes(e.type)){
   const y=e.position.y-s.fighters[e.slot].size.height*.5
   pfx({x:e.position.x,y},'#fff1cd',6,.47,-1.57)
   fx.push({x:e.position.x,y:-y,vx:0,vy:0,n:14,max:14,dust:true,color:e.type==='jump'?col:'#fff0d8'})
  }
  if(e.type==='attack-active')pfx(e.position,col,9,.57)
 }
}
function drawBase(c,p){
 const ground=p.kind==='ground',x=p.x-p.width/2,y=-p.y-p.height/2,w=p.width
 const lower=!ground&&p.y<0
 const art=arena<2?images.floors2:images.floors
 const [sx,sy,sw,sh,deck]=[...rects[12],[26,107,1486,216,112],[28,420,1483,248,441],[24,742,1489,251,750]][arena]
 const h=ground?Math.min(158,w*sh/sw):clip(w*sh/sw,38,52)
 c.save()
 glow(c,'#000a',ground?16:9);c.shadowOffsetY=ground?10:5
 c.drawImage(art,sx,sy,sw,sh,x,y-(deck-sy)*h/sh,w,h)
 c.restore()
 const tint=lower?'#89ffef':['#ffdc8f','#8bffcc','#ffcf7a','#aafff2','#6adfff'][arena]
 c.save();glow(c,tint,9);line(c,x+3,y,x+w-3,y,tint,ground?2.5:2)
 for(let k of [x+4,x+w-4])orb(c,k,y,ground?14:lower?13:8,tint)
 if(lower){
   const z=y-12+Math.cos(clock*.086)*3
   for(let i of [-1,1]){
    const k=p.x+i*(w*.5-26)
    line(c,k-8,z,k,z-7,'#a0fff4',3)
    line(c,k,z-7,k+8,z,'#a0fff4',3)
   }
   line(c,x,y,x+w,y,tint,3)
 }
 c.restore()
}

function fighter(c,f){
 const h=cast[f.slot],t=h.tint,D=f.facing,x=f.position.x,y=-f.position.y,b=f.size.height*.5
 const track=tracks[f.slot]
 if(!track.pose)advance(track,f,{frame:clock},h)
 const {pose,trace}=track
 c.save()
 if(f.grounded){
  c.fillStyle='#04071791';c.beginPath();c.ellipse(x,y+b,54,7,0,0,tau);c.fill()
  ring(c,x,y+b-2,43,team[f.slot],2,6,0,Math.PI)
 }
 if(f.state==='dodge'||(pose.move?.art===1&&!pose.move.ramp&&!pose.move.done)){
  for(let j=trace.length-10;j<trace.length-2;j+=3){
    const a=trace[j];if(!a)continue
    c.save();c.globalAlpha=.09+.2*j/trace.length;c.translate(a.x,a.y);c.scale(a.face,1)
    drawPose(c,images,h,a.pose,b);c.restore()
  }
 }
 if(f.state==='hitstun'||f.state==='dodge'||f.specialPhase==='active'){
  for(let j=1;j<trace.length;j++){
   const a=trace[j-1],p=trace[j]
   line(c,a.x,a.y,p.x,p.y,t+(18+j*8).toString(16),j*2.6)
  }
 }
 c.translate(x,y);c.scale(D,1)
 if(f.invulnerableFrames>0&&clock%10<4)c.globalAlpha=.62
 aura(c,images,h,f,pose,clock)
 c.save();glow(c,'#000d',8);c.shadowOffsetY=3
 drawPose(c,images,h,pose,b)
 c.restore()
 swing(c,images,h,f,pose,clock)
 if(f.state==='shield'){
  const r=64+25*f.shield/f.maxShield,col=team[f.slot]
  const g=c.createRadialGradient(0,-8,r*.4,0,-8,r)
  g.addColorStop(0,col+'09');g.addColorStop(.84,col+'50');g.addColorStop(1,col+'9c')
  c.fillStyle=g;c.beginPath();c.arc(0,-8,r,0,tau);c.fill()
  ring(c,0,-8,r,col,2.7);ring(c,0,-8,r-6,'#fffef0',3,r-6,clock*.055,clock*.055+1.36)
 }
 c.restore()
}
// Labels are placed in screen space. Keep the seat ID visible during casts.
function labels(c,actors){
 const bodies=actors.map(f=>({slot:f.slot,x:800+(f.position.x-view.x)*view.z,y:baseline+(view.y-f.position.y)*view.z}))
 const occupied=[{x:875,y:125,w:68}]
 for(const f of actors){
  const h=cast[f.slot],a=tracks[f.slot].pose.move
  const text=f.statusEffect==='sleep'?'沉睡':f.statusEffect?'定身':f.state==='ledge'?'攀边':
    a?.art>=0&&a.settle<.55?h.arts[a.art].label:null
  const x0=800+(f.position.x-view.x)*view.z,y0=baseline+(view.y-f.position.y)*view.z
  const col=team[f.slot],tag=player(f.slot)
  c.save();c.font='bold 20px "PingFang SC",sans-serif';c.textAlign='center'
  const w=Math.ceil(c.measureText(tag).width+(text?c.measureText(text).width+36:22))
  const center=clip(x0,w/2+7,1593-w/2)
  const y=clip(y0-128*view.z,143,770)
  let xx=center,yy=y
  for(const [dx,dy] of [[0,0],[0,-35],[-1,0],[1,0],[0,-70],[-1,-35],[1,-35],[0,-105],[-1,35],[1,35],[-2,0],[2,0],[0,-140],[0,-175]]){
   const px=center+dx*(w/2+73),py=y+dy
   if(py<137||py>800||px<w/2||px>1600-w/2)continue
   if(bodies.some(t=>t.slot!==f.slot&&Math.abs(t.x-px)<(w*.5+48*view.z)&&py>t.y-102*view.z-15&&py<t.y+60*view.z+15))continue
   if(!occupied.some(t=>Math.abs(px-t.x)<(t.w+w)*.5+4&&Math.abs(py-t.y)<33)){
     xx=px;yy=py;break
   }
  }
  occupied.push({x:xx,y:yy,w})
  if(Math.abs(xx-center)>4||Math.abs(yy-y)>4)line(c,xx,yy+6,center,y+14,col+'b0',1.5)
  c.fillStyle='#041420e6'
  c.beginPath();c.roundRect(xx-w/2,yy-15,w,30,5);c.fill()
  c.fillStyle=col
  c.fillText(tag,text?xx-w/2+12+c.measureText(tag).width/2:xx,yy+7)
  if(text){c.fillStyle='#fff5d9';c.fillText(text,xx+w/2-12-c.measureText(text).width/2,yy+7)}
  c.fillStyle=col;c.beginPath();c.moveTo(center-7,y+16);c.lineTo(center+7,y+16);c.lineTo(center,y+24);c.fill()
  c.restore()
 }
}
function air(c){
 for(let i=0;i<74;i++){
  const rate=.28+(i%7)*.08,leaf=arena===2&&i%3===0
  const y=((i*229+(arena===4||leaf?1:-1)*clock*rate+9000)%960+960)%960-35
  const x=(i*569+clock*rate*1.6)%1660-30+21*Math.sin(i+clock*.02)
  c.fillStyle=leaf?'#df3d0dcc':arena===4?'#e3ffffb0':'#ffefaeaa'
  c.beginPath();c.ellipse(x,y,leaf?7:1+i%3,leaf?3:1.8,clock*.04+i,0,tau);c.fill()
 }
}

function sparks(c){
 c.save();c.globalCompositeOperation='lighter'
 for(const f of fx){
  const life=f.n/f.max
  c.globalAlpha=life
  if(f.shock){
   const radius=(17+(1-life)*78)*f.power
   ring(c,f.x,f.y,radius,f.color,5*life)
   if(life>.36){
    c.save();c.translate(f.x,f.y);c.rotate(f.dir)
    orb(c,0,0,51*life*f.power,f.color)
    for(let j=0;j<4;j++){
     const w=(j===0?103:58)*life*f.power
     c.rotate(j?Math.PI/4:0);c.fillStyle='#fffadc'
     c.beginPath();c.moveTo(-w,0);c.lineTo(0,-6*life);c.lineTo(w,0);c.lineTo(0,6*life);c.fill()
    }
    c.restore()
   }
  }else if(f.dust)ring(c,f.x,f.y,20+(1-life)*70,f.color,2.6*life,5+9*(1-life))
  else line(c,f.x,f.y,f.x-f.vx*1.8,f.y-f.vy*1.8,f.color,f.size)
 }
 c.restore()
}
// Follow play, preserving a view of the landing area before a player leaves
// the main deck. Wide mode keeps the entire map in frame, including both wings.
function frameScene(s,live,pads,wide){
 const area=arenas[arena],full=wide||s.phase==='countdown'
 const pos=live.length?live.map(f=>f.position):[{x:0,y:60}]
 const left=Math.min(...pos.map(v=>v.x)),right=Math.max(...pos.map(v=>v.x))
 const high=Math.max(...pos.map(v=>v.y)),low=Math.min(...pos.map(v=>v.y))
 const deck=area.length*.5
 const side=clip((Math.max(right,-left)-deck+260)/230,0,1)
 const pivot=pads?501:592
 const bottom=pads?648:814,top=133
 const zAll=pads?.733:.774
 const maxZoom=pads?.972:1.054
 const near=maxZoom-(maxZoom-zAll)*side
 let xMin=left-135,xMax=right+135
 // Lead the camera on approaches to either drop. Never clip a live player.
 if(full){xMin=Math.min(xMin,-1000);xMax=Math.max(xMax,1000)}
 else{
   if(left<0)xMin=Math.min(xMin,-deck-48-230*side)
   if(right>0)xMax=Math.max(xMax,deck+48+230*side)
 }
 const upper=Math.max(high+155,full?390:360)
 const lower=Math.min(low-87,full?-216:-38-169*side)
 const target=clip(Math.min(1560/(xMax-xMin),(bottom-top)/(upper-lower)),.30,full?zAll:near)
 const fresh=view.first
 const z=view.z=clip(fresh?target:view.z+(target-view.z)*(target<view.z?.17:.048),.30,Math.max(target,Math.min(1530/(right-left+160),(bottom-top)/(high-low+220))))
 const here=full?0:(left+right)*.41
 const focus=clip(here,xMax-780/z,xMin+780/z)
 const y=clip(0,upper-(pivot-top)/z,lower+(bottom-pivot)/z)
 view.x=clip(fresh?focus:view.x+(focus-view.x)*.1,right+76-790/z,left-76+790/z)
 view.y=clip(fresh?y:view.y+(y-view.y)*.125,high+140-(pivot-top)/z,low-70+(bottom-pivot)/z)
 baseline=pivot
 view.first=false
}
// Mark the first surface under the local player's feet with a fine landing arc.
function landing(c,players,platforms){
 for(const f of players){
  if(f.slot>Number(isDuo)||f.grounded||f.respawnFrames||f.ledge)continue
  const x=f.position.x,y=f.position.y-f.size.height*.5
  let below=-Infinity
  for(const p of platforms){
   const deck=p.y+p.height/2
   if(Math.abs(x-p.x)<=p.width*.5&&deck<=y-10)below=Math.max(below,deck)
  }
  if(!Number.isFinite(below))continue
  c.save();c.globalAlpha=clip(.94-(y-below)/720,.32,.92)
  const teamTint=team[f.slot]
  glow(c,teamTint,6);ring(c,x,-below,31,teamTint,3,5)
  line(c,x-7,-below-14,x,-below-8,teamTint,3)
  line(c,x,-below-8,x+7,-below-14,teamTint,3)
  c.restore()
 }
}
export function render(c,s,wide=false,shot=null){
 clock=s.frame
 const pads=!isDuo&&compact.matches
 const live=s.fighters.filter(alive)
 if(shot){view=shot;baseline=469}
 else frameScene(s,live,pads,wide)
 const z=view.z
 c.drawImage(bg,-32-clip(view.x*.055,-31,31),-25+clip(view.y*.035,-8,20),1664,936)
 const wash=c.createLinearGradient(0,0,0,900)
 wash.addColorStop(0,'#0309169e');wash.addColorStop(.26,'#04102511');wash.addColorStop(.65,'#04152a35');wash.addColorStop(1,'#020e1b91')
 c.fillStyle=wash;c.fillRect(0,0,1600,900)
 air(c)
 if(shot){
  c.fillStyle='rgba(4,10,22,'+(.13+shot.force*.28)+')';c.fillRect(0,0,1600,900)
 }
 c.save()
 if(shot)c.translate(800+shot.dx,baseline+shot.dy)
 else c.translate(800+shake*(Math.random()-.5),baseline+shake*(Math.random()-.5))
 c.scale(z,z);c.translate(-view.x,view.y)
 for(const p of s.stage.platforms)drawBase(c,p)
 if(!shot)landing(c,live,s.stage.platforms)
 for(const f of live.slice().reverse())fighter(c,f)
 for(const p of s.projectiles)missile(c,images,projectiles.get(p.id),p,clock)
 sparks(c);c.restore()
 if(shot)return
 labels(c,live)
 if(flash>.01){c.fillStyle='rgba(255,240,180,'+flash+')';c.fillRect(0,0,1600,900)}
 for(const [i,n] of feed.entries()){
  c.save();c.globalAlpha=clip(n.life/15,0,1);c.textAlign='right';c.font='bold 22px sans-serif'
  const w=c.measureText(n.msg).width+42
  c.fillStyle='#061521d9';c.fillRect(1571-w,136+i*42,w,37)
  c.fillStyle=n.color;c.fillText(n.msg,1551,162+i*42);c.restore()
 }
 const announced=s.phase==='countdown'?['一','二','三'][Math.ceil(s.countdownFrames/45)-1]:notice?.msg
 if(announced){
  c.save();c.translate(800,notice?220:s.fighters.length===3?204:335);c.textAlign='center';c.font=(notice?85:115)+'px brush,serif';c.fillStyle='#fff4c8';c.strokeStyle='#362312'
  if(notice)c.globalAlpha=Math.min(1,notice.n/13)
  glow(c,'#1b0d04',22);c.lineWidth=5;c.strokeText(announced,0,0);c.fillText(announced,0,0);c.restore()
 }
}
