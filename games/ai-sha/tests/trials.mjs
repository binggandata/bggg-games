import assert from 'node:assert/strict'
import {cards,world,deckSize} from '../src/catalog.js'
import {Battle,SKILL,inPlay} from '../src/engine.js'
import {trials,newTrial} from '../src/trials.js'

// Each line follows the corresponding hint with ordinary Battle.play and react calls.
// The name after a skill is the player's chosen option in the skill dialog.
const solutions=[
 ['多模态融合','算力风暴'],
 ['幻觉','指令接管','算力风暴'],
 [['工具调用','注意力'],'注意力','上下文压缩','算力风暴'],
 ['声纹复刻','思维链','幻觉','算力风暴'],
 [['实时检索','对抗训练'],'思维链','幻觉','对抗训练'],
 ['注意力','幻觉','小型模型','算力风暴'],
 [['文生图','知识蒸馏'],'知识蒸馏','对抗训练','应战','幻觉'],
 ['注意力','对抗训练','应战','知识增强','幻觉']
]
function checkState(g){
 const counts=cards.map(()=>0)
 for(const p of g.players){
  for(const t of inPlay(p))counts[t]++
  for(const t of p.hand)counts[t]++
  assert.ok(p.hp>=0&&p.hp<=p.max&&p.armor>=0&&p.armor<=2&&p.lost<=2)
 }
 for(const t of [...g.bin,...g.deck._stack])counts[t]++
 assert.deepEqual(counts,cards.map(c=>c.n))
 assert.ok(g.ap>=0)
 assert.equal(g.firstSeat,0)
 assert.equal(g.turn,0)
 assert.equal(g.round,1)
}
function step(g,move){
 const [name,choice]=Array.isArray(move)?move:[move]
 if(name==='应战'){
  assert.equal(g.pending?.kind,'duel')
  assert.ok(g.react(true,g.me.hand.indexOf(0)))
 }else{
  const skill=name===g.me.skill
  const index=skill?SKILL:g.me.hand.indexOf(world.cards.indexOf(name))
  assert.ok(skill||index>=0,name)
  const option=choice?g.options().findIndex(group=>group.includes(world.cards.indexOf(choice))):0
  assert.ok(option>=0,choice)
  assert.equal(g.reason(index),'',name)
  assert.ok(g.play(index,g.targets(index)[0].i,option),name)
 }
 checkState(g)
}
// Exhaust the small decision trees to catch lucky routes that bypass the lesson.
function explore(i,path,stats){
 const g=newTrial(i)
 for(const [method,...args] of path)assert.ok(g[method](...args))
 checkState(g)
 if(g.over){
  if(g.over.camp===0){
   assert.equal(g.players[1].hp,0)
   assert.ok(g.me.ready>g.round,'unexpected skill-free win in '+trials[i].title)
   stats.won++
  }else stats.failed++
  return
 }
 assert.ok(path.length<12,'unexpected extra moves in '+trials[i].title)
 const moves=[]
 if(g.pending){
  assert.equal(g.pending.kind,'duel')
  moves.push(['react',false])
  g.me.hand.forEach((id,k)=>{if(id===0||id===5)moves.push(['react',true,k])})
 }else{
  for(const k of [SKILL,...g.me.hand.keys()]){
   if(g.reason(k))continue
   const n=k===SKILL?Math.max(1,g.options().length):1
   for(const target of g.targets(k))for(let j=0;j<n;j++)moves.push(['play',k,target.i,j])
  }
 }
 if(!moves.length){
  g.finish(1,'未能破阵')
  assert.equal(g.over.camp,1)
  stats.failed++
 }
 for(const move of moves)explore(i,[...path,move],stats)
}

assert.equal(trials.length,solutions.length)
assert.equal(new Set(trials.map(t=>t.hero)).size,trials.length)
assert.throws(()=>newTrial(-1),RangeError)
assert.throws(()=>newTrial(trials.length),RangeError)
assert.throws(()=>newTrial(1.5),RangeError)
for(const [i,t] of trials.entries()){
 const g=newTrial(i)
 assert.ok(g instanceof Battle)
 assert.ok(t.title&&t.hint&&t.lesson&&t.brief.length<=35)
 assert.equal(g.trial,i)
 assert.equal(g.mode,'duel')
 assert.equal(g.maxRounds,1)
 assert.deepEqual(g.players.map(p=>p.id),[t.hero,t.enemy])
 assert.ok(g.players[1].hp<=2)
 assert.ok(g.log.some(e=>e.text===t.brief))
 checkState(g)
 const original=newTrial(i)
 assert.deepEqual(g,original)
 for(const action of solutions[i])step(g,action)
 assert.equal(g.pending,null)
 assert.equal(g.over?.camp,0,t.title)
 assert.ok(g.me.hp>0)
 assert.equal(g.players[1].hp,0)
 assert.deepEqual(newTrial(i),original)
 const failed=newTrial(i)
 step(failed,solutions[i][0])
 failed.finish(1,'未能破阵')
 assert.equal(failed.over.camp,1)
 assert.deepEqual(newTrial(i),original)
 const stats={won:0,failed:0}
 explore(i,[],stats)
 assert.ok(stats.won&&stats.failed,t.title)
 console.log(t.title,stats)
}
const last=newTrial(7)
step(last,'注意力')
step(last,'对抗训练')
assert.ok(last.react(false))
assert.equal(last.over.camp,1)
assert.equal(last.me.hp,0)
checkState(last)
console.log('All trial hints, legal routes, retries and '+deckSize+'-card deck checks passed')
