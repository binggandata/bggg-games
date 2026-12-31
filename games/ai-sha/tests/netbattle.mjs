import assert from 'node:assert/strict'
import {actor,act,createBattle,hydrate,snapshot,stepBot} from '../src/netbattle.js'
import {inPlay,SKILL} from '../src/engine.js'
import {autoMove} from '../src/bot.js'
import {cards,world,titleOf} from '../src/catalog.js'

let seed=73612
Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const view=(g,seat)=>hydrate(JSON.parse(JSON.stringify(snapshot(g,seat))))
const play=(index,target,option)=>({kind:'play',index,target,option})
const react=(block,choice)=>({kind:'react',block,choice})
const end=(drops=[])=>({kind:'end',drops})
const count=world.heroes.length
const relative=(g,seat,i)=>(i+g.players.length-seat)%g.players.length
const drawState=g=>JSON.stringify(g)
function reject(g,seat,cmd){
 const before=drawState(g)
 assert.equal(act(g,seat,cmd),false)
 assert.equal(drawState(g),before,'rejected command changed the battle')
}
function fixture(ids=[2,3,5,6,7],turn=0){
 const g=createBattle('identity',ids,null,0)
 g.turn=turn
 for(const p of g.players){
  p.hand=[]
  p.lord=p.i===4
  p.camp=[0,1,1,2,0][p.i]
  p.hp=p.max=world.heroes[p.id].hp+(p.lord?2:0)
 }
 return g
}
function conserve(g){
 const n=cards.map(()=>0)
 for(const id of [...g.deck._stack,...g.bin,...g.players.flatMap(p=>[...p.hand,...inPlay(p)])])n[id]++
 assert.deepEqual(n,cards.map(card=>card.n))
}

for(const args of [['foo',[0,1]],['duo',[0]],['duel',[1,2,3]],['identity',[0,1,2,3,4,5]],
 ['duo',[0,0]],['duo',[0,3.5]],['duel',[-1,2]],['duel',[0,count]],['duo',[0,'3']],
 ['identity',[,1]],['identity',null],['duel',[2,3],26],['duel',[1,2],null,2],['duo',[1,2],null,'1']]){
 assert.throws(()=>createBattle(...args),RangeError)
}

// Rotated hand, readiness and public state. Neither lobby order nor a
// previous play may expose the first human's private role or cards.
{
 const g=fixture(),n=g.players.length
 assert.throws(()=>snapshot(g,-1),RangeError)
 assert.throws(()=>snapshot(g,n),RangeError)
 const a=g.players[0]
 a.hand=[3,22,9]
 g.bin=[1,2,3,4]
 const before=snapshot(g,1)
 a.hand=[24,11,6]
 a.known.push(2,3)
 a.last=7;a.previous=15
 a.marked=[1,2]
 g.bin=[4,2,1,22]
 g.points[0]=3
 g.insight.set(3,[11,22])
 ;[a.camp,g.players[3].camp]=[g.players[3].camp,a.camp]
 assert.deepEqual(snapshot(g,1),before)
 assert.deepEqual(before.players[4].hand,[null,null,null])
 assert.deepEqual(before.points,[null,null,null])
 assert.deepEqual(before.bin,[null,null,null,null])
 assert.deepEqual(before.seen,[g.players[1].id])
 const other=hydrate(before)
 assert.ok(other.reason(SKILL))
 assert.deepEqual(other.options(),[])
 assert.equal(other.end(),false)
 assert.equal(view(g,0).play(SKILL,3),false)
 assert.equal(view(g,0).react(true),false)
 assert.equal(before.players[4].camp,null)
 assert.equal(before.players[3].camp,0)
 assert.ok(before.log[0].text.includes('你是破军'))
 assert.equal(before.deck,g.deck.remaining())
 assert.ok(!('incoming' in before))
 const copy=snapshot(g,0)
 copy.players[0].stats.plays=98
 copy.players[0].hand.splice(0)
 copy.players[0].known.push(4)
 assert.equal(a.stats.plays,0)
 assert.equal(a.hand.length,3)
 assert.ok(!a.known.includes(4))
}

