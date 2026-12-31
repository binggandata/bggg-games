import {Battle} from './engine.js'
import {cards,world,titleOf} from './catalog.js'

// A staged opening in identity mode. From the first decision onward, card
// costs, range, damage, responses, discards and victory all belong to Battle.
const seats=[
 {id:2,camp:0,hand:[10,0,1,7,6]},
 {id:6,camp:1,hp:2,hand:[0,8,6,10,3]},
 {id:7,camp:1,hp:1,hand:[9,3,7,8,11]},
 {id:3,camp:0,lord:true,hand:[9,4,6,7,10]},
 {id:1,camp:2,hand:[9,3,8,10,17]}
]
// DeepSeek draws two, then the next round draws two, then 注意力 draws one.
const draws=[8,3,5,22,14]

export function newTutorial(){
 const g=new Battle(seats[0].id,'identity',null,null,null,0)
 g.tutorial=true
 const stock=cards.flatMap(c=>Array(c.n).fill(c.id))
 const take=id=>{
  const index=stock.indexOf(id)
  if(index<0)throw new Error('教学配牌错误 · '+id)
  return stock.splice(index,1)[0]
 }
 seats.forEach(({id,camp,hp,lord=false,hand},i)=>{
  const hero=world.heroes[id]
  const max=hero.hp+(lord?2:0)
  Object.assign(g.players[i],hero,{camp,lord,max,hp:hp??max,hand:hand.map(take)})
 })
 const top=draws.map(take)
 g.deck.cards([...top,...stock])
 g.log.length=0
 g.note('新手教学 · '+g.lord.name+' 亮明主帅身份。你是'+titleOf(g.me)+'，先出牌。')
 return g
}

// Exactly one action per call. The caller must wait for the player's
// response before advancing Doubao's turn or any of the later seats.
export function tutorMove(g){
 if(!g.tutorial||g.pending||g.over||!g.turn)return false
 const p=g.active
 if(g.round===1&&p.i===1&&p.previous===null){
  const attack=p.hand.indexOf(0)
  if(attack>=0&&g.play(attack,0))return true
 }
 // Doubao has only two health and may keep three cards after attacking.
 const excess=Math.max(0,p.hand.length-g.limit)
 return g.end(Array.from({length:excess},(_,i)=>p.hand.length-1-i))
}
