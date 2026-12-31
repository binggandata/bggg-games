import Deck from 'card-deck'
import {world,cards,skillTarget,titleOf,modes,hardware} from './catalog.js'
import {resolveExtra} from './extra.js'

const shuffled = list=>new Deck(list).shuffle().draw(list.length)
const cardFact = id=>world.heroes.length+id
// These cards stay on the table until removed, triggered, replaced or defeated.
const slots={sandbox:22,activation:23,sparse:21,bow:10,overfit:19,cache:20}
const equipment=['sandbox','activation','compute','link','storage','sparse','bow']
const slotKeys=[...equipment,'overfit','cache']
const slotOf=id=>cards[id]?.slot||slotKeys.find(key=>slots[key]===id)
const cardAt=(p,key)=>slots[key]??p[key]
export const inPlay=p=>slotKeys.filter(key=>p[key]).map(key=>cardAt(p,key))
const canDeny=id=>[4,7,9,11,15,19,24].includes(id)
const publicSkills={
 seek:'查最高费手牌，摸 2 张牌',
 enrich:'查最高费手牌，按其手牌补攻防',
 cite:'查最高费手牌，封一次技能，摸 1 张'
}
export const SKILL = -1
export class Battle {
 // A fixed companion sits opposite you in duo, or faces you as the rival in duel.
 constructor(hero,mode='identity',companion=null,loadout=null,seats=null,firstSeat=null) {
  if(!Object.hasOwn(modes,mode)||!Number.isInteger(hero)||!world.heroes[hero])throw new RangeError('无效的模式或角色')
  if(loadout!==null&&loadout!=='random'&&!hardware.includes(loadout))throw new RangeError('无效的起始装备')
  const layout=mode==='identity'?[0,1,2,2,3]:mode==='duo'?[1,2,1,2]:[1,2]
  if(firstSeat!==null&&(!Number.isInteger(firstSeat)||firstSeat<0||firstSeat>=layout.length))throw new RangeError('无效的先手席位')
  this.world=world
  this.mode=mode
  this.online=seats!==null
  this.loadout=loadout
  this.maxRounds=modes[mode].rounds
  this.round=1
  this.over=null
  this.pending=null
  this.incoming=[]
  this.turnDraw=0
  this.insight=new Map()
  this.log=[]
  this.activations=[]
  this.bin=[]
  this.moves=0
  this.seen=new Set([hero])
  this.recent=null
  this.points=[0,0,0]
  // Seating is stable. Open teams draw lots, while the public commander
  // starts an identity match. A scripted opener never changes the roles.
  if(firstSeat===null&&this.openTeams)firstSeat=Math.floor(Math.random()*layout.length)
  this.deck=new Deck(cards.flatMap(c=>Array(c.n).fill(c.id))).shuffle()
  const roles=this.openTeams?layout:shuffled(layout)
  this.firstSeat=firstSeat??roles.indexOf(0)
  this.turn=this.firstSeat
  const chosen=seats||[hero]
  const others=shuffled(world.heroes.map(h=>h.id).filter(i=>!chosen.includes(i)))
  if(this.openTeams&&others.includes(companion)){
   others.splice(others.indexOf(companion),1)
   others.splice(mode==='duo'?1:0,0,companion)
  }
  const lineup=[...chosen,...others.slice(0,roles.length-chosen.length)]
  // Reserve equipment before dealing any hands. The chosen card and random
  // equipment are removed from the same shuffled deck as all other cards.
  const initial=lineup.map((_,i)=>loadout===null?null:
   this.deck.drawWhere(t=>(i||loadout==='random')?!!cards[t].slot:t===loadout))
  // Searching from the top for starting devices leaves the first seats with
  // almost no hardware. Randomize the remaining physical cards before dealing.
  if(loadout!==null)this.deck.shuffle()
  this.players=lineup.map((id,i)=>{
   const h=this.world.heroes[id]
   const lord=roles[i]===0,hp=h.hp+2*Number(lord)+Number(mode==='duel')
   const p={...h,i,mode,lord,hp,max:hp,camp:Math.max(0,roles[i]-1),bow:false,marked:[],hand:[],armor:0,ready:1,boost:false,lost:0,muted:false,score:0,known:[i],hits:[],bonus:0,last:null,previous:null}
   for(const key of slotKeys)p[key]=slots[key]?false:null
   p.loadout=initial[i]
   if(p.loadout!==null)p[slotOf(p.loadout)]=p.loadout
   p.computeUsed=false;p.storageUsed=false;p.linkUsed=false
   p.reward=false
   p.quant=false
   p.stats={damage:0,hurt:0,heals:0,skills:0,plays:0}
   if(this.openTeams&&roles[i]!==roles[this.firstSeat])p.armor=1
   if(this.openTeams&&publicSkills[h.effect])p.desc=publicSkills[h.effect]
   this.draw(p,5)
   if(!p.hand.some(t=>[0,5,9].includes(t))){this.deck.addToBottom(p.hand.pop());this.supply(p,0)}
   if(mode==='duel'&&i!==this.firstSeat&&!p.hand.some(t=>t===1||t===16)){
    // Keep the opening attack guarantee when compensating the second seat.
    const k=p.hand.findIndex(t=>![0,5,9].includes(t))
    this.deck.addToBottom(p.hand.splice(k,1))
    this.supply(p,1)
   }
   p.hand=new Deck(p.hand).shuffle().draw(5)
   return p
  })
  this.ap=2
  if(this.online){
   // Online openings and the viewer's first knowledge card are personalized.
   this.seen.clear()
  }else this.note(this.opening(this.me))
  for(const p of this.players)if(p.loadout!==null){
   this.seen.add(cardFact(p.loadout))
   this.note(p.name+' 起手装备「'+world.cards[p.loadout]+'」。',cardFact(p.loadout))
  }
 }
 get openTeams(){return this.mode!=='identity'}
 opening(viewer){
  const lead=this.players[this.firstSeat]
  const first=lead.name+' 先出牌。'
  if(this.mode==='duel')return first+'双方体力上限 +1。'+this.players[1-lead.i].name+' 后手，起始护甲 +1，起手至少有一张事实核查或反向传播。'
  if(this.mode==='duo')return first+'你与对座的 '+this.players[(viewer.i+2)%4].name+' 同属'+titleOf(viewer)+'。'+this.teamName(1-lead.camp)+'后手，每人起始护甲 +1。'
  return this.lord.name+' 亮明主帅身份。你是'+titleOf(viewer)+'。'+first
 }
 teamName(camp){return camp===-1?'平局':modes[this.mode].teams[camp]}
 describe(id){
  if(this.openTeams&&id===7)return '查最高费手牌，摸 1 张牌'
  if(this.openTeams&&id===10)return '换长弓，射程 2 并摸 1 张'
  return cards[id]?.desc
 }
 get active(){return this.players[this.turn]}
 get me(){return this.players[0]}
 get lord(){return this.players.find(p=>p.lord)}
 get limit(){return this.handLimit()}
 handLimit(p=this.active){return Math.min(5,Math.max(3,p.hp+1))+p.bonus+(p.storage===29?2:0)}
 distance(p,q){
  const live=this.living
  const d=Math.abs(live.indexOf(p)-live.indexOf(q))
  return Math.min(d,live.length-d)
 }
 get living(){return this.players.filter(p=>p.hp>0)}
 // The client can rotate seats for display, but turn order still starts at
 // the original first seat. This matters for delayed cards in the last round.
 order(p){return (p.i+this.players.length-this.firstSeat)%this.players.length}
 // A target who already acted is only reachable for a skill lock next round.
 sealUntil(q){
  const nextTurn=this.round+Number(this.order(q)<this.order(this.active))
  return q.ready<=nextTurn&&nextTurn<=this.maxRounds?nextTurn+1:0
 }
 cost(id,p=this.active){
  if(id===SKILL)return 0
  const discount=p.compute===26&&!p.computeUsed&&(id===5||id===13)
  return Math.max(0,cards[id].cost-Number(p.quant)-Number(discount))
 }
 equipment(p){return equipment.filter(key=>p[key]).map(key=>cardAt(p,key))}
 group(id){
  const p=this.active
  // Freeze the target order before resolving any hit or revealing a role.
  const around=[...this.players.slice(p.i),...this.players.slice(0,p.i)]
  return around.filter(q=>{
   if(!q.hp)return false
   const ally=this.knows(p,q)&&p.camp===q.camp
   return id===14?ally:id===13&&!ally&&p!==q&&q.lost<2
  })
 }
 detach(p,key){
  if(!p[key])return
  this.bin.push(cardAt(p,key))
  p[key]=slots[key]?false:null
 }
 attach(p,id){
  // Only invoked while the played card is still on top of the discard pile.
  if(this.bin.pop()!==id)throw new Error('场上牌与弃牌不一致')
  if(id===10)this.detach(p,'sparse')
  if(id===21)this.detach(p,'bow')
  const key=slotOf(id)
  if(cards[id].slot)this.detach(p,key)
  p[key]=cards[id].slot?id:true
 }
 trigger(p,key,info){
  const id=p[key]
  p[key+'Used']=true
  this.activations.push({seat:p.i,id,info})
  this.note(p.name+' 的「'+world.cards[id]+'」生效，'+info+'。',cardFact(id))
 }
 useCompute(p,id){
  if(p.computeUsed)return
  const kind=cards[id].kind
  if(p.compute===25&&kind==='谋略'){
   this.ap++
   this.trigger(p,'compute','返还 1 点算力')
  }else if(p.compute===26&&(id===5||id===13)){
   this.trigger(p,'compute','消耗减少 1 点算力')
  }else if(p.compute===28&&(kind==='侦察'||kind==='强化')){
   this.draw(p)
   this.trigger(p,'compute','额外摸 1 张')
  }
 }
 note(text,fact){this.log.push({round:this.round,text,fact})}
 privateNote(p,text,fact){
  if(this.online)this.log.push({round:this.round,text,fact,viewer:p.i})
  else if(!p.i)this.note(text,fact)
 }
 // Online recent.info is public by default. Only the specified viewers
 // receive private fragments, without losing later public status suffixes.
 privateText(viewers,secret,shown){
  if(!this.online)return viewers.includes(this.me)?secret:shown
  this.recent.privateInfo??=[]
  this.recent.privateInfo.push({seats:viewers.map(p=>p.i),secret,shown})
  return shown
 }
 draw(p,n=1){
  for(let i=0;i<n;i++){
   if(!this.deck.remaining()&&this.bin.length)this.deck.cards(this.bin.splice(0)).shuffle()
   const id=this.deck.draw()
   if(id!==undefined)p.hand.push(id)
  }
 }
 supply(p,type){
  const card=this.deck.drawWhere(t=>type===t)
  if(card===undefined){const k=this.bin.indexOf(type);if(k===-1){this.draw(p);this.note("所需牌已用完，改为摸 1 张。");return}this.bin.splice(k,1)}
  p.hand.push(type)
 }
 knows(p,q){return this.openTeams||this.over!==null||q.lord||q.hp<=0&&(this.pending??this.waiting)?.target!==q.i||p.known.includes(q.i)}
 learn(p,q){
  // Friendly fire can take a player to zero before the online rescue
  // window is opened. Preserve the two allies' knowledge if they survive.
  if(this.online?this.openTeams||q.lord||p.known.includes(q.i):this.knows(p,q))return
  p.known.push(q.i)
  this.privateNote(p,'你查明了 '+q.name+' 的身份 · '+titleOf(q))
 }
 category(index){
  return index===SKILL?skillTarget[this.active.effect]:cards[this.active.hand[index]]?.target
 }
 options(){
  const p=this.active
  if(p.effect==='agent')return [[7],[3],[2]]
  if(p.effect==='mix')return [[0,1],[0,2],[1,2]]
  if(p.effect==='protect'||p.effect==='sameface')return p.hand.map(id=>[id])
  if(p.effect==='retrieve')return this.bin.slice(-3).reverse().map(id=>[id])
  if(p.effect==='sculpt')return p.hand.filter(id=>cards[id].mode==='图').map(id=>[id])
  if(p.effect==='paint')return [[4],[10],[12]]
  return []
 }
 // The same legality check drives UI highlights, bot policy and actual play.
 reason(index){
  const p=this.active, skill=index===SKILL, id=p.hand[index], c=cards[id]
  if(this.over!==null||this.pending||this.waiting||p.hp<=0)return '等待结算'
  if(!skill&&(!Number.isInteger(index)||!c))return '此牌已打出'
  if(skill&&p.ready>this.round)return '第 '+p.ready+' 轮技能就绪'
  if(!skill&&c.target==='react')return id===12?'可响应指向你的谋略、侦察或过拟合':id===16?'受击时减伤 1，存活后回击 1 点':'受击时可打出，抵消 1 点伤害'
  if(c?.kind==='装备'&&this.equipment(p).includes(id))return '已装备'+world.cards[id]
  if(!skill&&this.cost(id)>this.ap)return this.world.energy+'不足'
  if(id===13&&!this.group(id).length)return '没有可群攻的目标'
  if(id===17&&p.reward)return '已有奖励，造成伤害后再用'
  if(id===18&&p.quant)return '已量化，先使用一张付费牌'
  if((skill&&['twin','compact','fusion'].includes(p.effect)||id===6)&&p.boost)return '已有强化，先打出一张攻击牌'
  if(skill&&p.effect==='twin'&&new Set(p.hand.map(t=>cards[t].mode)).size<2)return '手牌需要文、图、音中的至少两种标记'
  if(skill&&p.effect==='protect'&&!p.hand.length)return '需要一张可改写的手牌'
  if(skill&&p.effect==='sameface'&&!p.hand.length)return '需要一张可复制的手牌'
  if(skill&&p.effect==='fusion'&&p.hand.filter(t=>cards[t].mode==='图').length<2)return '需要至少两张带「图」标记的手牌'
  if(skill&&p.effect==='extend'&&p.previous===null)return '先在本回合打出一张手牌'
  if(skill&&p.effect==='retrieve'&&!this.bin.length)return '暂无弃牌，先打一张试试'
  if(skill&&p.effect==='sculpt'&&p.armor>=2)return '护甲已满'
  if(skill&&p.effect==='sculpt'&&!this.options().length)return '需要一张带「图」标记的手牌'
  if(skill&&p.effect==='compact'&&p.hand.length>3)return '先将手牌用到 3 张或更少'
  if(skill&&p.effect==='clinic'&&!this.targets(index).length)return '没有可治疗的受伤角色'
  if((id===0||id===5)&&!this.targets(index).length)return '射程内无可攻击目标，请检查限流和距离'
  if(!this.targets(index).length)return '没有符合条件的目标'
  return ''
 }
 targets(index){
  const p=this.active, type=this.category(index), id=p.hand[index]
  if(type==='self')return [p]
  return this.living.filter(q=>{
   if(type==='react'||!type)return false
   if(type!=='any'&&p===q)return false
   if(this.openTeams&&(type==='any')!==(p.camp===q.camp))return false
   if((id===0||id===5)&&q.lost>=2)return false
   if(id===0&&this.distance(p,q)>(p.bow?2:1))return false
   if(id===9&&(q.lost>=2||p.lost>=2))return false
   if((id===4||id===11||id===24)&&!q.hand.length)return false
   if(id===15&&!q.hand.length&&!equipment.some(key=>q[key]))return false
   if((id===19||id===20)&&(q[slotOf(id)]||(this.round===this.maxRounds&&this.order(q)<=this.order(p))))return false
   if(id===2&&q.hp===q.max)return false
   if(index===SKILL&&p.effect==='interrupt'&&q.muted)return false
   if(index===SKILL&&p.effect==='motion'&&q.muted&&!q.hand.length)return false
   if(index===SKILL&&p.effect==='clinic'&&q.hp===q.max)return false
   if(index===SKILL&&p.effect==='operate'&&!q.hand.length&&!q.armor)return false
   if(id===8&&q.armor>=2)return false
   return true
  })
 }
 remove(p,index){
  const [id]=p.hand.splice(index,1)
  this.insight.delete(p.i)
  this.bin.push(id)
  return id
 }
 // Track public plays and responses but never discarded hand contents.
 useCard(p,index){
  p.last=this.remove(p,index)
  p.stats.plays++
  this.seen.add(cardFact(p.last))
  if(p.link===32&&!p.linkUsed&&[1,12,16].includes(p.last)){
   this.draw(p)
   this.trigger(p,'link','响应后摸 1 张')
  }
  return p.last
 }
 play(index,target,option=0){
  if(this.reason(index))return false
  const q=this.players[target],p=this.active
  if(!Number.isInteger(target)||!this.targets(index).includes(q))return false
  const skill=index===SKILL, id=skill?SKILL:p.hand[index]
  const opts=skill?this.options():[]
  if(opts.length&&(!Number.isInteger(option)||!opts[option]))return false
  if(id===15&&(!Number.isInteger(option)||option<0||option>=Math.max(1,this.equipment(q).length)))return false
  const fact=skill?p.id:cardFact(id)
  const name=skill?p.skill:this.world.cards[id]
  this.activations=[]
  this.moves++
  this.recent={source:p.i,target:q.i,id,name,info:'',kind:'magic'}
  this.note(p.name+(q===p?'':' 对 '+q.name)+(skill?' 发动':' 打出')+'「'+name+'」',fact)
  if(skill){p.ready=this.round+2;this.seen.add(fact);p.stats.skills++}
  else {
   this.ap-=this.cost(id)
   if(cards[id].cost)p.quant=false
   p.previous=this.useCard(p,index)
   this.useCompute(p,id)
  }
  if(canDeny(id)&&q.sandbox){
   this.detach(q,'sandbox')
   this.note(q.name+' 的「安全沙箱」挡下「'+name+'」并消耗。',cardFact(22))
   Object.assign(this.recent,{kind:'defend',info:'安全沙箱 · 已抵消'})
  }else if(canDeny(id)&&q.hand.includes(12)){
   this.pending={kind:'deny',target:q.i,source:p.i,id,option}
   if(q.i&&!this.online)this.react(true)
   else Object.assign(this.recent,{info:'可以打出拒答',kind:'warn'})
  }else this.resolve(p,q,id,option,opts)
  if(skill&&p.activation){
   this.ap++;this.draw(p)
   this.note(p.name+' 触发「激活函数」，算力 +1，摸 1 张。',cardFact(23))
   this.recent.info+=' · 激活 +1 算力'
  }
  if(skill&&p.link===31&&!p.linkUsed){
   const ally=this.group(14).filter(r=>r!==p).sort((a,b)=>a.hand.length-b.hand.length)[0]
   this.draw(p)
   if(ally)this.draw(ally)
   this.trigger(p,'link',ally?'与 '+ally.name+' 各摸 1 张':'摸 1 张')
  }
  return true
 }
 resolve(p,q,id,option,opts){
  const skill=id===SKILL
  const fx=(info,kind='magic')=>Object.assign(this.recent,{info,kind})
  const armor=n=>{const prev=q.armor;q.armor=Math.min(2,prev+n);fx('护甲 +'+(q.armor-prev),'defend')}
  const heal=n=>{
   const restored=Math.min(n,q.max-q.hp)
   q.hp+=restored
   p.stats.heals+=restored
   fx('体力 +'+restored,'heal')
  }
  const copy=()=>{
   const t=q.hand[Math.floor(Math.random()*q.hand.length)]
   this.supply(p,t)
   fx(this.privateText([p],'学到 '+this.world.cards[p.hand.at(-1)],'习得 1 张牌'))
  }
  const scan=()=>{
   if(!this.openTeams){
    this.learn(p,q)
    fx(this.privateText([p],q.name+' · '+titleOf(q),'已查明身份'),'scan')
   }else {
    const best=q.hand.reduce((a,b)=>a===null||cards[b].cost>cards[a].cost?b:a,null)
    this.insight.set(q.i,best===null?[]:[best])
    const info=best===null?'没有手牌':'最高费 · '+world.cards[best]
    this.privateNote(p,'你查验了 '+q.name+' 的手牌，'+info+'。',best===null?undefined:cardFact(best))
    fx(this.privateText([p],info,'已查验手牌'),'scan')
   }
  }
  const gainAndDraw=(type,verb)=>{
   this.supply(p,type)
   const gained=p.hand.at(-1)
   this.draw(p)
   fx(this.privateText([p],verb+world.cards[gained],'获得 1 张')+' · 摸 1 张')
  }
  if(skill&&p.id>=20&&resolveExtra(this,p,q,option))return true
  switch(skill?p.effect:id){
   case 0:case 5:{
    const raw=(id===0?1:2)+Number(p.boost)-Number(p.muted)
    if(p.muted)this.note(p.name+" 被插话打断，伤害 −1。")
    p.muted=false
    p.boost=false
    this.incoming.push({source:p.i,target:q.i,id,raw,pierce:id===0&&p.sparse?1:0})
    this.resolveHits()
    break
   }
   case 2:heal(1);break
   case 3:this.draw(p,3);fx('摸 3 张牌');break
   case 4:copy();break
   case 6:case 'twin':p.boost=true;if(skill)this.draw(p);fx('下次攻击 +1'+(skill?' · 摸 1 张':''));break
   case 7:scan();this.draw(p);break
   case 8:armor(1);break
   case 9:this.duel(p,q);break
   case 10:
    this.attach(p,id)
    if(this.openTeams)this.draw(p)
    fx('长弓 · 射程 2'+(this.openTeams?' · 摸 1 张':''));break
   case 11:{
    const n=Math.min(2,q.hand.length)
    for(let k=0;k<n;k++)this.remove(q,Math.floor(Math.random()*q.hand.length))
    fx('手牌 −'+n);break
   }
   case 13:{
    const targets=this.group(id).map(r=>r.i)
    this.recent.targets=targets
    for(const target of targets)this.incoming.push({source:p.i,target,id,raw:1,pierce:0})
    this.resolveHits();break
   }
   case 14:{
    const team=this.group(id)
    this.recent.targets=team.map(r=>r.i)
    for(const r of team){
     r.armor=Math.min(2,r.armor+1)
     this.draw(r)
    }
    fx(team.length+' 人补牌 · 护甲上限 2','defend');break
   }
   case 15:{
    const removed=this.equipment(q)[option]
    if(removed!==undefined){
     const key=slotOf(removed)
     this.detach(q,key)
     fx('拆除'+world.cards[removed])
     this.note(q.name+' 失去「'+world.cards[removed]+'」。',cardFact(removed))
    }else{
     this.remove(q,Math.floor(Math.random()*q.hand.length))
     fx('手牌 −1')
    }
    break
   }
   case 17:p.reward=true;fx('下次造成伤害摸 2 张');break
   case 18:p.quant=true;this.draw(p);fx('摸 1 张 · 下张付费牌减 1 费');break
   case 19:this.attach(q,id);fx('下回合算力 −1');break
   case 20:this.attach(q,id);fx('下回合算力 +1 · 多摸 2 张');break
   case 21:this.attach(p,id);fx('短刃 · 幻觉无视 1 甲');break
   case 22:this.attach(p,id);fx('沙箱 · 自动抵消一次谋略、侦察或过拟合','defend');break
   case 23:this.attach(p,id);fx('发动技能时补牌、加算力');break
   case 24:{
    const [taken]=q.hand.splice(Math.floor(Math.random()*q.hand.length),1)
    p.hand.push(taken)
    this.insight.delete(q.i)
    fx(this.privateText([p,q],'夺取'+world.cards[taken],'夺取 1 张牌'));break
   }
   case 25:case 26:case 27:case 28:case 29:case 30:case 31:case 32:{
    const old=p[cards[id].slot]
    this.attach(p,id)
    if(old)this.note(p.name+' 卸下「'+world.cards[old]+'」。',cardFact(old))
    if(id===29&&!p.storageUsed){
     this.draw(p);this.trigger(p,'storage','装上时摸 1 张')
    }
    fx((old?'换装':'装备')+' · '+world.cards[id]);break
   }
   case 'seek':scan();this.draw(p,2);break
   case 'agent':this.ap++;this.supply(p,opts[option][0]);fx('算力 +1 · '+this.privateText([p],world.cards[p.hand.at(-1)],'获得工具牌'));break
   case 'memory':this.draw(p,3);p.bonus=3;fx('摸 3 张牌 · 上限 +3');break
   case 'protect':this.remove(p,option);this.draw(p);armor(1);this.recent.info+=' · 重抽 1 张';break
   case 'retrieve':{
    p.hand.push(this.bin.splice(-1-option,1)[0])
    const text='取回 '+this.world.cards[p.hand.at(-1)]
    fx(this.online?this.privateText([p],text,'取回 1 张牌'):text);break
   }
   case 'interrupt':q.muted=true;this.draw(p);fx('下次攻击 −1 · 摸 1 张');break
   case 'mix':opts[option].forEach(t=>this.supply(p,t));fx(this.privateText([p],p.hand.slice(-2).map(t=>world.cards[t]).join(' + '),'获得 2 张牌'));break
   case 'echo':gainAndDraw(q.last??1,q.last===null?'暂无出牌 · 获得':'复刻');break
   case 'operate':
    this.ap++
    if(q.armor){q.armor--;fx('护甲 −1 · 算力 +1')}
    else {this.remove(q,Math.floor(Math.random()*q.hand.length));fx('手牌 −1 · 算力 +1')}
    break
   case 'enrich':
    scan()
    this.supply(p,q.hand.some(t=>t===0||t===5)?1:0)
    this.recent.info+=this.privateText([p],' · 获得'+world.cards[p.hand.at(-1)],' · 获得 1 张牌')
    break
   case 'sculpt':
    this.remove(p,p.hand.indexOf(opts[option][0]))
    armor(1);this.draw(p,2);this.recent.info+=' · 摸 2 张';break
   case 'listen':
    this.insight.set(q.i,q.hand.slice())
    const hand=q.hand.map(t=>world.cards[t]).join('、')||'无手牌'
    this.privateNote(p,'你听清了 '+q.name+' 的手牌 · '+hand+'。',p.id)
    this.supply(p,12);this.draw(p)
    fx(this.privateText([p],'已查看手牌 · 详见战报','已查看手牌 · 补 2 张'))
    break
   case 'clinic':heal(q===p&&q.hp<=2?2:1);break
   case 'share':{
    this.supply(q,0)
    const gift=q.hand.at(-1)
    this.draw(p)
    if(p!==q)this.draw(q)
    fx(this.privateText([q],'获得'+world.cards[gift],'获赠 1 张')+(p===q?' · 摸 1 张':' · 双方各摸 1 张'))
    break
   }
   case 'complete':gainAndDraw([0,5].includes(p.previous)?1:0,'补全');break
   case 'swift':this.ap+=2;this.draw(p);fx('算力 +2 · 摸 1 张');break
   case 'compact':{
    const n=4-p.hand.length
    this.draw(p,n);p.boost=true
    fx('补 '+n+' 张 · 下次攻击 +1');break
   }
   case 'cite':{
    scan()
    const available=this.sealUntil(q)
    if(available)q.ready=available
    this.draw(p)
    this.recent.info+=(available?' · 下次禁技':'')+' · 摸 1 张';break
   }
   case 'paint':gainAndDraw(opts[option][0],'生成');break
  }
  return true
 }
 // Pause a volley during human decisions. Counterstrikes go before the next
 // target, but after the responder's survival (including rescue) is known.
 resolveHits(){
  while(this.incoming.length&&!this.pending&&!this.over){
   const hit=this.incoming.shift()
   const {source,target,id,raw,pierce}=hit
   const p=this.players[source],q=this.players[target]
   if(!p.hp||!q.hp)continue
   Object.assign(this.recent,{id,name:world.cards[id],source,target})
   if(q.lost>=2){
    this.recent.kind='defend'
    this.recent.info='限流保护'
    this.note(q.name+' 本轮已限流，回击无效。')
    continue
   }
   if(id===16){this.damage(p,q,1);continue}
   const armor=Math.max(0,q.armor-pierce)
   const amount=Math.min(raw,2-q.lost+armor)
   if(raw>amount)this.note(q.name+' 受到限流保护，本轮累计最多损失 2 点体力。')
   if(pierce&&q.armor)this.note(p.name+' 的「稀疏注意」无视 1 点护甲。',cardFact(21))
   const loss=amount-armor
   const answers=[16,1].filter(t=>q.hand.includes(t))
   if(loss>0&&answers.length){
    const defense={...hit,kind:'guard',amount,answers,loss}
    if(!q.i||this.online){
     this.pending=defense
     Object.assign(this.recent,{info:'即将受到 '+loss+' 点伤害',kind:'warn'})
    }else{
     const preferShield=p.lost>=2||this.knows(q,p)&&p.camp===q.camp
     const answer=preferShield&&answers.includes(1)?1:answers[0]
     this.defend(defense,q.hand.indexOf(answer))
    }
   }else this.damage(p,q,amount,pierce)
  }
  if(this.over)this.incoming.length=0
 }
 defend({source,target,amount,pierce},index){
  const p=this.players[source],q=this.players[target]
  if(index!==null){
   const card=this.useCard(q,index)
   amount--
   this.note(q.name+' 用「'+world.cards[card]+'」抵消 1 点伤害。',cardFact(card))
   if(card===16)this.incoming.unshift({source:target,target:source,id:16})
  }
  this.damage(p,q,amount,pierce)
 }
 duel(p,q){
  const k=q.hand.findIndex(t=>t===0||t===5)
  if(k<0){this.damage(p,q,1);return}
  if(q.i===0||this.online){
   this.pending={kind:'duel',source:p.i,target:q.i}
   if(this.online)Object.assign(this.recent,{source:p.i,target:q.i})
   this.recent.info='请打出一张攻击牌'
   this.recent.kind='warn'
  }else{
   const t=this.useCard(q,k)
   this.note(q.name+' 应战，打出「'+this.world.cards[t]+'」。',cardFact(t))
   this.duel(q,p)
  }
 }
 react(block,choice){
  if(!this.pending)return false
  const {source,target}=this.pending,p=this.players[source],q=this.players[target]
  const {kind,id,option}=this.pending
  // A bot may automatically deny a card while play() is still resolving.
  if(this.online||!q.i||kind==='save')this.activations=[]
  if(kind==='save'){
   const saver=this.players[this.pending.seat??0]
   const k=choice??saver.hand.indexOf(2)
   if(block&&(!Number.isInteger(k)||saver.hand[k]!==2))return false
   this.pending=null
   if(block)this.revive(saver,q,k)
   else if(this.online){
    if(this.nextRescuer(p,q,saver))return true
   }
   else this.askBots(q)
   this.afterHit(p,q);this.resolveHits();return true
  }
  if(kind==='deny'){
   const k=choice??q.hand.indexOf(12)
   if(block&&(!Number.isInteger(k)||q.hand[k]!==12))return false
   this.pending=null
   if(block){
    this.useCard(q,k)
    this.note(q.name+' 发动拒答，抵消「'+this.world.cards[id]+'」。',cardFact(12))
    Object.assign(this.recent,{kind:'defend',info:'拒答 · 已抵消'})
   }else this.resolve(p,q,id,option)
   return true
  }
  if(kind==='duel'){
   const k=choice??q.hand.findIndex(t=>t===0||t===5)
   if(block&&(!Number.isInteger(k)||![0,5].includes(q.hand[k])))return false
   this.pending=null
   if(!block)this.damage(p,q,1)
   else {
    const t=this.useCard(q,k)
    this.note(q.name+' 应战，打出「'+this.world.cards[t]+'」。',cardFact(t))
    this.duel(q,p)
   }
   return true
  }
  const defense=this.pending
  const k=block?(choice??q.hand.indexOf(defense.answers[0])):null
  if(block&&(!Number.isInteger(k)||!defense.answers.includes(q.hand[k])))return false
  this.pending=null
  this.defend(defense,k)
  this.resolveHits()
  return true
 }
 damage(p,q,amount,pierce=0){
  Object.assign(this.recent,{source:p.i,target:q.i})
  const absorbed=Math.min(Math.max(0,q.armor-pierce),amount)
  q.armor-=absorbed
  const loss=Math.min(q.hp,amount-absorbed,2-q.lost)
  q.lost+=loss
  q.hp-=loss
  this.recent.kind=loss?'hit':'defend'
  this.recent.info=loss?'体力 −'+loss:'抵挡成功'
  if(absorbed)this.note(q.name+' 消耗了 '+absorbed+' 点护甲。')
  if(!loss)return
  p.stats.damage+=loss
  q.stats.hurt+=loss
  if(p.reward){
   p.reward=false;this.draw(p,2)
   this.note(p.name+' 触发「强化学习」，摸 2 张牌。',cardFact(17))
  }
  q.hits.push(p.i)
  const enemy=p.camp!==q.camp
  if(enemy){
   this.points[p.camp]+=loss
   p.score+=loss
   if(!p.marked.includes(q.camp))p.marked.push(q.camp)
  }else{
   this.learn(p,q);this.learn(q,p)
   this.recent.info+=' · 误伤'
  }
  this.note(q.name+' 受到 '+loss+' 点伤害，'+(enemy?p.name+' 获得 '+loss+' 枚'+this.world.points:'误伤同阵营，不计分')+'。')
  if(q.lost===2&&q.hp)this.note(q.name+" 触发限流，本轮不能再被攻击。")
  if(!q.hp){
   if(this.online){
    if(this.nextRescuer(p,q))return
   }else if(q.i&&q.hand.includes(2))this.revive(q,q)
   else if((this.me.hp||q===this.me)&&this.me.hand.includes(2)&&(!this.openTeams||this.me.camp===q.camp)){
    this.pending={kind:'save',target:q.i,source:p.i}
    return
   }else this.askBots(q)
  }
  this.afterHit(p,q)
 }
 // In online play, ask the victim first, then walk clockwise exactly once.
 // Only one responder is selected at any time. Other hands stay private.
 nextRescuer(p,q,after){
  const n=this.players.length
  const start=after?(after.i-q.i+n)%n+1:0
  for(let k=start;k<n;k++){
   const saver=this.players[(q.i+k)%n]
   if((saver.hp||saver===q)&&saver.hand.includes(2)&&(!this.openTeams||saver.camp===q.camp)){
    this.pending={kind:'save',target:q.i,source:p.i,seat:saver.i}
    return true
   }
  }
  return false
 }
 revive(saver,q,index=saver.hand.indexOf(2)){
  this.useCard(saver,index)
  saver.stats.heals++
  q.hp=1
  this.note(saver.name+' 用微调救回了'+(saver===q?'自己':q.name)+'。',cardFact(2))
  Object.assign(this.recent,{kind:'heal',info:'微调救援 · 体力 1'})
 }
 askBots(q){
  // Defeat becomes public only after the rescue window closes.
  const ally=this.living.find(b=>b.i&&b.hand.includes(2)&&(this.openTeams||q.lord||b.known.includes(q.i))&&b.camp===q.camp)
  if(ally)this.revive(ally,q)
 }
 afterHit(p,q){
  if(q.hp<=0){
   for(const key of slotKeys)this.detach(q,key)
   q.reward=false;q.quant=false
   this.bin.push(...q.hand.splice(0))
   this.note(this.openTeams?titleOf(q)+'的 '+q.name+' 已出局。':q.name+' 出局，身份为'+titleOf(q)+'。')
  }
  if(this.openTeams){
   if(!this.living.some(b=>b.camp===q.camp))this.finish(p.camp,this.mode==='duel'?'决胜一击':'敌队全员出局')
  }else if(p.camp===2&&p.score>=5&&p.marked.length===2)this.finish(2,'两军取势 · 战功达标')
  else if(!this.lord.hp)this.finish(1,'主帅阵亡')
  else if(!this.living.some(b=>b.camp===1))this.finish(0,'破军已尽')
 }
 finish(camp,reason){
  this.over={camp,reason}
  const name=this.online&&this.mode==='duel'&&camp!==-1?this.players[camp].name:this.teamName(camp)
  this.note(name+(camp===-1?'':' 获胜')+' · '+reason)
 }
 settleRounds(){
  if(!this.openTeams)return this.finish(0,'守满六轮')
  const hp=[0,0]
  for(const p of this.living)hp[p.camp]+=p.hp
  const merits=this.points.slice(0,2)
  if(hp[0]!==hp[1])return this.finish(Number(hp[1]>hp[0]),'体力领先 · '+hp.join(' 比 '))
  if(merits[0]!==merits[1])return this.finish(Number(merits[1]>merits[0]),'体力相同，战功领先 · '+merits.join(' 比 '))
  this.finish(-1,'体力与战功均相同')
 }
 end(drops=[]){
  if(this.pending||this.over)return false
  const p=this.active
  const left=Math.max(0,p.hand.length-this.limit)
  if(drops.length!==left||new Set(drops).size!==left||drops.some(i=>!Number.isInteger(i)||i<0||i>=p.hand.length))return false
  this.activations=[]
  for(const i of drops.sort((a,b)=>b-a))this.remove(p,i)
  if(left)this.note(p.name+' 弃置了 '+left+' 张牌。')
  if(p.storage===30&&!p.storageUsed&&p.hand.length<=2){
   const k=this.bin.lastIndexOf(0)
   if(k!==-1){
    p.hand.push(this.bin.splice(k,1)[0])
    this.trigger(p,'storage','从弃牌堆取回 1 张「幻觉」')
   }
  }
  p.bonus=0;p.previous=null;p.quant=false
  this.insight.clear()
  do{
   this.turn=(this.turn+1)%this.players.length
   // Cross the same boundary even if the opener has been defeated.
   if(this.turn===this.firstSeat){
    if(this.round===this.maxRounds){
     this.settleRounds()
     return true
    }
    for(const member of this.living){member.lost=0;member.linkUsed=false}
    this.round++
    this.note('第 '+this.round+' 轮开始，限流解除。')
   }
  }while(!this.active.hp)
  const next=this.active
  next.computeUsed=false;next.storageUsed=false
  this.ap=2+Number(next.cache)-Number(next.overfit)
  this.turnDraw=(this.round===1?0:2)+(next.cache?2:0)
  if(next.compute===27&&next.hand.length<=1){
   this.trigger(next,'compute','手牌较少，多摸 1 张')
   this.turnDraw++
  }
  if(next.overfit){
   this.detach(next,'overfit')
   this.note(next.name+' 触发「过拟合」，本回合算力 −1。',cardFact(19))
  }
  if(next.cache){
   this.detach(next,'cache')
   this.note(next.name+' 触发「缓存命中」，算力 +1，多摸 2 张。',cardFact(20))
  }
  this.recent=null
  this.draw(next,this.turnDraw)
  return true
 }
}