{
 const g=fixture()
 g.me.hand=[0,1,5]
 for(const cmd of [null,[],{},'x',{kind:'end',drops:'0'},end([4]),react(true),play(2,-1),play(1,0),
  play(0,2),play('0',1),play(0,'1'),play(0,null),play(0,6),play(-2,1),play(55,1),play(0,1,4),play(0,1,false)]){
  reject(g,0,cmd)
 }
 for(const seat of [-1,1,5,'0',0.1])reject(g,seat,end())
 g.me.hand=[0,1,2,3,4,5,6]
 reject(g,0,end([0,0]))
 reject(g,0,end([0,-1]))
 reject(g,0,end([1,9]))
 assert.ok(act(g,0,end([0,5])))
 assert.deepEqual(g.me.hand,[1,2,3,4,6])
 assert.equal(actor(g),1)
 reject(g,0,end())
}

// Identity scans, open-team card inspection and the speech-recognition
// skill grant their notes and recent effect only to the inspecting player.
for(const seat of [0,1,2,3,4]){
 const ids=[0,1,2,3,4]
 ;[ids[2],ids[seat]]=[ids[seat],ids[2]]
 const g=fixture(ids,seat)
 const target=seat===3?0:3
 assert.ok(act(g,seat,play(SKILL,relative(g,seat,target))))
 for(let i=0;i<5;i++){
  const v=view(g,i),q=v.players[relative(g,i,target)]
  assert.equal(v.knows(v.me,q),i===seat||i===target)
  assert.equal(v.log.some(e=>e.text.startsWith('你查明了')),i===seat)
  assert.equal(v.recent.info.includes('策士'),i===seat&&target===3)
  assert.equal(v.recent.source,relative(g,i,seat))
  assert.equal(v.recent.target,relative(g,i,target))
  assert.ok(!('privateInfo' in v.recent))
 }
}
{
 const g=createBattle('duo',[0,2,3,4],null,0)
 g.turn=1
 g.players[2].hand=[8,5,1]
 assert.ok(act(g,1,play(SKILL,1)))
 const mine=view(g,1)
 assert.deepEqual(mine.insight.get(1),[5])
 assert.ok(mine.log.at(-1).text.includes(world.cards[5]))
 assert.ok(mine.recent.info.includes(world.cards[5]))
 const observer=view(g,0)
 assert.equal(observer.insight.size,0)
 assert.equal(observer.log.some(e=>e.text.includes(world.cards[5])),false)
 assert.equal(observer.recent.info.includes(world.cards[5]),false)
}
{
 const g=fixture([2,3,12,4,1],2)
 g.players[1].hand=[11,5,17]
 assert.ok(act(g,2,play(SKILL,4)))
 for(let i=0;i<5;i++){
  const v=view(g,i)
  assert.equal(v.log.some(e=>e.text.includes('上下文压缩、算力风暴、强化学习')),i===2)
  assert.equal(v.insight.size,Number(i===2))
  if(i===2)assert.deepEqual(v.insight.get(4),[11,5,17])
 }
 assert.ok(act(g,2,end()))
 assert.equal(view(g,2).insight.size,0)
 assert.ok(view(g,2).log.some(e=>e.text.includes('你听清了')))
}
for(const source of [0,1]){
 for(const id of [4,24]){
  const g=fixture(undefined,source),victim=1-source
  g.players[source].hand=[id]
  g.players[victim].hand=[23]
  assert.ok(act(g,source,play(0,relative(g,source,victim))))
  for(const p of g.players){
   const v=view(g,p.i)
   assert.equal(v.recent.info.includes(world.cards[23]),p.i===source||id===24&&p.i===victim)
  }
 }
}
{
 const g=fixture(undefined,4)
 g.bin=[25,2,9,24,3]
 assert.deepEqual(view(g,4).bin,[null,null,9,24,3])
 assert.deepEqual(view(g,4).options(),[[3],[24],[9]])
 assert.deepEqual(view(g,0).bin,Array(5).fill(null))
 reject(g,4,play(SKILL,0,3))
 assert.ok(act(g,4,play(SKILL,0,1)))
 assert.equal(g.active.hand[0],24)
 assert.ok(view(g,4).recent.info.includes('迁移学习'))
 assert.ok(!view(g,0).recent.info.includes('迁移学习'))
 assert.deepEqual(view(g,4).bin,[null,null,null,null])
}
{
 const g=fixture([0,8,2,3,4])
 g.me.hand=[6];g.me.activation=true
 assert.ok(act(g,0,play(SKILL,0,2)))
 assert.ok(view(g,0).recent.info.includes('微调'))
 assert.ok(!view(g,1).recent.info.includes('微调'))
 assert.ok(view(g,0).recent.info.includes('激活'))
 assert.ok(act(g,0,play(0,0)))
 assert.equal(view(g,1).players[4].last,6)
 assert.equal(view(g,2).players[3].last,null)
}

