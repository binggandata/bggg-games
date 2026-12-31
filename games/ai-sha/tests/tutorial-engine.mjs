import assert from 'node:assert/strict'
import {Battle,SKILL,inPlay} from '../src/engine.js'
import {cards,deckSize,modes,titleOf} from '../src/catalog.js'
import {newTutorial,tutorMove} from '../src/tutorial.js'

function check(g){
 const counts=cards.map(()=>0)
 const physical=[...g.deck._stack,...g.bin,...g.players.flatMap(p=>[...p.hand,...inPlay(p)])]
 assert.equal(physical.length,204)
 for(const id of physical)counts[id]++
 assert.deepEqual(counts,cards.map(c=>c.n))
 for(const p of g.players.slice(1)){
  assert.ok(!p.hand.some(id=>[1,2,12,16].includes(id)),'unexpected response or rescue card')
 }
 assert.ok(g.ap>=0)
}

function opening(){
 const g=newTutorial()
 assert.ok(g instanceof Battle)
 assert.equal(g.tutorial,true)
 assert.equal(g.online,false)
 assert.equal(g.mode,'identity')
 assert.equal(g.maxRounds,modes.identity.rounds)
 assert.deepEqual(g.players.map(p=>p.name),['DeepSeek','豆包','Grok','Gemini','Claude'])
 assert.deepEqual(g.players.map(titleOf),['护军','破军','破军','主帅','策士'])
 assert.deepEqual(g.players.map(p=>p.hp),[4,2,1,6,4])
 assert.deepEqual(g.players.map(p=>p.max),[4,4,5,6,4])
 assert.deepEqual(g.players.map(p=>g.knows(g.me,p)),[true,false,false,true,false])
 assert.deepEqual(g.players.map(p=>p.hand.length),[5,5,5,5,5])
 assert.ok(g.players.every(p=>p.hand.some(t=>[0,5,9].includes(t))))
 assert.equal(g.deck.remaining(),deckSize-25)
 assert.equal(g.log.length,1)
 assert.match(g.log[0].text,/Gemini.*主帅.*护军/)
 assert.deepEqual(g.me.hand,[10,0,1,7,6])
 assert.equal(g.firstSeat,0)
 assert.equal(g.turn,0)
 assert.equal(g.round,1)
 assert.equal(g.ap,2)
 assert.equal(g.pending,null)
 assert.equal(g.over,null)
 assert.equal(tutorMove(g),false)
 check(g)
 return g
}

function play(g,id,target){
 const k=id===SKILL?SKILL:g.me.hand.indexOf(id)
 if(id!==SKILL)assert.ok(k>=0)
 assert.equal(g.turn,0)
 assert.equal(g.reason(k),'')
 assert.ok(g.targets(k).includes(g.players[target]))
 assert.ok(g.play(k,target))
 assert.equal(g.recent.id,id)
 assert.equal(g.recent.target,target)
 assert.equal(g.pending,null)
 check(g)
}

function firstRound(){
 const g=opening()
 const [me,doubao,grok]=g.players
 assert.equal(g.distance(me,grok),2)
 assert.equal(g.play(me.hand.indexOf(0),2),false)
 play(g,SKILL,2)
 assert.ok(g.knows(me,grok))
 assert.ok(!g.knows(me,doubao))
 assert.match(g.recent.info,/Grok.*破军/)
 assert.equal(me.ready,3)
 assert.deepEqual(me.hand,[10,0,1,7,6,8,3])
 assert.equal(g.ap,2)
 assert.equal(g.play(me.hand.indexOf(0),2),false)
 play(g,10,0)
 assert.deepEqual(g.equipment(me),[10])
 assert.equal(g.ap,2)
 play(g,0,2)
 assert.equal(grok.hp,0)
 assert.equal(grok.hand.length,0)
 assert.equal(me.score,1)
 assert.equal(g.over,null)
 assert.equal(g.ap,1)
 assert.deepEqual(me.hand,[1,7,6,8,3])
 assert.equal(me.hand.length,g.limit)
 assert.ok(g.end(),'the player should not have to discard')
 assert.equal(g.turn,1)
 check(g)
 assert.ok(tutorMove(g))
 assert.equal(g.turn,1)
 assert.equal(g.recent.id,0)
 assert.equal(g.pending.kind,'guard')
 assert.equal(g.pending.source,1)
 assert.equal(g.pending.target,0)
 assert.deepEqual(g.pending.answers,[1])
 assert.equal(g.pending.loss,1)
 const before=JSON.stringify(g)
 assert.equal(tutorMove(g),false)
 assert.equal(JSON.stringify(g),before)
 check(g)
 return g
}

function complete(){
 const g=firstRound()
 const [me,doubao]=g.players
 assert.ok(g.react(true,me.hand.indexOf(1)))
 assert.equal(g.pending,null)
 assert.equal(me.hp,me.max)
 assert.equal(me.stats.hurt,0)
 assert.equal(doubao.stats.damage,0)
 assert.equal(me.last,1)
 check(g)
 // The fallen Grok is skipped by the normal turn order.
 for(const next of [3,4,0]){
  assert.ok(tutorMove(g))
  assert.equal(g.turn,next)
  assert.equal(g.pending,null)
  assert.equal(g.over,null)
  check(g)
 }
 assert.equal(doubao.hand.length,g.handLimit(doubao))
 assert.equal(doubao.stats.plays,1)
 assert.equal(g.round,2)
 assert.equal(g.turnDraw,2)
 assert.equal(g.ap,2)
 assert.deepEqual(me.hand,[7,6,8,3,5,22])
 assert.equal(tutorMove(g),false)
 assert.ok(!g.knows(me,doubao))
 play(g,7,1)
 assert.ok(g.knows(me,doubao))
 assert.match(g.recent.info,/豆包.*破军/)
 assert.equal(g.ap,2)
 assert.deepEqual(me.hand,[6,8,3,5,22,14])
 play(g,5,1)
 assert.equal(g.ap,0)
 assert.equal(doubao.hp,0)
 assert.deepEqual(g.over,{camp:me.camp,reason:'破军已尽'})
 assert.deepEqual(me.stats,{damage:3,hurt:0,heals:0,skills:1,plays:5})
 assert.deepEqual(g.points,[3,0,0])
 assert.equal(tutorMove(g),false)
 return g
}

const original=opening()
const won=complete()
assert.deepEqual(complete(),won)
const interrupted=firstRound()
assert.ok(interrupted.react(false))
assert.equal(interrupted.me.hp,3)
assert.ok(interrupted.me.hand.includes(1))
check(interrupted)
assert.deepEqual(opening(),original)
const ordinary=new Battle(2)
assert.ok(ordinary.end())
assert.equal(tutorMove(ordinary),false)
assert.equal(ordinary.turn,(ordinary.firstSeat+1)%ordinary.players.length)
console.log('Tutorial: five fixed seats, normal range, defense, victory, replay and 204-card conservation OK')
