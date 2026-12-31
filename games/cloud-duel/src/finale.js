import {startScene,render} from './scene'
import {clip,tau,orb,ring,line} from './effects'
import {finishImpact} from './sound'

const ease=n=>{const x=clip(n,0,1);return x*x*(3-2*x)}
const mix=(a,b,x)=>a+(b-a)*x
const lunge=480,freeze=145,tail=1205
const sum=lunge+freeze+tail
const spells=['neutral-special','side-special','up-special','down-special']
function title(e,h){
 if(e.type==='throw')return '擒拿 · 掷击'
 const i=spells.indexOf(e.move)
 if(i>=0)return h.arts[i].label
 if(e.source==='projectile')return '法宝击飞'
 if(e.move?.endsWith('air'))return '凌空一击'
 if(e.move?.endsWith('smash'))return '蓄力重击'
 return '近身击飞'
}

// Blend positions only. Key poses and particles advance once per original
// simulation tick. Neither physics, audio events nor scores are stepped again.
function tween(a,b,t){
 if(!t||!b)return a
 function blend(body,other){
   if(!other||body.state==='ko'||body.state==='respawn'||other.state==='respawn')return body
   const {x,y}=body.position
   return {...body,position:{x:mix(x,other.position.x,t),y:mix(y,other.position.y,t)}}
 }
 return {...a,frame:a.frame+t,
  fighters:a.fighters.map(f=>blend(f,b.fighters[f.slot])),
  projectiles:a.projectiles.map(p=>blend(p,b.projectiles.find(q=>q.id===p.id)))}
}

// The burst remains at the point of impact, even as the lens follows the launch.
function burst(c,shot,point,angle,age,tint){
 const x=800+shot.dx+(point.x-shot.x)*shot.z,y=469+shot.dy+(shot.y-point.y)*shot.z
 c.save()
 const shade=c.createRadialGradient(800,450,225,800,450,865)
 shade.addColorStop(0,'#02091400');shade.addColorStop(.79,'#00081262');shade.addColorStop(1,'#02040ee6')
 c.fillStyle=shade;c.fillRect(0,0,1600,900)
 if(age>=0&&age<960){
   const f=age/960,r=ease(age/480),power=(1-f)**2
   c.translate(x,y);c.rotate(angle);c.globalCompositeOperation='lighter'
   c.globalAlpha=power*.62
   orb(c,0,0,165+120*r,tint)
   ring(c,0,0,58+350*r,'#ffcb63',4*power+1,57+245*r)
   ring(c,0,0,61+360*r,'#ffeac5',2,58+247*r,1,4.5)
   for(let i=0;i<72;i++){
     c.rotate(2.39996)
     const k=(i*71%41)/41,w=2+(i%4)*1.5
     const start=27+(95+300*k)*(f**.65)
     const end=start+(36+245*k*k)*(1-f)
     c.globalAlpha=(i%3?.61:.94)*power
     c.fillStyle=i%4===0?tint:i%2?'#ff9830':'#ffe6a0'
     c.beginPath();c.moveTo(start,-w/2);c.lineTo(end,0);c.lineTo(start+w,w/2);c.fill()
     if(i%3===0){
       c.globalAlpha=.28*power
       line(c,end+180,6,end+850,7,'#ffdf9a',w*.72)
     }
   }
   c.rotate(-72*2.39996)
   c.globalAlpha=Math.max(0,1-age/310)*.85
   c.fillStyle='#fff2a2'
   for(const size of [425,168]){
    c.beginPath();c.moveTo(-size,0);c.lineTo(0,-13);c.lineTo(size,0);c.lineTo(0,13);c.fill()
    c.rotate(Math.PI*.5)
   }
 }
 c.restore()
 if(age>1100){c.fillStyle='rgba(2,7,16,'+ease((age-1100)/250)+')';c.fillRect(0,0,1600,900)}
}

export function makeFinale(ctx,tape,stage,roster,duo,tag){
 const {hit:e,hitIndex:idx,frames}=tape
 const h=roster[e.slot],root=document.getElementById('finale')
 const atHit=frames[idx],victim=atHit.fighters[e.target],source=atHit.fighters[e.slot]
 const point=e.position||victim.position
 const angle=Math.atan2(-(e.velocity?.y??victim.velocity.y),e.velocity?.x??victim.velocity.x)
 const sx=clip(source.position.x-point.x,-250,250),sy=clip(source.position.y-point.y,-85,85)
 const cameraX=point.x+sx*.32,cameraY=point.y+sy*.2+10
 const last=Math.max(0,Math.min(frames.length-2,idx+32))
 const lead=Math.min(16,idx)
 let tick=-1,elapsed=0,sounded=false
 root.querySelector('.replay-move span').textContent=tag(e.slot)+'　'+h.name
 root.querySelector('.replay-move b').textContent=title(e,h)
 root.dataset.phase='approach'
 root.hidden=false
 document.getElementById('match').classList.add('replaying')
 startScene(stage,roster,duo)

 return function draw(ms){
   elapsed+=Math.min(80,Math.max(0,ms))
   const age=elapsed-lunge
   const follow=clip((age-freeze)/tail,0,1)
   const ramp=ease(elapsed/lunge)
   const pre=elapsed/lunge
   // Ease down to 0.2x, hold on contact, then ease back into the launch.
   const frame=age<0?idx-lead*(1-pre)*(.39+.61*(1-pre)):idx+Math.max(0,last-idx)*(.52*follow+.48*follow*follow)
   const step=Math.floor(frame)
   while(tick<step)render.events(frames[++tick])
   const s=tween(frames[step],frames[step+1],frame-step)
   if(age>=0&&!sounded){
     sounded=true;finishImpact();root.dataset.phase='strike'
   }
   if(age>=freeze&&root.dataset.phase!=='launch')root.dataset.phase='launch'
   const v=s.fighters[e.target].position
   const track=ease(follow*2.75)*.91
   const force=age<0?0:1-ease(age/570)
   const kick=age<0?0:10*Math.exp(-age/120)
   const shot={
    z:1.24+1.13*ramp+.26*force-.62*ease(follow),
    x:mix(cameraX,v.x,track),y:mix(cameraY,v.y+16,track),
    dx:kick*Math.cos(age*.085),dy:kick*Math.sin(age*.054),force
   }
   render(ctx,s,false,shot)
   burst(ctx,shot,point,angle,age,h.tint)
   return elapsed>=sum
 }
}