// Denial, alternating duel answers, and illegal reactions on other seats.
{
 const g=fixture(undefined,2)
 g.active.hand=[9,5]
 g.players[0].hand=[12,0,16]
 assert.ok(act(g,2,play(0,3)))
 assert.equal(actor(g),0)
 assert.deepEqual(view(g,2).waiting,{kind:'deny',seat:3,target:3})
 assert.equal(view(g,0).pending.source,2)
 assert.equal(view(g,1).pending,null)
 reject(g,0,play(0,1))
 reject(g,0,end())
 reject(g,2,react(false))
 reject(g,0,react(1))
 reject(g,0,react(true,2))
 assert.ok(act(g,0,react(false)))
 assert.equal(view(g,0).pending.kind,'duel')
 assert.ok(act(g,0,react(true,1)))
 assert.equal(actor(g),2)
 assert.equal(view(g,2).pending.source,3)
 assert.ok(act(g,2,react(true,0)))
 assert.equal(g.me.hp,g.me.max-1)
 assert.equal(g.pending,null)
 assert.equal(actor(g),2)
}
{
 const g=fixture()
 g.me.hand=[15]
 const victim=g.players[1]
 victim.hand=[12];victim.compute=26;victim.storage=29
 assert.ok(act(g,0,play(0,1,1)))
 assert.equal(view(g,1).pending.option,undefined)
 assert.ok(act(g,1,react(false)))
 assert.equal(victim.storage,null)
 assert.equal(victim.compute,26)
}

