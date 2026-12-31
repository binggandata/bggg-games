// The server alone holds a full Battle. Clients receive a rotating, private
// projection of the table and submit decisions in their own seat coordinates.
import {Battle,SKILL} from './engine.js'
import {autoMove} from './bot.js'
import {world} from './catalog.js'

const size={identity:5,duo:4,duel:2}
const indexIn=(i,n)=>Number.isInteger(i)&&i>=0&&i<n
const rotate=(n,seat)=>i=>(i+n-seat)%n

export function createBattle(mode,heroes,loadout=null,firstSeat=null){
 if(typeof mode!=='string'||!Object.hasOwn(size,mode)||!Array.isArray(heroes)||
    heroes.length<2||heroes.length>size[mode]||new Set(heroes).size!==heroes.length||
    !Array.from(heroes).every(id=>indexIn(id,world.heroes.length)))throw new RangeError('无效的模式或联机阵容')
 if(loadout!==null&&loadout!=='random')throw new RangeError('无效的联机起始装备')
 return new Battle(heroes[0],mode,null,loadout,heroes,firstSeat)
}

export function actor(g){
 if(g.over)return -1
 return g.pending?.seat??g.pending?.target??g.waiting?.seat??g.turn
}

// A counterattack can eliminate a player during their own turn. Nobody
// should have to send an end command on behalf of an eliminated seat.
function advance(g,ok){
 if(ok&&!g.over&&!g.pending&&!g.active.hp)g.end()
 return ok
}

function respond(g,p,{block,choice}){
 if(typeof block!=='boolean')return false
 if(choice!=null){
  if(!block||!indexIn(choice,p.hand.length))return false
  const answers={save:[2],deny:[12],duel:[0,5],guard:g.pending.answers}
  if(!answers[g.pending.kind]?.includes(p.hand[choice]))return false
 }
 return g.react(block,choice??undefined)
}

export function act(g,seat,cmd){
 if(!indexIn(seat,g.players.length)||actor(g)!==seat||!cmd||typeof cmd!=='object'||Array.isArray(cmd))return false
 const p=g.players[seat]
 if(g.pending)return cmd.kind==='react'&&advance(g,respond(g,p,cmd))
 if(cmd.kind==='end'){
  const drops=cmd.drops===undefined?[]:cmd.drops
  if(!Array.isArray(drops)||drops.length>p.hand.length)return false
  return g.end([...drops])
 }
 if(cmd.kind!=='play')return false
 const {index,target}=cmd,option=cmd.option??0
 if(index!==SKILL&&!indexIn(index,p.hand.length)||!indexIn(target,g.players.length))return false
 const physical=(target+seat)%g.players.length
 // Do not pass malformed or out-of-range choices into skill or card logic.
 const choices=index===SKILL?g.options().length:p.hand[index]===15?g.equipment(g.players[physical]).length:0
 if(!indexIn(option,Math.max(1,choices)))return false
 return advance(g,g.play(index,physical,option))
}

export function stepBot(g){
 return advance(g,autoMove(g))
}

// Whitelist public fields, even for an eliminated player or at game over.
// In particular, do not spread server player records into the wire format.
function playerView(g,p,viewer,relative,camp){
 const own=p===viewer
 const {hp,max,lord,armor,ready,boost,lost,muted,score,bonus,desc,loadout,
  sandbox,activation,compute,link,storage,sparse,bow,overfit,cache,
  computeUsed,storageUsed,linkUsed,reward,quant}=p
 return {
  ...world.heroes[p.id],desc,i:relative(p.i),mode:g.mode,
  camp:g.knows(viewer,p)?camp(p.camp):null,lord,hp,max,armor,ready,boost,lost,muted,score,bonus,
  sandbox,activation,compute,link,storage,sparse,bow,overfit,cache,loadout,
  computeUsed,storageUsed,linkUsed,reward,quant,stats:{...p.stats},
  hand:own?p.hand.slice():Array(p.hand.length).fill(null),
  known:own?p.known.map(relative):[relative(p.i)],
  hits:p.hits.map(relative),marked:own&&p.camp===2?p.marked.slice():[],
  previous:own?p.previous:null,
  // These three target previews depend on the latest public play.
  last:own||['echo','style','camera'].includes(viewer.effect)?p.last:null
 }
}

