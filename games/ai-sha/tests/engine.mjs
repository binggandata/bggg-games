import assert from 'node:assert/strict'
import {Battle,SKILL,inPlay} from '../src/engine.js'
import {autoMove,chooseMove} from '../src/bot.js'
import {cards,deckSize,titleOf,world,modes,goal,campName,skillTarget,hardware} from '../src/catalog.js'
import {stories,terms} from '../src/lore.js'
let seed=20261230
Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
function conserve(g){
 const quantities=cards.map(()=>0)
 for(const t of [...g.deck._stack,...g.bin,...g.players.flatMap(p=>[...inPlay(p),...p.hand])])quantities[t]++
 assert.deepEqual(quantities,cards.map(c=>c.n))
}
const count=world.heroes.length
assert.equal(count,28)
assert.equal(stories.length,count)
assert.equal(terms.length,cards.length)
assert.equal(Object.keys(skillTarget).length,count)
assert.equal(new Set(world.heroes.map(h=>h.effect)).size,count)
assert.equal(world.cards.length,cards.length)
assert.equal(new Set(world.cards).size,cards.length)
assert.ok(cards.every(c=>['文','图','音'].includes(c.mode)&&c.n>0))
assert.equal(cards.reduce((n,c)=>n+c.n,0),deckSize)
for(const f of [...stories,...terms]){
 assert.ok(f.question&&f.lesson&&f.story&&f.url)
 assert.equal(new Set(f.answers).size,3)
}
const reactions=new Set()
for(const mode of Object.keys(modes)){
 const openings=new Set(),bots=new Set(),skills=new Set(),usedCards=new Set()
 const openingGear=[]
 const stats={rounds:0,acts:0,ends:{},winners:modes[mode].teams.map(()=>0),draws:0,starts:[]}
 for(let i=0;i<1600;i++){
  const initial=i<800?null:i%2?'random':hardware[Math.floor(i/2)%hardware.length]
  const g=new Battle(i%count,mode,null,initial)
  if(!i)stats.starts=g.players.map(()=>0)
  stats.starts[g.firstSeat]++
  assert.equal(g.turn,g.firstSeat)
  assert.equal(g.order(g.active),0)
  assert.equal(g.turnDraw,0)
  assert.ok(g.log[0].text.includes(g.active.name+' 先出牌'))
  if(Number.isInteger(initial))assert.equal(g.me.loadout,initial)
  if(mode==='identity'){
   assert.deepEqual(g.players.map(titleOf).sort(),['主帅','护军','破军','破军','策士'].sort())
   assert.ok(g.knows(g.me,g.lord))
   assert.equal(g.active,g.lord)
   assert.ok(g.players.every(p=>p.armor===0))
   assert.equal(g.maxRounds,6)
  }else{
   assert.deepEqual(g.players.map(p=>p.camp),mode==='duo'?[0,1,0,1]:[0,1])
   assert.equal(g.maxRounds,mode==='duo'?6:5)
   assert.equal(g.lord,undefined)
   if(mode==='duel'){
    const second=g.players[1-g.firstSeat]
    assert.ok(second.hand.some(t=>t===1||t===16))
    assert.ok(g.log[0].text.includes(second.name+' 后手'))
   }else assert.ok(g.log[0].text.includes(g.teamName(1-g.active.camp)+'后手'))
   for(const p of g.players){
    assert.ok(g.knows(g.me,p))
    assert.equal(p.armor,Number(p.camp!==g.active.camp))
    assert.equal(p.max,world.heroes[p.id].hp+Number(mode==='duel'))
    assert.equal(titleOf(p),g.teamName(p.camp))
   }
  }
  assert.equal(g.mode,mode)
  assert.equal(new Set(g.players.map(p=>p.id)).size,g.players.length)
  for(const p of g.players){
   if(p.i)bots.add(p.id)
   if(initial)assert.ok(hardware.includes(p.loadout))
   else assert.equal(p.loadout,null)
   if(initial)openingGear[p.i]=(openingGear[p.i]||0)+p.hand.filter(id=>cards[id].slot).length
   assert.deepEqual(g.equipment(p),initial?[p.loadout]:[])
   assert.equal(p.hp,p.max)
   assert.equal(p.hand.length,5)
   assert.ok(p.hand.some(t=>[0,5,9].includes(t)))
   assert.ok(goal(p)&&campName(p)&&skillTarget[p.effect])
  }
  openings.add(g.me.hand.join(','))
  let j=0
  while(!g.over){
   assert.ok(++j<550)
   if(g.pending){
    reactions.add(g.pending.kind)
    if(g.pending.kind==='guard')assert.ok(g.pending.loss>0&&g.pending.answers.every(id=>g.me.hand.includes(id)))
   }
   assert.ok(autoMove(g))
   assert.ok(g.ap>=0)
   if(i%800<40)conserve(g)
   if(g.round===1)assert.equal(g.living.length,g.players.length)
  }
  conserve(g)
  const sum=key=>g.players.reduce((n,p)=>n+p.stats[key],0)
  assert.equal(sum('damage'),sum('hurt'))
  assert.equal(sum('hurt')-sum('heals'),g.players.reduce((n,p)=>n+p.max-p.hp,0))
  assert.ok(sum('plays')+sum('skills')>=g.moves)
  assert.ok(g.players.every(p=>p.stats.damage>=p.score&&!(p.bow&&p.sparse)&&(p.hp||!inPlay(p).length)))
  assert.equal(g.incoming.length,0)
  for(const p of g.players)assert.ok(p.hp>=0&&p.hp<=p.max&&p.armor<=2&&p.armor>=0&&p.lost<=2)
  assert.ok(g.round<=g.maxRounds)
  for(const fact of g.seen)assert.ok(Number.isInteger(fact)&&fact>=0&&fact<count+cards.length)
  for(const entry of g.log){
   if(entry.fact===undefined)continue
   if(entry.fact<count){
    assert.ok(entry.text.includes(world.heroes[entry.fact].skill)||entry.text.includes('你听清了'))
    skills.add(entry.fact)
   }else{
    assert.ok(entry.text.includes(world.cards[entry.fact-count]))
    if(g.seen.has(entry.fact))usedCards.add(entry.fact-count)
   }
  }
  const w=g.over.camp
  if(!g.openTeams){
   if(w===0)assert.ok(g.lord.hp>0)
   if(w===1)assert.ok(!g.lord.hp)
   if(w===2)assert.ok(g.players.some(p=>p.camp===2&&p.marked.length===2&&p.score>=5))
  }else{
   const margin=g.players.reduce((s,p)=>s+p.hp*(p.camp?-1:1),0)||g.points[0]-g.points[1]
   assert.equal(w,margin===0?-1:margin>0?0:1)
   if(g.round<g.maxRounds)assert.ok(g.living.every(p=>p.camp===w))
  }
  assert.ok(!g.pending)
  assert.equal(g.play(SKILL,0),false)
  assert.equal(g.end(),false)
  stats.rounds+=g.round
  stats.acts+=g.moves
  const end=g.over.reason.split(' · ')[0]
  stats.ends[end]=(stats.ends[end]||0)+1
  if(w===-1)stats.draws++
  else stats.winners[w]++
 }
 assert.ok(openings.size>1200)
 assert.equal(bots.size,count)
 assert.equal(skills.size,count)
 assert.equal(usedCards.size,cards.length)
 for(const starts of stats.starts)assert.ok(Math.abs(starts*stats.starts.length/1600-1)<.25,'unbalanced first seat: '+stats.starts)
 assert.ok(Math.min(...openingGear)>.65*Math.max(...openingGear),'starting devices skewed the deal by seat: '+openingGear)
 console.log(mode,'1600 matches OK',stats)
}
assert.deepEqual([...reactions].sort(),['deny','duel','guard','save'])
// Every physical seat can open. Returning to seat zero changes neither the
// draw phase nor round-scoped limits unless zero was the chosen opener.
for(const [mode,n] of [['identity',5],['duo',4],['duel',2]]){
 for(const bad of [-1,n,1.5,NaN,'0',false]){
  assert.throws(()=>new Battle(0,mode,null,null,null,bad),RangeError)
 }
 for(let first=0;first<n;first++){
  const g=new Battle(2,mode,null,null,null,first)
  assert.equal(g.firstSeat,first)
  if(g.openTeams)for(const p of g.players)assert.equal(p.armor,Number(p.camp!==g.active.camp))
  if(mode==='duel')assert.ok(g.players[1-first].hand.some(t=>t===1||t===16))
  g.me.lost=2
  g.me.linkUsed=true
  for(let k=0;k<n;k++){
   assert.equal(g.turn,(first+k)%n)
   assert.equal(g.order(g.active),k)
   assert.equal(g.turnDraw,0)
   assert.equal(g.active.hand.length,5)
   assert.equal(g.round,1)
   assert.equal(g.me.lost,2)
   assert.ok(g.me.linkUsed)
   assert.ok(g.end())
  }
  assert.equal(g.round,2)
  assert.equal(g.turn,first)
  assert.equal(g.turnDraw,2)
  assert.equal(g.active.hand.length,7)
  assert.equal(g.me.lost,0)
  assert.equal(g.me.linkUsed,false)
  conserve(g)
 }
}
// Defeat the opener on the last action of a round. Keep that seat as the
// boundary on later rounds, including the final settlement.
{
 const g=new Battle(2,'duo',6,null,null,2)
 for(const p of g.players)g.bin.push(...p.hand.splice(0))
 g.active.hp=1
 g.supply(g.players[1],0)
 for(const turn of [2,3,0]){
  assert.equal(g.turn,turn)
  assert.ok(g.end())
 }
 assert.ok(g.play(0,2))
 assert.equal(g.players[2].hp,0)
 assert.equal(g.over,null)
 for(let round=2;round<=g.maxRounds;round++){
  for(const turn of [3,0,1]){
   const drops=g.active.hand.slice(g.limit).map((_,i)=>i)
   assert.ok(g.end(drops))
   assert.equal(g.firstSeat,2)
   assert.equal(g.turn,turn)
   assert.equal(g.round,round)
   assert.equal(g.turnDraw,2)
   assert.equal(g.over,null)
  }
 }
 assert.ok(g.end(g.active.hand.slice(g.limit).map((_,i)=>i)))
 assert.equal(g.over.camp,1)
 assert.equal(g.log.filter(e=>e.text.includes('轮开始')).length,g.maxRounds-1)
 conserve(g)
}
// Rotating a scripted opening leaves the dealt identities and hands intact.
{
 const saved=seed
 const regular=new Battle(2)
 seed=saved
 const override=new Battle(2,'identity',null,null,null,(regular.firstSeat+1)%5)
 assert.notEqual(override.active,override.lord)
 assert.deepEqual(override.players,regular.players)
 assert.ok(override.log[0].text.includes(override.active.name+' 先出牌'))
}
// A spent target may be scanned but cannot be locked after the final round.
{
 const g=new Battle(18,'duo',1,null,null,3)
 g.round=g.maxRounds
 g.turn=0
 g.me.hand=[19,20]
 for(const p of g.players.slice(1))p.hand=[]
 assert.deepEqual(g.targets(0).map(p=>p.i),[1])
 assert.deepEqual(g.targets(1).map(p=>p.i),[2])
 assert.equal(g.sealUntil(g.players[3]),0)
 assert.equal(g.sealUntil(g.players[1]),g.maxRounds+1)
 assert.deepEqual(chooseMove(g),[SKILL,1])
 assert.ok(g.play(SKILL,1))
 assert.equal(g.players[1].ready,g.maxRounds+1)
}
// Before getting a first turn, the local player must still be able to react.
{
 const g=new Battle(2,'duel',3,null,null,1)
 g.active.hand=[5]
 g.me.hand=[1]
 assert.ok(g.play(0,0))
 assert.equal(g.pending.kind,'guard')
 assert.equal(g.pending.target,0)
 assert.ok(g.react(true))
 assert.equal(g.me.hp,g.me.max)
 assert.equal(g.me.armor,0)
 assert.ok(g.end())
 assert.equal(g.turn,0)
 assert.equal(g.round,1)
 assert.equal(g.turnDraw,0)
}
console.log('All opening seats, first-round timing, defeated opener and final-round locks OK')
// Set up isolated situations independent of the dealt deck.
const fixed=(hero,mode,companion,loadout)=>new Battle(hero,mode,companion,loadout,null,0)
function fixture(id=2){
 const g=fixed(id)
 for(const p of g.players){
  p.hand=[];p.armor=0;p.lord=p.i===4;p.camp=[0,1,1,2,0][p.i]
 }
 return g
}
{
 const g=fixture(),q=g.players[1]
 g.me.hand=[0,10,0]
 assert.ok(!g.targets(0).includes(g.players[2]))
 assert.ok(g.play(1,0))
 assert.ok(g.targets(0).includes(g.players[2]))
 q.hp=1
 assert.ok(g.play(0,1))
 assert.equal(q.hp,0)
 assert.equal(g.distance(g.me,g.players[2]),1)
}
{
 const g=fixture(),p=g.me,q=g.players[1]
 p.hand=[7,9,0,5];q.hand=[12,0,5]
 assert.ok(g.play(0,1))
 assert.ok(!g.knows(p,q))
 assert.equal(g.ap,2)
 assert.ok(g.play(0,1))
 assert.equal(g.pending.kind,'duel')
 assert.equal(g.end(),false)
 assert.ok(g.react(true,1))
 assert.equal(g.pending.kind,'duel')
 assert.ok(g.react(true))
 assert.equal(g.pending,null)
 assert.equal(q.hp,q.max-1)
 assert.equal(g.ap,1)
}
{
 const g=fixture(),p=g.me,q=g.players[1]
 p.hand=[1,2];p.hp=1;q.hand=[5,0]
 assert.ok(g.end())
 assert.ok(g.play(0,0))
 assert.equal(g.pending.kind,'guard')
 assert.ok(g.react(true))
 assert.equal(g.pending.kind,'save')
 assert.ok(g.react(true))
 assert.equal(p.hp,1)
 assert.equal(p.hand.length,0)
}
{
 const g=fixture()
 g.me.hand=[5,2];g.lord.hp=1
 assert.ok(g.play(0,g.lord.i))
 assert.equal(g.pending.kind,'save')
 assert.ok(g.react(false))
 assert.equal(g.over.camp,1)
}
{
 const g=fixture(),q=g.players[1]
 g.me.hand=[0,0]
 g.me.boost=true
 assert.ok(g.play(0,1))
 assert.equal(q.hp,q.max-2)
 assert.ok(!g.targets(0).includes(q))
 assert.equal(g.play(0,1),false)
 for(let i=0;i<5;i++)assert.ok(g.end())
 assert.ok(g.targets(0).includes(q))
}
{
 const g=fixture(0)
 assert.ok(g.play(SKILL,0,2))
 assert.equal(g.me.hand.at(-1),2)
 assert.equal(g.ap,3)
 assert.ok(g.reason(SKILL))
}
{
 const g=fixture(1);g.me.hand=[1,3]
 assert.ok(g.play(SKILL,0,1))
 assert.equal(g.me.armor,1)
 assert.equal(g.me.hand.length,2)
 assert.equal(g.bin.at(-1),3)
}
{
 const g=fixture(2)
 assert.ok(g.play(SKILL,1))
 assert.ok(g.knows(g.me,g.players[1]))
 assert.equal(g.me.hand.length,2)
}
{
 const g=fixture(3)
 g.me.hand=[0,3];assert.ok(g.reason(SKILL))
 g.me.hand.push(1);assert.ok(g.play(SKILL,0));assert.ok(g.me.boost)
}
{
 const g=fixture(4)
 g.draw(g.me,5)
 assert.ok(g.play(SKILL,0))
 assert.equal(g.limit,8)
 assert.ok(g.end())
 g.draw(g.active,7)
 assert.equal(g.end(),false)
 assert.equal(g.end([0,0]),false)
 assert.ok(g.end([0,1]))
}
{
 const g=fixture(5)
 assert.ok(g.play(SKILL,0,2))
 assert.deepEqual(g.me.hand,[1,2])
}
{
 const g=fixture(6)
 g.players[1].hand=[0]
 g.play(SKILL,1)
 assert.equal(g.players[1].muted,true)
 assert.ok(g.end())
 assert.ok(g.play(0,0))
 assert.equal(g.me.hp,g.me.max)
 assert.ok(!g.pending)
}
{
 const g=fixture(7)
 assert.ok(g.reason(SKILL))
 g.me.hand=[7];g.play(0,1)
 assert.ok(g.play(SKILL,0))
 assert.equal(g.me.hand.at(-1),7)
}
// The new heroes have distinct costs, targeting and timing.
{
 const g=fixture(8),q=g.players[1]
 assert.ok(g.play(SKILL,q.i))
 assert.equal(g.me.hand[0],1)
 assert.equal(g.me.hand.length,2)
 assert.ok(g.reason(SKILL))
 const h=fixture(8)
 h.me.hand=[0]
 h.players[1].hand=[1]
 assert.ok(h.play(0,1))
 assert.equal(h.players[1].last,1)
 assert.ok(h.play(SKILL,1))
 assert.equal(h.me.hand[0],1)
 const e=fixture(8)
 e.players[1].last=5
 assert.ok(e.play(SKILL,1))
 assert.equal(e.me.hand[0],5)
}
{
 const g=fixture(9),q=g.players[1]
 assert.ok(g.reason(SKILL))
 q.hand=[0];q.armor=1
 assert.ok(g.play(SKILL,1))
 assert.equal(q.armor,0)
 assert.equal(q.hand.length,1)
 assert.equal(g.ap,3)
 const h=fixture(9)
 h.players[1].hand=[1]
 assert.ok(h.play(SKILL,1))
 assert.deepEqual(h.players[1].hand,[])
 assert.deepEqual(h.bin,[1])
 assert.equal(h.players[1].last,null)
}
{
 for(const [cards,gain] of [[[1,5],1],[[2,0],1],[[1,4,7],0],[[],0]]){
  const g=fixture(10),q=g.players[1]
  q.hand=cards
  assert.ok(g.play(SKILL,1))
  assert.ok(g.knows(g.me,q))
  assert.deepEqual(g.me.hand,[gain])
 }
}
{
 const g=fixture(11)
 g.me.hand=[0,3]
 assert.ok(g.reason(SKILL))
 g.me.hand.push(4,1,10)
 assert.deepEqual(g.options(),[[4],[10]])
 assert.equal(g.play(SKILL,0,2),false)
 assert.ok(g.play(SKILL,0,1))
 assert.equal(g.bin.at(-1),10)
 assert.deepEqual(g.me.hand.slice(0,4),[0,3,4,1])
 assert.equal(g.me.hand.length,6)
 assert.equal(g.me.armor,1)
}
{
 const g=fixture(12),q=g.players[1]
 q.hand=[2,5,7]
 assert.ok(g.play(SKILL,q.i))
 assert.ok(!g.knows(g.me,q))
 assert.deepEqual(g.insight.get(q.i),[2,5,7])
 assert.ok(g.log.at(-1).text.includes('微调、算力风暴、注意力'))
 assert.equal(g.me.hand.length,2)
 assert.equal(g.me.hand[0],12)
 assert.ok(g.end())
 assert.equal(g.insight.size,0)
 // Another hero's private scans never appear in the human-facing notes.
 const h=fixed(0,'duo',12)
 h.turn=2
 h.players[1].hand=[2,5,7]
 assert.ok(h.play(SKILL,1))
 assert.ok(!JSON.stringify([h.log,h.recent]).includes('算力风暴'))
}
{
 const g=fixture(13)
 assert.ok(g.reason(SKILL))
 g.me.hp=2
 assert.ok(g.play(SKILL,0))
 assert.equal(g.me.hp,4)
 const h=fixture(13),q=h.lord
 q.hp=1
 assert.ok(h.play(SKILL,q.i))
 assert.equal(q.hp,2)
}
{
 const g=fixture(14)
 assert.ok(g.play(SKILL,0))
 assert.equal(g.me.hand[0],0)
 assert.equal(g.me.hand.length,2)
 const h=fixture(14),q=h.players[1]
 assert.ok(h.play(SKILL,q.i))
 assert.equal(h.me.hand.length,1)
 assert.equal(q.hand.length,2)
 assert.equal(q.hand[0],0)
 assert.ok(!h.knows(h.me,q))
}
{
 const g=fixture(15)
 g.me.hand=[0]
 assert.ok(g.play(0,1))
 assert.ok(g.play(SKILL,0))
 assert.equal(g.me.hand[0],1)
 assert.equal(g.me.hand.length,2)
 assert.ok(g.end())
 assert.equal(g.me.previous,null)
 const h=fixture(15)
 h.me.hand=[6]
 assert.ok(h.play(0,0))
 assert.ok(h.play(SKILL,0))
 assert.equal(h.me.hand[0],0)
}
{
 const g=fixture(16)
 assert.ok(g.play(SKILL,0))
 assert.equal(g.ap,4)
 assert.equal(g.me.hand.length,1)
 assert.ok(g.end())
 assert.equal(g.ap,2)
}
{
 const g=fixture(17)
 g.me.hand=[0,3,9,11]
 assert.ok(g.reason(SKILL))
 g.me.hand.splice(1)
 assert.ok(g.play(SKILL,0))
 assert.equal(g.me.hand.length,4)
 assert.equal(g.me.boost,true)
 assert.ok(g.play(0,1))
 assert.equal(g.players[1].lost,2)
 assert.equal(g.me.boost,false)
}
{
 const g=fixture(18),q=g.players[1]
 assert.ok(g.play(SKILL,1))
 assert.ok(g.knows(g.me,q))
 assert.equal(q.ready,2)
 assert.equal(g.me.hand.length,1)
 assert.ok(g.end())
 assert.match(g.reason(SKILL),/第 2 轮/)
 const h=fixed(1,'duel',18)
 h.me.hand=[]
 assert.ok(h.end())
 assert.ok(h.play(SKILL,0))
 assert.equal(h.me.ready,3)
 h.active.hand=[]
 assert.ok(h.end())
 assert.equal(h.round,2)
 assert.match(h.reason(SKILL),/第 3 轮/)
}
{
 for(const [i,expected] of [4,10,12].entries()){
  const g=fixture(19)
  assert.ok(g.options().every(([id])=>cards[id].mode==='图'))
  assert.equal(g.play(SKILL,0,7),false)
  assert.ok(g.play(SKILL,0,i))
  assert.equal(g.me.hand[0],expected)
  assert.equal(g.me.hand.length,2)
 }
}
// Generative-media characters: confirm that their offline controller sees
// the same legal options and cooldowns as the online game.
for(const [id,hand,target] of [
 [20,[5,1],0],[21,[],0],[22,[],1],[23,[4,4],0],
 [24,[],1],[25,[],0],[26,[0],0],[27,[],1]
]){
 const g=fixture(id),p=g.me,q=g.players[target]
 p.hand=hand.slice()
 if(id===26){
  assert.ok(g.reason(SKILL))
  assert.ok(g.play(0,1))
 }
 if(id===21)p.muted=true
 if(id===27)q.hand=[1]
 if(id===22||id===24)q.last=0
 assert.equal(g.reason(SKILL),'')
 assert.ok(g.targets(SKILL).includes(q))
 assert.equal(chooseMove(g)?.[0],SKILL)
 assert.ok(g.play(SKILL,target))
 assert.equal(p.ready,3)
 assert.equal(p.stats.skills,1)
 assert.ok(!g.play(SKILL,target))
 switch(id){
  case 20:assert.deepEqual(p.hand.slice(0,3),[5,1,5]);assert.equal(p.hand.length,4);break
  case 21:assert.equal(p.muted,false);assert.equal(p.hand.length,2);break
  case 22:assert.equal(p.hand[0],0);assert.equal(p.hand.length,2);break
  case 23:assert.equal(g.ap,3);assert.ok(p.boost);assert.deepEqual(p.hand,hand);break
  case 24:assert.equal(p.hand[0],5);assert.equal(p.hand.length,2);break
  case 25:assert.deepEqual(p.hand,[1,7]);break
  case 26:assert.deepEqual(p.hand,[0]);assert.equal(g.ap,2);break
  case 27:assert.ok(q.muted);assert.equal(q.hand.length,0);break
 }
}
// Fixed companion, visible seats, elimination and ally rescues.
{
 assert.throws(()=>new Battle(count))
 assert.throws(()=>new Battle(0,'badMode'))
 const g=fixed(14,'duo',18)
 const [p,q,r]=g.players
 assert.equal(r.id,18)
 p.hand=[0,5,7,8]
 assert.deepEqual(g.targets(0),[q,g.players[3]])
 assert.deepEqual(g.targets(1),[q,g.players[3]])
 assert.deepEqual(g.targets(2),[q,g.players[3]])
 assert.deepEqual(g.targets(3),[p,r])
 assert.deepEqual(g.targets(SKILL),[p,r])
 assert.equal(g.play(0,r.i),false)
 assert.equal(g.play(SKILL,q.i),false)
 assert.ok(g.play(SKILL,r.i))
 assert.equal(r.hand.length,7)
 const h=fixed(4,'duel',4)
 assert.notEqual(h.me.id,h.players[1].id)
}
{
 const g=fixed(2,'duel',13),q=g.players[1]
 assert.equal(q.id,13)
 q.hand=[1,5,2]
 g.me.hand=[10,7]
 assert.match(g.describe(7),/最高费/)
 assert.ok(g.play(0,0))
 assert.equal(g.me.hand.length,2)
 assert.ok(g.play(0,1))
 assert.deepEqual(g.insight.get(1),[5])
 assert.ok(g.play(SKILL,1))
 assert.equal(g.me.hand.length,4)
 assert.match(g.recent.info,/算力风暴/)
 g.me.hand=[0,2]
 q.hand=[];q.armor=0;q.hp=1
 assert.ok(g.play(0,1))
 assert.ok(!g.pending)
 assert.equal(g.over.camp,0)
}
{
 const g=fixed(4,'duo',3)
 for(const p of g.players){p.hand=[];p.armor=0}
 const [p,q,r,s]=g.players
 p.hand=[2];q.hand=[0];r.hp=1
 assert.ok(g.end())
 assert.ok(g.play(0,r.i))
 assert.equal(g.pending.kind,'save')
 assert.ok(g.react(true))
 assert.equal(r.hp,1)
 assert.equal(g.pending,null)
 r.hand=[0];s.hp=1;q.hand=[2]
 assert.ok(g.end())
 assert.ok(g.play(0,s.i))
 assert.equal(s.hp,1)
 assert.deepEqual(q.hand,[])
 assert.equal(g.over,null)
}
{
 const g=fixed(7,'duo',18)
 g.me.hand=[0,0]
 for(const q of g.players.slice(1)){q.hand=[];q.hp=1;q.armor=0}
 assert.ok(g.play(0,1))
 assert.ok(!g.over)
 assert.ok(g.play(0,3))
 assert.equal(g.over.camp,0)
}
for(const mode of ['duo','duel']){
 for(const [hp,score,winner] of [[1,-1,0],[-1,1,1],[0,1,0],[0,-1,1],[0,0,-1]]){
  const g=fixed(2,mode,6)
  for(const p of g.players){p.hand=[];p.hp=3}
  g.me.hp+=hp
  g.points=[2+score,2,0]
  g.round=g.maxRounds
  g.turn=g.players.length-1
  assert.ok(g.end())
  assert.equal(g.over.camp,winner)
  assert.ok(g.teamName(winner))
 }
}
// A hidden role and an unrevealed hand cannot affect the bot's decision.
{
 const g=fixture(16),q=g.players[1]
 g.me.hand=[0,5,7,9]
 q.hand=[1,5,7]
 const prior=seed
 const first=chooseMove(g)
 q.hand=[2,3,4];q.camp=0
 seed=prior
 assert.deepEqual(chooseMove(g),first)
}
// Recycled cards and exhausted supply always preserve the physical deck.
{
 const g=fixed(0,'duel')
 for(const p of g.players)g.bin.push(...p.hand.splice(0))
 g.bin.push(...g.deck.draw(g.deck.remaining()))
 g.draw(g.me,3)
 assert.equal(g.me.hand.length,3)
 conserve(g)
 while(g.me.hand.filter(id=>id===5).length<cards[5].n)g.supply(g.me,5)
 const n=g.me.hand.length
 g.supply(g.me,5)
 assert.equal(g.me.hand.length,n+1)
 assert.notEqual(g.me.hand.at(-1),5)
 conserve(g)
}
console.log(count+' hero skills, mode rules, private knowledge, rescues and card conservation OK')
// A concealed ally remains eligible until independently identified.
{
 const g=fixture(),[p,q,r,s,lord]=g.players
 p.hand=[13,14];g.ap=3
 q.camp=p.camp
 r.lost=2
 assert.deepEqual(g.group(13),[q,s])
 assert.deepEqual(g.group(14),[p,lord])
 assert.ok(g.play(0,0))
 assert.deepEqual(g.recent.targets,[1,3])
 assert.ok(g.knows(p,q))
 assert.equal(p.stats.damage,2)
 assert.equal(p.score,1)
 assert.equal(q.stats.hurt,1)
 assert.equal(lord.stats.hurt,0)
 assert.deepEqual(g.group(14),[p,q,lord])
 assert.ok(g.play(0,0))
 assert.deepEqual(g.players.map(x=>x.armor),[1,1,0,0,1])
 assert.deepEqual(g.players.map(x=>x.hand.length),[1,1,0,0,1])
 assert.equal(p.stats.plays,2)
}
// A volley pauses on a human response and resumes with the remaining seats.
// Blocking with card 16 does not permit an infinite counterattack loop.
{
 const g=fixture(),[p,q,r,s,lord]=g.players
 g.turn=3
 s.hand=[13,16];p.hand=[1,16,0]
 assert.ok(g.play(0,3))
 assert.deepEqual(g.recent.targets,[4,0,1,2])
 assert.equal(lord.stats.hurt,1)
 assert.equal(q.stats.hurt,0)
 assert.equal(g.pending.kind,'guard')
 assert.deepEqual(g.pending.answers,[16,1])
 assert.equal(g.pending.loss,1)
 assert.equal(g.react(true,2),false)
 assert.equal(g.end(),false)
 assert.ok(g.react(true,1))
 assert.equal(g.pending,null)
 assert.equal(p.last,16)
 assert.equal(s.stats.hurt,1)
 assert.deepEqual(s.hand,[16])
 assert.deepEqual(g.players.map(x=>x.stats.hurt),[0,1,1,1,1])
 assert.equal(g.incoming.length,0)
}
// A counterstrike waits for rescue. If the defender dies, it never fires.
for(const save of [true,false]){
 const g=fixture(),[p,q]=g.players
 p.hp=1;p.hand=[16,2]
 q.hand=[5]
 assert.ok(g.end())
 assert.ok(g.play(0,0))
 assert.ok(g.react(true))
 assert.equal(g.pending.kind,'save')
 assert.equal(q.stats.hurt,0)
 assert.ok(g.react(save))
 assert.equal(q.stats.hurt,Number(save))
 assert.equal(p.stats.heals,Number(save))
 assert.equal(p.stats.plays,save?2:1)
 assert.equal(p.hp,Number(save))
 assert.equal(g.incoming.length,0)
}
// A lethal counter ends the attacker's volley even if other seats remain.
{
 const g=fixture(),[p,q,r]=g.players
 p.hp=1;p.hand=[13];q.hand=[16]
 assert.ok(g.play(0,0))
 assert.equal(p.hp,0)
 assert.equal(r.stats.hurt,0)
 assert.equal(g.incoming.length,0)
 assert.ok(g.end())
}
// Rewards require a real loss of health. Quantization skips free cards and
// applies to a single paid card at its actual discounted cost.
{
 const g=fixture(),[p,q]=g.players
 p.hand=[18,17,0,5]
 q.armor=1
 assert.ok(g.play(0,0))
 assert.equal(g.cost(0),0)
 assert.equal(g.cost(5),1)
 assert.ok(g.play(0,0))
 assert.ok(p.quant)
 assert.ok(p.reward)
 assert.ok(g.play(0,1))
 assert.equal(g.ap,2)
 assert.ok(p.reward)
 assert.equal(g.cost(5),2)
 const size=p.hand.length
 assert.ok(g.play(0,1))
 assert.equal(g.ap,0)
 assert.equal(p.hand.length,size+1)
 assert.equal(p.reward,false)
 assert.equal(p.stats.damage,2)
}
{
 const g=fixture()
 g.me.hand=[18,18]
 assert.ok(g.play(0,0))
 assert.ok(g.reason(0))
 assert.ok(g.end())
 assert.equal(g.me.quant,false)
}
// One copy of each delay can be attached. The first future turn consumes both.
for(const ids of [[19],[20],[19,20]]){
 const g=fixture(),q=g.players[1]
 g.me.hand=[...ids]
 for(const id of ids)assert.ok(g.play(0,1))
 assert.deepEqual(inPlay(q),ids)
 assert.ok(g.end())
 assert.equal(g.ap,2+Number(ids.includes(20))-Number(ids.includes(19)))
 assert.equal(g.turnDraw,ids.includes(20)?2:0)
 assert.equal(q.hand.length,g.turnDraw)
 assert.deepEqual(inPlay(q),[])
 assert.deepEqual(g.bin,ids)
}
{
 const g=fixture()
 g.me.hand=[20,20]
 assert.ok(g.play(0,0))
 assert.equal(g.play(0,0),false)
 for(let i=0;i<g.players.length;i++)assert.ok(g.end())
 assert.equal(g.turnDraw,4)
 assert.equal(g.ap,3)
 assert.equal(g.me.hand.length,5)
 g.round=g.maxRounds
 assert.equal(g.play(0,0),false)
 assert.ok(g.play(0,1))
}
// Weapon replacement, armor penetration, automatic shield and manual deny.
{
 const g=fixture(),[p,q]=g.players
 p.hand=[10,21,0,22,12]
 q.armor=1;q.hand=[19,24]
 assert.ok(g.play(0,0))
 assert.ok(g.play(0,0))
 assert.equal(p.bow,false)
 assert.equal(p.sparse,true)
 assert.deepEqual(g.bin,[10])
 assert.ok(g.play(0,1))
 assert.equal(q.stats.hurt,1)
 assert.equal(q.armor,1)
 assert.ok(g.play(0,0))
 assert.ok(g.end())
 assert.ok(g.play(0,0))
 assert.equal(p.sandbox,false)
 assert.equal(p.overfit,false)
 assert.deepEqual(p.hand,[12])
 assert.ok(g.play(0,0))
 assert.equal(g.pending.kind,'deny')
 assert.ok(g.react(true))
 assert.deepEqual(p.hand,[])
 assert.deepEqual(q.hand,[])
 assert.deepEqual(inPlay(p),[21])
}
{
 const g=fixture(),[p,q]=g.players
 p.armor=1;p.hand=[1]
 q.hand=[21,0]
 assert.ok(g.end())
 assert.ok(g.play(0,1))
 assert.ok(g.play(0,0))
 assert.equal(g.pending.loss,1)
 assert.ok(g.react(true))
 assert.equal(p.stats.hurt,0)
 assert.equal(p.armor,1)
}
// Equipment survives activation but is vulnerable to pruning. Stolen cards
// move between hands instead of being fetched as a duplicate from the deck.
{
 const g=fixture(16),[p,q]=g.players
 p.hand=[23,21];q.hand=[15,15]
 assert.ok(g.play(0,0))
 assert.ok(g.play(0,0))
 assert.ok(g.play(SKILL,0))
 assert.equal(g.ap,4)
 assert.equal(p.hand.length,2)
 assert.equal(p.stats.skills,1)
 assert.equal(p.stats.plays,2)
 assert.ok(g.end())
 assert.ok(g.play(0,0))
 assert.equal(p.activation,false)
 assert.ok(p.sparse)
 assert.ok(g.play(0,0))
 assert.equal(p.sparse,false)
 assert.deepEqual(g.bin,[15,23,15,21])
}
{
 const g=fixture(),[p,q]=g.players
 const deck=g.deck.remaining()
 p.hand=[24,15];q.hand=[20]
 assert.ok(g.play(0,1))
 assert.deepEqual(p.hand,[15,20])
 assert.equal(g.deck.remaining(),deck)
 assert.ok(g.reason(0))
 q.hand=[9]
 assert.ok(g.play(0,1))
 assert.deepEqual(g.bin,[24,15,9])
 assert.equal(q.last,null)
}
console.log(cards.length+' card types, turn effects, equipment, counterattacks and statistics OK')
// Each opening device consumes a physical card before the five-card deal.
// The three slots can coexist, but a replacement only displaces its own slot.
{
 assert.throws(()=>new Battle(0,'duel',1,24),RangeError)
 for(const id of hardware){
  const g=fixed(2,'duo',5,id)
  assert.equal(g.players[2].id,5)
  assert.deepEqual(g.equipment(g.me),[id])
  assert.equal(g.me[cards[id].slot],id)
  assert.equal(g.me.hand.length,5)
  assert.equal(g.limit,id===29?7:5)
  assert.equal(g.deck.remaining(),deckSize-g.players.length*6)
  assert.ok(g.players.every(p=>hardware.includes(p.loadout)&&p.stats.plays===0))
  conserve(g)
 }
 const g=fixture(),p=g.me
 p.hand=[25,30,31,26,21]
 for(let i=0;i<5;i++)assert.ok(g.play(0,0))
 assert.deepEqual(g.equipment(p),[26,31,30,21])
 assert.deepEqual(g.bin,[25])
 assert.equal(p.stats.plays,5)
}
// Once-per-turn boosts cannot be refreshed by swapping processors mid-turn.
{
 const g=fixture(),p=g.me,q=g.players[1]
 p.hand=[25,15,26,5];q.hand=[2]
 assert.ok(g.play(0,0))
 assert.ok(g.play(0,1))
 assert.equal(g.ap,2)
 assert.ok(p.computeUsed)
 assert.ok(g.play(0,0))
 assert.equal(g.cost(5),2)
 assert.ok(g.end())
 for(let i=1;i<g.players.length;i++)assert.ok(g.end())
 assert.equal(g.cost(5),1)
 assert.equal(g.cost(13),1)
 assert.ok(g.play(0,1))
 assert.equal(g.cost(13),2)
 assert.equal(g.ap,1)
}
{
 const g=fixture(),p=g.me
 p.hand=[26,18,13]
 assert.ok(g.play(0,0))
 assert.ok(g.play(0,0))
 assert.equal(g.cost(13),0)
 assert.ok(g.play(0,0))
 assert.equal(g.ap,2)
 assert.ok(p.computeUsed&&!p.quant)
}
{
 const g=fixture(),q=g.players[1]
 q.compute=27;q.hand=[2]
 assert.ok(g.end())
 assert.equal(g.turnDraw,1)
 assert.equal(q.hand.length,2)
 assert.ok(q.computeUsed)
}
{
 const g=fixture(),p=g.me
 p.hand=[28,7,17]
 assert.ok(g.play(0,0))
 assert.ok(g.play(0,1))
 assert.equal(p.hand.length,3)
 assert.ok(g.play(0,0))
 assert.equal(p.hand.length,2)
 assert.ok(p.computeUsed)
}
{
 const g=fixture(),p=g.me
 p.hand=[29,30];g.bin=[0]
 assert.ok(g.play(0,0))
 assert.equal(p.hand.length,2)
 assert.equal(g.limit,7)
 assert.ok(g.play(0,0))
 assert.equal(g.limit,5)
 assert.ok(g.end())
 assert.equal(p.hand.length,1)
 assert.deepEqual(g.bin,[0,29])
 const h=fixture()
 h.bin=[0,10,0,3]
 h.me.hand=[30]
 assert.ok(h.play(0,0))
 assert.ok(h.end())
 assert.deepEqual(h.me.hand,[0])
 assert.deepEqual(h.bin,[0,10,3])
}
{
 const g=fixture(6),p=g.me
 p.hand=[31]
 assert.ok(g.play(0,0))
 assert.ok(g.play(SKILL,1))
 assert.equal(p.hand.length,2)
 assert.equal(g.lord.hand.length,1)
 assert.equal(g.players[1].hand.length,0)
 assert.ok(p.linkUsed)
}
{
 const g=fixture(),p=g.me,q=g.players[1]
 p.hand=[32,1,1];q.hand=[0,0]
 assert.ok(g.play(0,0))
 assert.ok(g.end())
 for(const after of [2,1]){
  assert.ok(g.play(0,0))
  assert.ok(g.react(true,0))
  assert.ok(p.linkUsed)
  assert.equal(p.hand.length,after)
 }
 assert.equal(p.stats.plays,3)
 for(let i=1;i<g.players.length;i++)assert.ok(g.end())
 assert.equal(p.linkUsed,false)
}
// Selective pruning preserves the chosen device through a pending "deny".
{
 const g=fixture(),[p,q]=g.players
 p.compute=25;p.storage=29;p.link=31;p.hand=[12];q.hand=[15]
 assert.ok(g.end())
 assert.equal(g.play(0,0,4),false)
 assert.ok(g.play(0,0,g.equipment(p).indexOf(29)))
 assert.equal(g.pending.kind,'deny')
 assert.ok(g.react(false))
 assert.deepEqual(g.equipment(p),[25,31])
 assert.equal(p.storage,null)
 assert.deepEqual(g.bin,[15,29])
}
console.log(hardware.length+' hardware cards, loadouts, replacement and slot limits OK')