// Self-rescue first, then other eligible savers clockwise. A player at zero
// health is still concealed during the rescue window, including for observers.
{
 const g=fixture(undefined,3)
 const q=g.players[0]
 q.hp=1;q.hand=[2]
 g.active.hand=[5,2]
 g.players[2].hand=[2]
 assert.ok(act(g,3,play(0,2)))
 assert.equal(actor(g),0)
 assert.deepEqual(view(g,1).waiting,{kind:'save',seat:4,target:4})
 const spectator=view(g,1)
 assert.equal(spectator.players[4].camp,null)
 assert.equal(spectator.knows(spectator.me,spectator.players[4]),false)
 assert.ok(act(g,0,react(false)))
 assert.equal(actor(g),2)
 const v=view(g,2)
 assert.equal(v.pending.target,3)
 assert.equal(actor(v),0)
 assert.equal(v.pending.source,1)
 reject(g,2,react(true,1))
 assert.ok(act(g,2,react(true,0)))
 assert.equal(q.hp,1)
 assert.equal(actor(g),3)
 assert.equal(g.players[2].stats.heals,1)
 assert.equal(view(g,1).players[4].camp,null)
 assert.equal(g.active.hand.length,1)
}
{
 const g=fixture(undefined,1)
 g.active.hand=[0,2,3,2]
 g.players[2].hp=1
 assert.ok(act(g,1,play(0,1)))
 assert.equal(actor(g),1)
 assert.equal(view(g,1).players[1].camp,1)
 assert.equal(view(g,0).players[2].camp,null)
 assert.ok(act(g,1,react(true,2)))
 assert.deepEqual(g.active.hand,[2,3])
 assert.equal(view(g,2).players[4].camp,1)
 assert.equal(view(g,1).players[1].camp,1)
 assert.equal(view(g,0).players[2].camp,null)
}
{
 const g=fixture()
 g.me.hand=[5,2]
 g.players[4].hp=1
 g.players[4].hand=[2]
 assert.ok(act(g,0,play(0,4)))
 assert.equal(actor(g),4)
 assert.ok(act(g,4,react(false)))
 assert.equal(actor(g),0)
 assert.ok(act(g,0,react(false)))
 assert.equal(actor(g),-1)
 assert.equal(g.over.camp,1)
 assert.ok(view(g,3).players.every(p=>p.camp!==null))
}
{
 const g=createBattle('duo',[1,2,3,4],null,0)
 g.players[1].hp=1
 g.me.hand=[5,2]
 g.players[1].hand=[]
 g.players[2].hand=[2]
 g.players[3].hand=[2]
 assert.ok(act(g,0,play(0,1)))
 assert.equal(actor(g),3)
 assert.ok(stepBot(g))
 assert.equal(g.players[1].hp,1)
 assert.equal(g.players[3].stats.heals,1)
 assert.equal(g.me.hand.length,1)
}
{
 const g=fixture()
 g.me.hp=1;g.me.hand=[0,7]
 g.players[1].hand=[16,1]
 assert.ok(act(g,0,play(0,1)))
 assert.deepEqual(view(g,1).pending.answers,[16,1])
 assert.equal(view(g,0).pending,null)
 assert.ok(view(g,0).reason(0))
 reject(g,1,react(true,-1))
 assert.ok(act(g,1,react(true,0)))
 assert.equal(g.me.hp,0)
 assert.equal(actor(g),1,'dead issuer must not need to end their own turn')
}
{
 const g=fixture(undefined,2)
 g.active.hand=[13]
 g.players[3].hand=[1]
 g.players[0].hand=[16]
 assert.ok(act(g,2,play(0,0)))
 assert.equal(actor(g),3)
 assert.deepEqual(view(g,0).recent.targets,[3,4,0,1])
 assert.deepEqual(view(g,3).recent.targets,[0,1,2,3])
 assert.ok(act(g,3,react(true)))
 assert.equal(actor(g),0)
 assert.ok(act(g,0,react(true)))
 assert.equal(g.pending,null)
 assert.equal(actor(g),2)
 assert.deepEqual(g.players.map(p=>p.stats.hurt),[0,1,1,0,1])
}