function actionView(recent,seat,relative){
 if(!recent)return null
 const {source,target,id,name,kind,targets}=recent
 let info=recent.info
 for(const part of recent.privateInfo||[]){
  if(part.seats.includes(seat))info=info.replace(part.shown,part.secret)
 }
 const view={source:relative(source),target:relative(target),id,name,info,kind}
 if(targets)view.targets=targets.map(relative)
 return view
}

function responseView(g,seat,relative){
 if(!g.pending)return {pending:null,waiting:null}
 const {source,target,kind,answers,loss,id}=g.pending
 if(actor(g)!==seat)return {pending:null,waiting:{seat:relative(actor(g)),target:relative(target),kind}}
 const pending={kind,source:relative(source),target:relative(target)}
 if(kind==='save')pending.seat=0
 if(id!==undefined)pending.id=id
 if(answers)Object.assign(pending,{answers:answers.slice(),loss})
 return {pending,waiting:null}
}

export function snapshot(g,seat){
 const n=g.players.length
 if(!indexIn(seat,n))throw new RangeError('无效的席位')
 const viewer=g.players[seat],relative=rotate(n,seat)
 // Only duel uses viewer-relative camp labels ("你" / "对手").
 const flip=g.mode==='duel'&&seat===1
 const camp=c=>flip&&(c===0||c===1)?1-c:c
 const scoreText=text=>flip?text.replace(/(\d+) 比 (\d+)/,'$2 比 $1'):text
 const points=g.points.map((_,i)=>g.openTeams||g.over?g.points[camp(i)]:null)
 const players=Array.from({length:n},(_,i)=>playerView(g,g.players[(i+seat)%n],viewer,relative,camp))
 const log=[{round:1,text:g.opening(viewer)}]
 for(const event of g.log){
  if(event.viewer!==undefined&&event.viewer!==seat)continue
  const entry={round:event.round,text:scoreText(event.text)}
  if(event.fact!==undefined)entry.fact=event.fact
  log.push(entry)
 }
 const bin=Array(g.bin.length).fill(null)
 if(g.turn===seat&&!g.pending&&!g.over&&viewer.effect==='retrieve'&&!g.reason(SKILL)){
  for(let i=Math.max(0,bin.length-3);i<bin.length;i++)bin[i]=g.bin[i]
 }
 const insight=g.turn===seat?Array.from(g.insight,([i,hand])=>[relative(i),hand.slice()]):[]
 return {
  mode:g.mode,online:true,loadout:g.loadout,firstSeat:relative(g.firstSeat),
  maxRounds:g.maxRounds,round:g.round,turn:relative(g.turn),turnDraw:g.turnDraw,
  over:g.over?{camp:camp(g.over.camp),reason:scoreText(g.over.reason)}:null,
  ...responseView(g,seat,relative),recent:actionView(g.recent,seat,relative),
  players,points,ap:g.ap,moves:g.moves,log,bin,insight,deck:g.deck.remaining(),
  activations:g.activations.map(({seat,id,info})=>({seat:relative(seat),id,info})),
  seen:[...new Set([viewer.id,...g.seen])]
 }
}

// A viewer has no access to another actor's cards. Don't run skill
// eligibility checks against redacted hands, or resolve actions locally.
class ClientBattle extends Battle {
 reason(index){return this.turn?'等待其他玩家行动':super.reason(index)}
 options(){return this.turn?[]:super.options()}
 targets(index){return this.turn?[]:super.targets(index)}
 play(){return false}
 end(){return false}
 react(){return false}
}

// No deck order, private response queue, other hands or unrevealed
// identities are needed to rebuild the read-side Battle interface.
export function hydrate(view){
 return Object.assign(Object.create(ClientBattle.prototype),view,{
  world,deck:{remaining:()=>view.deck},seen:new Set(view.seen),
  insight:new Map(view.insight),fallen:new Set()
 })
}
