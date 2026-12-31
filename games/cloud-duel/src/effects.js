import {frames} from './motionRects'
import {drawPose} from './motion'
export const tau=Math.PI*2
export const clip=(v,l,h)=>Math.max(l,Math.min(v,h))
export function ring(c,x,y,r,color,w=2,ry=r,start=0,end=tau){
 if(r<=0||ry<=0)return
 c.beginPath();c.ellipse(x,y,r,ry,0,start,end);c.lineWidth=w;c.strokeStyle=color;c.stroke()
}
export function orb(c,x,y,r,color){
 const grad=c.createRadialGradient(x,y,0,x,y,r)
 grad.addColorStop(0,'#ffffffef');grad.addColorStop(.18,color);grad.addColorStop(1,color+'00')
 c.fillStyle=grad;c.fillRect(x-r,y-r,r*2,r*2)
}
export function glow(c,tint,blur=13){c.shadowColor=tint;c.shadowBlur=blur}
export function line(c,x,y,u,v,color,w=2){
 c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=color;c.lineWidth=w;c.stroke()
}
export function relic(c,img,id,x,y,size,angle=0){
 const [l,t,w,h]=frames[16+(id>>4)][id%16]
 const k=size/Math.max(w,h)
 c.save();c.translate(x,y);c.rotate(angle)
 c.drawImage(img,l,t,w,h,-w*k/2,-h*k/2,w*k,h*k)
 c.restore()
}
export function seal(c,r,tint,angle){
 c.save();c.rotate(angle)
 ring(c,0,0,r,tint,2);ring(c,0,0,r*.82,'#fff5da',1)
 for(let j=0;j<12;j++){
  c.rotate(tau/12)
  line(c,0,-r*.9,r*.44,-r*.78,tint,2.5)
  line(c,0,-r*.99,0,-r*1.06,'#fff4cb',3)
  if(j%2===0)line(c,0,-r*.8,r*.69,r*.4,tint+'bd',1.6)
 }
 c.restore()
}
// A curved stroke tapers along its whole length and follows the contact point.
const charm=(c,images,id,x,y,size,angle=0)=>relic(c,images.relics2,id+16,x,y,size,angle)
function stroke(c,r,angle,length,width,color){
 c.save();c.rotate(angle)
 c.beginPath();c.arc(0,0,r,-length,0)
 for(let i=0;i<=28;i++){
   const t=i/28,a=-t*length,d=r-width*Math.sin((.04+.96*t)*Math.PI)*(1.25-t)
   c.lineTo(Math.cos(a)*d,Math.sin(a)*d)
 }
 c.closePath();c.fillStyle=color;c.fill();c.restore()
}
function bolt(c,x1,y1,x2,y2,seed,tint){
 c.beginPath();c.moveTo(x1,y1)
 for(let j=1;j<=11;j++){
   const q=j/11,d=Math.sin(j*113.42+seed*3.5)*Math.sin(q*Math.PI)
   c.lineTo(x1+(x2-x1)*q+8*d,y1+(y2-y1)*q+17*d)
 }
 c.strokeStyle=tint;c.lineWidth=5;c.stroke()
 c.strokeStyle='#fffbe9';c.lineWidth=1.8;c.stroke()
}
export function missile(c,images,track,p,time){
 const {h,points}=track,t=h.tint,pic=h.pic,img=images.relics
 c.save()
 for(let j=1;j<points.length;j++){
   const a=points[j-1],b=points[j],f=j/points.length
   c.globalAlpha=f*.51
   line(c,a.x,a.y,b.x,b.y,t,2+p.radius*f)
   c.globalAlpha=f*.86;line(c,a.x,a.y,b.x,b.y,'#fffae1',3.5*f)
   if(pic===8)for(let d of [-1,1]){
     const dy=i=>d*14*Math.sin((time-i)*.43)
     line(c,a.x,a.y+dy(j-1),b.x,b.y+dy(j),t,2)
   }
 }
 c.globalAlpha=1;c.translate(p.position.x,-p.position.y)
 const flip=p.velocity.x<0?-1:1
 c.scale(flip,1);c.rotate(Math.atan2(-p.velocity.y,Math.abs(p.velocity.x)))
 orb(c,0,0,p.radius*1.9,t)
 if(pic>=12){
   const n=pic-12
   if(n===0){
     for(let i=1;i<5;i++)charm(c,images,4,-i*20,Math.sin(time*.23-i)*11,74-i*9,.21*Math.sin(time*.18-i))
   }else if(n===1){
     for(let i of [-1,1])line(c,-99,13*i,-8,0,'#fff0a3',2.4)
   }else if(n===2){
     for(let i of [1,-1])charm(c,images,14,-34,16*i,36,-i*.51)
   }
   charm(c,images,n,0,0,[101,132,65,75][n],n===2?time*.17:n===3?time*.085:.075*Math.sin(time*.24))
 }else if(h.id==='han'){
   for(let j of [-1,1]){
     const drift=18+Math.sin(time*.18)*7
     relic(c,img,0,-34,j*drift,83,-j*.16)
   }
   relic(c,img,0,0,0,119)
 }else if(h.id==='dan'){
   for(let i=0;i<7;i++){
     const phase=time*.22+2.4*i
     relic(c,img,12,-i*6+Math.cos(phase)*15,Math.sin(phase)*17,i===0?37:24,1.5+.3*Math.cos(phase))
   }
 }else if(pic===4){
   for(let j=0;j<3;j++){
     const a=time*.14+j*tau/3
     orb(c,Math.cos(a)*22,Math.sin(a)*22,13,'#b9e9ff')
   }
   relic(c,img,4,0,0,65,time*.077)
 }else{
   const ang=[1,5,6].includes(pic)?time*(pic===1?.16:.1):Math.sin(time*.16)*.09
   relic(c,img,pic,0,0,[0,79,64,88,65,72,70,82,66,92,98,82][pic],ang)
 }
 c.restore()
}
// The four alliance spells build around the live collision envelope of the move.
function allianceWard(c,images,pic,m,r,time){
 const put=(id,x,y,size,ang=0)=>charm(c,images,id,x,y,size,ang)
 if(pic===12){
   for(let j=0;j<6;j++){
     const a=time*.05+tau*j/6
     put(4,Math.cos(a)*r*.74,Math.sin(a)*r*.57,r*.97,a+1.57)
   }
   put(8,-36,-29,r*1.54)
 }else if(pic===13){
   const reach=m.ramp?1.9-.34*m.wind:1.39-.89*Math.sin(m.active*Math.PI)
   put(9,0,-6,1.49*r,-time*.04)
   for(let j=0;j<3;j++){
     const a=j*tau/3-1.57+.23*(1-m.wind)
     put(1,r*reach*Math.cos(a),r*reach*Math.sin(a),r*1.3,a+Math.PI)
   }
   if(!m.ramp&&!m.done)orb(c,0,0,58*Math.sin(m.active*Math.PI)+4,'#ffca36')
 }else if(pic===14){
   put(10,0,27,2.01*r)
   for(let i=0;i<9;i++){
     const a=i*tau/9+time*.035
     put(2,Math.cos(a)*r,Math.sin(a)*r,18+10*(i%2),time*.073+i)
   }
 }else{
   put(7,0,-5,r*2.18)
   for(let i=0;i<10;i++){
     const a=i*tau/10+time*.06
     put(15,Math.cos(a)*r,Math.sin(a)*r,20)
   }
 }
}
export function aura(c,images,h,f,pose,time){
 const pic=h.pic,t=h.tint,img=images.relics,m=pose.move
 c.save()
 if(m?.art===3){
   const {wind,active,ret,ramp,def}=m
   const hue=h.id==='han'?'#bd9cff':t
   const z=ramp?.22+wind*.44:1+.15*Math.sin(active*Math.PI)
   const r=def.radius*z
   c.globalAlpha*=ret
   orb(c,0,0,r*1.4,hue);seal(c,r,hue,time*.042)
   c.save();c.translate(0,53);c.scale(1,.2);seal(c,r*1.34,hue,-time*.048);c.restore()
   if(pic>=12)allianceWard(c,images,pic,m,r,time)
   else if(!ramp){
     if(h.id==='han'||pic===6){
       for(let j=-2;j<=2;j++){
         const size=(96-23*Math.abs(j))*(.3+Math.min(1,active*3))
         relic(c,img,pic===6?6:15,j*r*.41,60-size*.44,size,j*.17)
       }
     }else if(pic===4){
       c.globalAlpha*=.65
       for(const side of [-1,1]){
         c.save();c.translate(side*74,0);c.scale(side,1);drawPose(c,images,h,{...pose,key:19},62);c.restore()
       }
     }else if(pic===3||h.id==='dan'){
       relic(c,img,13,0,31,r*2.07)
       ring(c,0,0,r,'#fff9dda6',5)
     }else if(pic===7||pic===9||pic===10){
       relic(c,img,pic,0,-65,r*1.47)
     }else{
       for(let j=0;j<6;j++){
         const a=j*tau/6+time*.07,x=r*Math.cos(a),y=r*Math.sin(a)
         if(pic===8)line(c,x,y,r*Math.cos(a+2.09),r*Math.sin(a+2.09),t,2.4)
         relic(c,img,pic,x,y,r*.49,pic===11?0:a)
       }
     }
   }
 }else if(m?.art===2){
   const z=m.ramp?m.wind*.6:m.ret
   c.globalAlpha*=z
   if(pic>=12){
     const n=pic-12
     charm(c,images,[8,5,6,7][n],-20,n===3?55:12,[181,166,178,108][n])
   }else if(h.id==='han'){
     relic(c,img,14,-64,-55,154,-.15)
     c.save();c.translate(-32,-30);c.scale(.65,.72);relic(c,img,14,-64,-55,154,.28);c.restore()
     bolt(c,-108,-76,-30,132,Math.floor(time/3),t)
   }else if(h.id==='dan')relic(c,img,0,0,54,177,-.1)
   else if(pic===3||pic===1)for(let d of [-1,1]){c.save();c.scale(d,1);relic(c,img,pic===3?14:1,-56,-40,115,-.3);c.restore()}
   else relic(c,img,pic,-16,41,85,time*.08)
   for(let i=0;i<3;i++)ring(c,0,46+i*27,65-i*15,t,3-i*.8,13-i*3)
   if(!m.ramp)for(let j=-2;j<=2;j++){
     const x=j*17;line(c,x,41,x*1.35,157+24*Math.cos(time*.4+j),t+'a0',3)
   }
 }else if(!m&&['idle','entrance','respawn','shield','victory'].includes(f.state)){
   const q=time*.05+f.slot
   if(pic>=12){
     const n=pic-12
     charm(c,images,[12,5,2,3][n],-58,-43+Math.sin(q)*7,[53,84,52,52][n],n===2?q:0)
   }else if(h.id==='han')for(let j=0;j<3;j++)relic(c,img,0,-39-j*13,-58+j*22+Math.cos(q+j)*5,87,-.94+j*.12)
   else if(h.id==='dan')for(let j=0;j<3;j++)relic(c,img,12,-42+Math.cos(q+j*2)*20,-48+Math.sin(q+j*2)*22,24,.6)
   else if(pic===1)relic(c,img,1,-31,-32,103,q)
   else if(pic!==10)relic(c,img,pic,-52,-41+Math.sin(q)*8,[0,0,62,67,72,60,45,58,49,71,0,60][pic],pic===5?q:0)
 }
 if(m?.ramp&&m.def.chargeable){
   const r=32+f.charge*47
   orb(c,-9,-4,r,t);seal(c,r,t,time*-.06)
   for(let i=0;i<11;i++){
     const a=i*2.4+time*.035,d=14+(i*51+time*5)%82
     line(c,Math.cos(a)*d,Math.sin(a)*d,Math.cos(a)*d*.76,Math.sin(a)*d*.76,'#fff7ba',2)
   }
 }
 c.restore()
}
export function swing(c,images,h,f,pose,time){
 const m=pose.move
 if(!m||m.art===2||m.art===3)return
 const {ramp,wind,active,done,settle,def,kind,art}=m
 const t=h.tint,pic=h.pic,img=images.relics
 c.save()
 if(art===0){
   const z=ramp?wind:1-clip(settle*2,0,1)
   c.globalAlpha*=z
   c.translate(27+z*28,-13)
   orb(c,0,0,16+z*36,t)
   c.scale(.48,1);seal(c,20+z*32,t,-time*.12);c.restore()
   return
 }
 if(art===1&&!ramp){
   c.globalAlpha*=1-clip(settle*2,0,1)
   if(pic>=12){
     const n=pic-12
     charm(c,images,[4,1,14,11][n],64,-3,93+37*Math.sin(active*Math.PI),n===2?-.2:0)
   }else if(h.id==='han'){
     for(let i=0;i<3;i++)bolt(c,-135,Math.sin(i*17+time*.33)*60,97,0,Math.floor(time/2)+i,'#ffe47c')
   }else relic(c,img,pic,60,-4,74+39*Math.sin(active*Math.PI),pic===1?time*.22:0)
 }
 if(!ramp||wind>.7){
   const start=kind.startsWith('up')?-1.56:kind.startsWith('down')?(kind==='down-tilt'?.63:1.49):-.13
   const power=def.chargeable||art===1
   const k=ramp?wind*.22:done?.84+.16*settle:.24+.6*active
   const reach=Math.hypot(def.offset.x,def.offset.y)+def.radius
   const r=reach*(1+Math.sin(k*Math.PI)*.15)+f.charge*10
   const a=start-1.02+k*2.84
   c.globalAlpha*=ramp?.32:1-clip(settle*2.9,0,1)
   for(const dir of kind==='down-smash'||kind==='neutral-air'?[1,-1]:[1]){
     c.save();c.scale(dir,dir);c.rotate(kind==='down-smash'?-1.1:0)
     stroke(c,r+7,a,2.62,power?42:25,t+'77')
     stroke(c,r,a,2.3,power?22:16,t)
     stroke(c,r-2,a-.05,1.8,9,'#fffdee')
     stroke(c,r+13,a-.28,1.55,3,'#fff5cf')
     if(power||pic===0){
       const end=a-.38,x=Math.cos(end),y=Math.sin(end)
       if(pic===0&&art!==1)relic(c,img,0,x*r*.68,y*r*.68,98,end+.21)
       orb(c,x*r,y*r,19,t)
     }
     c.restore()
   }
 }
 c.restore()
}