// Relative seats must not allow delayed cards on expired turns.
{
 const g=createBattle('duo',[0,1],null,3)
 assert.equal(actor(g),3) // A bot can be drawn as the first seat.
 reject(g,0,end())
 for(const p of g.players){
  const v=view(g,p.i)
  assert.equal(v.active.id,g.players[3].id)
  assert.equal(v.firstSeat,relative(g,p.i,3))
  assert.equal(v.me.armor,Number(p.camp===0))
  assert.ok(v.log[0].text.includes('青龙后手'))
  assert.equal(v.log[0].text,v.opening(v.me))
  p.hand=[]
 }
 g.round=g.maxRounds
 g.active.hand=[19,20]
 const v=view(g,3)
 assert.deepEqual(v.targets(0).map(q=>q.i).sort(),[1,3])
 assert.deepEqual(v.targets(1).map(q=>q.i),[2])
 assert.ok(act(g,3,play(0,1)))
 assert.ok(act(g,3,play(0,2)))
 assert.ok(act(g,3,end()))
 assert.equal(actor(g),0)
 assert.equal(view(g,0).ap,1)
 assert.equal(view(g,0).turnDraw,2)
 assert.ok(act(g,0,end()))
 assert.equal(view(g,1).ap,3)
 assert.equal(view(g,1).turnDraw,4)
 assert.ok(act(g,1,end()))
 assert.ok(act(g,2,end()))
 assert.equal(actor(g),-1)
}
for(const first of [1,0]){
 const g=createBattle('duel',[3,4],'random',first)
 const a=view(g,first),b=view(g,1-first)
 assert.equal(actor(g),first)
 assert.equal(a.firstSeat,0)
 assert.equal(b.firstSeat,1)
 assert.equal(a.me.armor,0)
 assert.equal(b.me.armor,1)
 assert.ok(b.me.hand.some(t=>t===1||t===16))
 assert.equal(a.log[0].text,b.log[0].text)
 assert.equal(a.log[0].text,b.opening(b.me))
 reject(g,1-first,end())
 assert.ok(act(g,first,end()))
 assert.equal(actor(g),1-first)
 assert.equal(view(g,1-first).turnDraw,0)
 assert.ok(act(g,1-first,end()))
 assert.equal(actor(g),first)
 assert.equal(view(g,first).turnDraw,2)
 conserve(g)
}
{
 const g=createBattle('duo',[0,1,2,3],null,0)
 g.turn=2;g.round=g.maxRounds
 g.active.hand=[19,20]
 g.players[3].hand=[]
 const v=view(g,2)
 assert.deepEqual(v.targets(0).map(q=>q.i),[1])
 assert.ok(v.reason(1))
 reject(g,2,play(0,3))
 assert.ok(act(g,2,play(0,1)))
 assert.equal(g.players[3].overfit,true)
 assert.ok(act(g,2,end()))
 assert.equal(view(g,3).ap,1)
}
{
 const g=createBattle('duel',[0,1],null,0)
 g.turn=1
 g.active.hand=[5]
 g.active.compute=26
 g.me.hand=[]
 assert.ok(act(g,1,play(0,1)))
 assert.equal(view(g,1).activations[0].seat,0)
 assert.equal(view(g,0).activations[0].seat,1)
 g.settleRounds()
 const v=view(g,1)
 assert.equal(v.over.camp,0)
 assert.equal(v.me.camp,0)
 assert.equal(v.teamName(v.me.camp),'你')
 assert.deepEqual(v.points,[2,0,0])
 assert.ok(v.over.reason.endsWith('5 比 3'))
 assert.ok(v.log.at(-1).text.includes(v.me.name+' 获胜'))
}
console.log('Online seats, private roles and hands, decisions, saves, timing and duel results OK')

