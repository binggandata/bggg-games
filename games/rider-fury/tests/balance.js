import {Race} from '../src/race.js'
for(const strategy of ['none','w','wj','wkj','wj6','pro','pro6']){
for(const id of [0,1,2,3]){
const r=new Race(id,0,strategy.endsWith('6')?5:0),p=r.p
let counts={},close=0,front=0
for(let i=0;i<120*180&&!r.done;i++){
 const pro=strategy.startsWith('pro')
 let steer=0
 if(pro){
 const car=r.cars.find(c=>c.s-p.s>=-4&&c.s-p.s<41&&Math.abs(c.x-p.x)<2.25)
 const dest=car?car.x+(car.x>0?-2.9:2.9):0
 steer=Math.min(1,Math.max(-1,(dest-p.x-p.vx*.094)*.65))
 }
 r.tick(1/120,{gas:strategy!='none',fire:strategy.includes('j')||pro,nitro:strategy.includes('k')||pro,steer})
 for(const e of r.events)counts[e.reason||e.type]=(counts[e.reason||e.type]||0)+1
 r.events=[]
 if(r.bots.some(b=>!b.done&&!b.out&&Math.abs(p.s-b.s)<9))close++
 if(r.bots.some(b=>!b.done&&!b.out&&b.s>p.s&&b.s-p.s<65))front++
}
console.log(strategy,id,'rank',r.rank,'time',r.time.toFixed(1),'close',Math.round(close/120),'front',Math.round(front/120),'kills',r.kos,'hp',p.hp,r.taken,counts.clash||0,counts.warning||0,counts['撞车']||0)
}}
