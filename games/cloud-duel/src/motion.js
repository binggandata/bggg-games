import {getFighterDefinition} from './sbf/roster'
import {rects} from './bounds'
import {frames} from './motionRects'

// 0–15 are additional full-body keys. 16–21 use the original six drawings.
const heights=[142,141,141,145,149,145,144,148,98,164,104,113,117,183,140,149,156,136,148,142,157,139]
const offsets=[0,0,-3,0,0,-3,6,26,-3,0,11,-3,-4,0,4,0,0,-4,0,8,0,-4]
const clamp=v=>Math.min(1,Math.max(0,v))
const ease=v=>v*v*(3-2*v)
const running=s=>s==='run'||s==='dash'||s==='walk'
const spells=['neutral-special','side-special','up-special','down-special']
// Anticipation, wind-up, contact, extension, follow-through, reset.
const attacks={
 'jab':[4,5,6,6,4,15],
 'forward-tilt':[5,3,7,7,3,4],
 'up-tilt':[4,12,9,9,3,4],
 'down-tilt':[4,12,8,8,12,4],
 'dash-attack':[17,5,19,14,6,4],
 'forward-smash':[12,5,14,14,19,4],
 'up-smash':[5,8,13,13,20,15],
 'down-smash':[20,13,8,8,12,15],
 'forward-air':[18,3,10,10,3,18],
 'up-air':[18,11,9,9,18,11],
 'down-air':[3,18,11,11,8,18],
 'back-air':[3,18,10,10,3,18],
 'neutral-air':[18,3,7,10,3,18],
 'neutral-special':[4,20,19,14,4,15],
 'side-special':[12,5,17,10,3,4],
 'up-special':[12,8,9,18,18,11],
 'down-special':[12,20,13,13,20,15]
}
const casts=[
 [4,20,19,6,4,15],[12,13,14,19,4,15],[15,4,6,19,20,15],
 [12,20,14,14,4,15],[15,5,6,19,4,15],[4,5,6,6,4,15],
 [12,13,8,8,12,4],[4,5,6,6,5,15],[15,20,19,14,4,15],
 [12,13,14,14,4,15],[4,5,6,14,4,15],[5,20,19,14,20,15],
 [12,20,14,6,4,15],[20,13,6,14,4,15],[15,20,14,4,20,15],[4,5,6,14,4,15]
]
export function motionTrack(){return {cycle:0,age:0,last:null,land:0,trace:[]}}
export function advance(track,f,s,hero){
 const last=track.last
 if(f.state==='ko'||f.respawnFrames){track.trace.length=0;track.land=0}
 const travel=last?Math.abs(f.position.x-last.position.x):0
 if(running(f.state))track.cycle=(track.cycle+Math.min(12,travel)/143)%1
 else track.cycle=0
 track.age=f.state===last?.state?track.age+1:0
 track.land=Math.max(0,track.land-1)
 if(last&&!last.grounded&&f.grounded&&last.velocity.y<-108)track.land=last.velocity.y<-500?8:5
 if(!f.grounded)track.land=0
 track.last=f
 track.pose=sample(f,hero,s.frame,track)
 if(f.state!=='ko'&&!f.respawnFrames){
   track.trace.push({x:f.position.x,y:-f.position.y,pose:track.pose,face:f.facing})
   if(track.trace.length>11)track.trace.shift()
 }
}
function sample(f,h,time,m){
 let key=16,dx=0,lift=0,tilt=0,flip=1,move=null
 const kind=f.currentMove,air=!f.grounded,seat=h.pic===10
 const breath=Math.sin(time*.057+f.slot*1.37)
 if(kind){
   const def=getFighterDefinition(f.fighter).attacks[kind],age=f.moveFrame
   const first=def.startup,end=first+def.active,art=spells.indexOf(kind)
   // Use the actual move frame, including hitstop and held charge.
   const wind=clamp(age/first),active=clamp((age-first)/def.active),settle=clamp((age-end)/Math.max(1,def.recovery))
   const ramp=age<first,done=age>=end
   const idx=ramp?(wind<.44&&!f.charge?0:1):done?(settle<.18?3:settle<.57?4:5):active<.49?2:3
   let seq=attacks[kind]
   if(art===0)seq=h.id==='dan'?[12,20,14,14,4,15]:casts[h.pic]
   if(art===1&&[0,3,5,7,9,10].includes(h.pic))seq=[12,5,17,h.pic===7?6:14,19,4]
   if(art===1&&h.pic===15)seq=[12,5,6,14,6,4]
   if(art===3&&h.pic===13)seq=[20,13,8,14,4,15]
   if(art===3&&[6,7].includes(h.pic))seq=[5,13,8,8,12,4]
   if(art===3&&(h.pic===4||h.pic===3))seq=[12,20,14,20,4,15]
   key=seq[idx]
   const strength=kind.endsWith('smash')?1.35:kind==='jab'?.65:1
   const push=ease(clamp((age-first+3)/4)),ret=1-ease(clamp((settle-.05)/.81))
   const shift=(-6*ease(wind)+16*push)*ret
   dx=shift*strength
   tilt=shift*.004*strength
   if(kind==='back-air'&&idx>=2&&idx<5)flip=-1
   if(kind==='down-air'&&!ramp)tilt=.42*ret
   if(kind==='up-air'||kind.startsWith('up-')){dx*=.24;tilt=-.075*push*ret}
   if(air&&art!==2&&[8,11,10,12].includes(key))lift=13
   if(art===2&&done&&f.grounded)key=settle<.65?8:4
   if(art===3){dx*=.24;tilt*=.3}
   if(f.charge&&ramp){dx+=Math.sin(time*.91)*f.charge*1.6;tilt-=f.charge*.045}
   move={kind,def,art,wind,ramp,active,done,settle,idx,age,ret}
 }else if(f.throwAnimation){
   key={up:13,forward:14,back:19,down:8}[f.throwAnimation];if(f.throwAnimation==='back')flip=-1
 }else if(f.state==='grabbed'||f.state==='hitstun'){
   key=f.statusEffect?12:21
   const v=f.velocity
   tilt=air?(.12+Math.min(.62,Math.abs(v.x)*.00052))*Math.sign(v.x||-f.facing)*f.facing:-.08
   if(f.statusEffect)tilt=-.16+.09*Math.sin(time*.15)
   lift=air?4:0
 }else if(f.state==='grab'||f.grabTarget!=null){
   key=f.grabTarget!=null?4:m.age<3?5:m.age<12?14:4;dx=4
 }else if(f.state==='shield'){key=m.age<3?4:20;dx=-4}
 else if(f.state==='dodge'){
   key=air?11:f.dodgeKind==='spot'?8:m.age<4?12:m.age<12?17:8
   tilt=air?.15:.04
 }else if(f.state==='ledge'){key=13;lift=-17}
 else if(f.state==='crouch'||f.state==='jump-squat'){key=8}
 else if(air&&!f.respawnFrames&&f.state!=='entrance'){
   key=f.velocity.y>220?(m.age<6?3:18):f.velocity.y>-135?18:11
   lift=key===11?14:2;tilt=Math.min(.15,Math.max(-.15,f.velocity.x*f.facing*.00031))
 }else if(m.land){key=m.land>3?8:12}
 else if(running(f.state)){
   const v=m.cycle
   key=Math.floor(v*4)
   lift=seat?0:Math.max(0,Math.cos((v-.07)*Math.PI*4))*6
   tilt=.014*Math.sin(v*Math.PI*4)
 }else if(f.state==='turn')key=5
 else if(f.state==='victory'||f.state==='taunt')key=13
 else{
   key=seat?15:16
   lift=(1+breath)*(seat?2:1)
   tilt=breath*.009
 }
 if(seat){
   if(key>15)key=({16:15,17:3,18:7,19:6,20:4,21:5})[key]
   lift=4+breath*2;tilt*=.37;dx*=.4
 }
 return {key,dx,lift,tilt,flip,move}
}
export function drawPose(c,images,h,pose,b){
 const {key,dx,lift,tilt,flip}=pose,pic=h.pic,legacy=key>=16
 const extra=pic>=12&&legacy
 const shared=[0,-1,1,-1,2,3][key-16]
 const [atlas,box]=extra?(shared>=0?['stances',frames[18][(pic-12)*4+shared]]:
   ['acts'+pic,frames[pic][key===17?2:14]]):legacy?['fig'+pic,rects[pic][key-16]]:['acts'+pic,frames[pic][key]]
 const [x,y,w,r]=box
 const height=pic===10?[128,127,117,114,128,126,128,127,110,137,126,110,120,140,122,132][key]:
   heights[key]*([1,2,3,8,14].includes(pic)?.975:[5,7,9,11,12,13,15].includes(pic)?1.05:1)
 const width=w*height/r
 c.save();c.scale(flip,1);c.translate(dx+(pic===10?0:offsets[key]),b+2-lift)
 c.rotate(tilt)
 c.drawImage(images[atlas],x,y,w,r,-width/2,-height,width,height)
 c.restore()
}