// Exercises each generative-media hero from a non-host seat. Independent
// fixtures ensure draw order does not affect the rule under test.
function media(id,hand=[]){
 const g=fixture([1,2,3,id,0],3)
 g.active.hand=hand.slice()
 return g
}
assert.equal(count,28)
{
 {
  const g=media(20)
  reject(g,3,play(SKILL,0,0))
  g.active.hand=[19,26,12]
  assert.deepEqual(view(g,3).options(),[[19],[26],[12]])
  reject(g,3,play(SKILL,0,3))
  assert.ok(act(g,3,play(SKILL,0,1)))
  assert.equal(g.active.hand.length,5)
  assert.deepEqual(g.active.hand.slice(0,4),[19,26,12,26])
  assert.match(view(g,3).recent.info,/H100/)
  assert.ok(!view(g,0).recent.info.includes('H100'))
 }
 {
  const g=media(21),q=g.players[0]
  q.overfit=q.muted=true
  assert.ok(act(g,3,play(SKILL,2)))
  assert.equal(q.hand.length,2)
  assert.ok(!q.muted&&!q.overfit)
  assert.deepEqual(g.bin,[19])
  assert.equal(g.active.hand.length,0)
 }
 for(const [mode,expected] of [['文',0],['图',12],['音',1],['',null]]){
  const g=media(22),q=g.players[4]
  q.last=cards.find(c=>c.mode===mode)?.id??null
  assert.equal(view(g,3).players[1].last,q.last)
  assert.ok(act(g,3,play(SKILL,1)))
  assert.equal(g.active.hand.length,2)
  if(mode)assert.equal(g.active.hand[0],expected)
 }
 {
  const image=cards.find(c=>c.mode==='图').id
  const g=media(23,[image])
  reject(g,3,play(SKILL,0))
  g.active.hand.push(image,0)
  g.active.boost=true
  reject(g,3,play(SKILL,0))
  g.active.boost=false
  assert.ok(act(g,3,play(SKILL,0)))
  assert.ok(g.active.boost)
  assert.equal(g.ap,3)
  assert.deepEqual(g.active.hand,[image,image,0])
  assert.ok(act(g,3,play(2,1)))
  assert.equal(g.players[4].stats.hurt,2)
 }
 for(const last of [null,0,5,3,13]){
  const g=media(24)
  g.players[4].last=last
  assert.ok(act(g,3,play(SKILL,1)))
  assert.equal(g.active.hand[0],[0,5].includes(last)?5:0)
  assert.equal(g.active.hand.length,2)
 }
 {
  const g=media(25)
  assert.ok(act(g,3,play(SKILL,0)))
  assert.deepEqual(g.active.hand,[1,7])
 }
 {
  const g=media(26,[0])
  reject(g,3,play(SKILL,0))
  assert.ok(act(g,3,play(0,1)))
  assert.ok(act(g,3,play(SKILL,0)))
  assert.equal(g.ap,2)
  assert.deepEqual(g.active.hand,[0])
  const p=g.active
  assert.ok(act(g,3,end()))
  assert.equal(p.previous,null)
 }
 {
  const g=media(27),q=g.players[4]
  q.hand=[24]
  assert.ok(act(g,3,play(SKILL,1)))
  assert.deepEqual(g.bin,[24])
  assert.equal(q.hand.length,0)
  assert.ok(q.muted)
  assert.ok(!g.targets(SKILL).includes(q))
  q.hand=[0]
  assert.ok(act(g,3,end()))
  assert.ok(act(g,4,play(0,4)))
  assert.equal(g.players[3].stats.hurt,0)
  assert.ok(!q.muted)
 }
 console.log('Eight generative-media skills OK')
}

// Make a choice from a serialized client snapshot only. The test never runs
// play/react/end on that model: it sends the same command as a real client.
function decide(v){
 let cmd
 const capture=action=>{cmd=action;return true}
 v.play=(...args)=>capture(play(...args))
 v.react=(...args)=>capture(react(...args))
 v.end=drops=>capture(end(drops))
 assert.equal(autoMove(v),true)
 return JSON.parse(JSON.stringify(cmd))
}

