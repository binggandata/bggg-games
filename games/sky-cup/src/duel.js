import {Vector3} from 'three'
const {abs,min,max,sin,cos,sqrt}=Math
const V=(...a)=>new Vector3(...a)
export const BOLT_CD=3.25,WARD_CD=5.25
const arcanePhase=g=>g.phase==='attack'||g.phase==='defend'
function burst(g,kind,p){
 g.bursts.push({kind,p:p.clone(),age:0})
}
function stop(g,r,duration){
 r.stun=duration;r.v.set(0,0,0);r.commit=0;r.rest=.17
 if(g.telegraph?.caster===r){g.telegraph=null;g.enemyCd=2.1}
}
// Lead the target's current course. Once released the bolt is ballistic,
// so a change of direction or altitude can still evade it.
function launch(g,caster,target,enemy){
 const start=caster.p.clone().add(V(0,.92,0))
 const speed=enemy?26+g.level*2:43
 let v=V(sin(g.heading),0,-cos(g.heading))
 if(target){
  const rel=target.p.clone().sub(start);rel.y+=.62
  const a=speed**2-target.v.lengthSq(),b=rel.dot(target.v)
  const lead=a>0?(b+sqrt(b*b+a*rel.lengthSq()))/a:0
  v=rel.addScaledVector(target.v,min(lead,enemy?.18:.34)).normalize()
 }
 g.bolts.push({enemy,p:start,v:v.multiplyScalar(speed),life:enemy?1.38:.91})
 burst(g,'cast',start)
 g.audio(enemy?'enemyCast':'cast',enemy?g.pan(start):0)
}
export function spellTarget(g){
 const candidates=g.defending?[g.carrier,...g.foes.filter(r=>r!==g.carrier)]:g.foes
 let winner=null,best=-Infinity
 for(const r of candidates){
  const d=r.p.clone().sub(g.player.p),dist=d.length()
  const dot=g.front(d)/max(.01,dist)
  if(dist>34||r.stun>0||dot<.61)continue
  const rating=dot*13-dist+(g.defending&&r===g.carrier?40:0)
  if(rating>best){winner=r;best=rating}
 }
 return winner
}
export function cast(g,type){
 if(g.done||!arcanePhase(g))return
 if(type==='ward'){
  if(g.wardCd>0)return
  g.ward=1.6;g.wardCd=WARD_CD;g.dazed=0;g.audio('ward')
 }else if(type==='bolt'){
  if(g.boltCd>0)return
  g.boltCd=BOLT_CD;g.casting=.36
  const target=spellTarget(g)
  launch(g,g.player,target,false)
 }else return
 g.casts++
}
export function repel(g,foe){
 stop(g,foe,.96)
 const normal=foe.p.clone().sub(g.player.p).normalize()
 foe.p.addScaledVector(normal,1.45)
 burst(g,'block',foe.p)
 g.ward=0;g.parries++;g.immunity=.5
 g.say('护盾弹开了追兵！',.69);g.audio('parry',g.pan(foe.p))
}
export function updateDuel(g,dt){
 for(const k of ['boltCd','wardCd','ward','dazed','casting','enemyCd'])g[k]=max(0,g[k]-dt)
 for(const f of g.foes)f.stun=max(0,f.stun-dt)
 for(let i=g.bursts.length-1;i>=0;i--)if((g.bursts[i].age+=dt)>.6)g.bursts.splice(i,1)
 const live=arcanePhase(g)
 if(!live&&g.phase!=='pass'){
  g.telegraph=null;g.bolts.length=0;g.ward=0;return
 }
 if(g.telegraph){
  const a=g.telegraph
  if(a.caster.stun>0||g.defending&&a.caster===g.carrier){
   g.telegraph=null;g.enemyCd=.52
  }else if((a.remaining-=dt)<=0){
   launch(g,a.caster,g.player,true);g.telegraph=null
   g.enemyCd=4.15-g.level*.52
  }
 }else if(live&&g.enemyCd<=0){
  const caster=g.foes.find(r=>{
   const d=r.p.distanceTo(g.player.p)
   return (!g.defending||r!==g.carrier)&&d>6&&d<29&&r.stun<=0&&r.commit<=0
  })
  if(caster){
   g.telegraph={caster,remaining:.75-g.level*.055}
   g.audio('warning',g.pan(caster.p))
  }
 }
 for(let i=g.bolts.length-1;i>=0;i--){
  const bolt=g.bolts[i]
  bolt.p.addScaledVector(bolt.v,dt);bolt.life-=dt
  const hit=(r,R)=>bolt.p.distanceToSquared(r.p.clone().add(V(0,.64,0)))<R*R
  if(bolt.enemy){
   if(hit(g.player,g.ward>0?2.2:1.46)){
    if(g.ward>0){
     g.parries++;burst(g,'block',bolt.p);g.audio('parry')
     g.say('护盾挡下了魔咒！',.73)
    }else{
     g.dazed=1.12;g.hitsTaken++;g.player.v.multiplyScalar(.3)
     burst(g,'hurt',bolt.p);g.audio('hurt')
    }
    bolt.life=0
   }
  }else{
   const target=g.foes.find(r=>hit(r,1.96))
   if(target){
    stop(g,target,1.65)
    g.hits++;g.audio('stun',g.pan(target.p));burst(g,'hit',bolt.p)
    g.say(g.defending&&target===g.carrier?'击晕持球人，快抢球！':'震荡咒命中！',.72)
    bolt.life=0
   }
  }
  if(bolt.life<=0)g.bolts.splice(i,1)
 }
}