function checkView(g,seat){
 const v=view(g,seat),me=g.players[seat]
 const rel=i=>relative(g,seat,i)
 const camp=i=>g.mode==='duel'&&seat===1&&i!==-1?1-i:i
 assert.equal(v.me.i,0)
 assert.equal(v.me.id,me.id)
 assert.equal(v.active.id,g.active.id)
 assert.equal(v.firstSeat,rel(g.firstSeat))
 assert.ok(v.log[0].text.includes(g.players[g.firstSeat].name+' 先出牌'))
 assert.equal(v.turn,rel(g.turn))
 assert.equal(v.deck.remaining(),g.deck.remaining())
 assert.equal(v.bin.length,g.bin.length)
 assert.ok(v.seen instanceof Set&&v.seen.has(me.id))
 assert.deepEqual(v.activations.map(e=>e.seat),g.activations.map(e=>rel(e.seat)))
 assert.equal(v.log.length,1+g.log.filter(e=>e.viewer===undefined||e.viewer===seat).length)
 if(g.recent){
  assert.equal(v.recent.source,rel(g.recent.source))
  assert.equal(v.recent.target,rel(g.recent.target))
  assert.equal(v.recent.id,g.recent.id)
 }
 for(const p of g.players){
  const q=v.players[rel(p.i)]
  assert.equal(v.order(q),g.order(p))
  assert.equal(q.id,p.id)
  assert.equal(v.knows(v.me,q),g.knows(me,p))
  assert.equal(q.camp,g.knows(me,p)?camp(p.camp):null)
  assert.equal(q.hand.length,p.hand.length)
  assert.deepEqual(v.equipment(q),g.equipment(p))
  assert.deepEqual(q.stats,p.stats)
  if(p!==me)assert.ok(q.hand.every(t=>t===null))
  else assert.deepEqual(q.hand,p.hand)
 }
 if(g.over){
  assert.equal(actor(v),-1)
  assert.equal(v.over.camp,camp(g.over.camp))
  assert.equal(g.over.camp===me.camp,v.over.camp===v.me.camp)
 }else{
  assert.equal(actor(v),rel(actor(g)))
  if(g.pending){
   if(actor(g)===seat){
    assert.equal(v.pending.kind,g.pending.kind)
    assert.equal(v.waiting,null)
   }else{
    assert.equal(v.pending,null)
    assert.deepEqual(v.waiting,{seat:rel(actor(g)),kind:g.pending.kind,target:rel(g.pending.target)})
    assert.ok(v.reason(SKILL))
   }
  }else if(g.turn===seat){
   for(const index of [SKILL,...me.hand.keys()]){
    assert.equal(v.reason(index),g.reason(index))
    if(g.reason(index))continue
    const targets=g.targets(index).map(p=>rel(p.i)).sort()
    assert.deepEqual(v.targets(index).map(p=>p.i).sort(),targets)
    if(index===SKILL)assert.deepEqual(v.options(),g.options())
   }
  }
 }
 return v
}
const kinds=new Set(),skills=new Set(),played=new Set()
for(const [mode,n] of [['identity',5],['duo',4],['duel',2]]){
 let commands=0,bots=0,saves=0
 const starts=Array(n).fill(0)
 const games=100
 for(let sample=0;sample<games;sample++){
  const humans=2+sample%(n-1)
  const heroes=Array.from({length:humans},(_,i)=>(i+sample)%count)
  const g=createBattle(mode,heroes,sample%2?'random':null)
  starts[g.firstSeat]++
  assert.equal(actor(g),g.firstSeat)
  if(mode==='identity')assert.equal(g.active,g.lord)
  assert.equal(g.players.length,n)
  assert.equal(new Set(g.players.map(p=>p.id)).size,n)
  assert.deepEqual(g.players.slice(0,humans).map(p=>p.id),heroes)
  for(let seat=0;seat<n;seat++)checkView(g,seat)
  let steps=0
  while(!g.over){
   assert.ok(++steps<500)
   const i=actor(g)
   assert.ok(i>=0&&i<n)
   if(g.pending){
    kinds.add(g.pending.kind)
    if(g.pending.kind==='save')saves++
   }else assert.ok(g.active.hp>0)
   if(steps%11===0){
    conserve(g)
    checkView(g,(i+1)%n)
   }
   if(i>=humans||steps%9===0){
    // Includes intermittent disconnections, even during a response.
    assert.equal(stepBot(g),true)
    bots++
   }else{
    const v=checkView(g,i)
    const cmd=decide(v)
    assert.equal(act(g,i,cmd),true,JSON.stringify({mode,i,cmd}))
    commands++
   }
   assert.ok(g.ap>=0)
  }
  conserve(g)
  assert.equal(actor(g),-1)
  assert.equal(stepBot(g),false)
  reject(g,0,end())
  assert.equal(g.pending,null)
  assert.equal(g.incoming.length,0)
  for(let seat=0;seat<n;seat++){
   const v=checkView(g,seat)
   if(v.me.stats.skills)skills.add(v.me.id)
  }
  for(const fact of g.seen)if(fact>=count)played.add(fact-count)
  const sum=key=>g.players.reduce((total,p)=>total+p.stats[key],0)
  assert.equal(sum('damage'),sum('hurt'))
  assert.equal(sum('hurt')-sum('heals'),g.players.reduce((lost,p)=>lost+p.max-p.hp,0))
 }
 assert.ok(starts.every(Boolean))
 console.log(mode,games,'network simulations OK',{commands,bots,saves,starts})
}
assert.deepEqual([...kinds].sort(),['deny','duel','guard','save'])
assert.equal(skills.size,count)
assert.equal(played.size,cards.length)
console.log(skills.size,'heroes,',played.size,'card types, all responses and physical card counts OK')
