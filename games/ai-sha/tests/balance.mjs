import assert from 'node:assert/strict'
import {Battle} from '../src/engine.js'
import {autoMove} from '../src/bot.js'
import {world,modes,hardware} from '../src/catalog.js'

const n=Number(process.argv[2])||4000
const loadout=process.argv[3]||null
assert.ok(loadout===null||loadout==='random'||loadout==='cycle')
const pct=x=>(x*100).toFixed(1)+'%'
for(const mode of Object.keys(modes)){
 let seed=235290
 Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const seats=[], first=[], byOrder=[], wins=world.heroes.map(()=>0), appearances=world.heroes.map(()=>0)
 const who=modes[mode].teams.map(()=>0)
 const starts=hardware.map(()=>0),gearWins=hardware.map(()=>0)
 let rounds=0,early=0,draws=0,atLimit=0
 for(let i=0;i<n;i++){
  const initial=loadout==='cycle'?hardware[Math.floor(i/world.heroes.length)%hardware.length]:loadout
  const g=new Battle(i%world.heroes.length,mode,null,initial)
  if(!i)for(const p of g.players)seats[p.i]=first[p.i]=byOrder[p.i]=0
  first[g.firstSeat]++
  let steps=0
  while(!g.over){
   assert.ok(++steps<550&&autoMove(g),mode+' stuck in match '+i)
   if(!g.me.hp&&g.round===1&&!g.me.first){early++;g.me.first=true}
  }
  const {camp,reason}=g.over
  rounds+=g.round
  if(camp<0)draws++
  else who[camp]++
  if(/体力|守满/.test(reason))atLimit++
  for(const p of g.players){
   appearances[p.id]++
   if(loadout){
    const k=hardware.indexOf(p.loadout)
    assert.ok(k>=0)
    starts[k]++
    if(camp===p.camp)gearWins[k]++
   }
   if(camp===p.camp){seats[p.i]++;byOrder[g.order(p)]++;wins[p.id]++}
  }
 }
 console.log(mode,n+' 局',modes[mode].teams.map((name,i)=>name+' '+pct(who[i]/n)).join('，'),'平局',pct(draws/n),'平均轮数',(rounds/n).toFixed(2),'上限结算',pct(atLimit/n),'玩家首轮出局',early)
 console.log('各座位先手率',first.map(t=>pct(t/n)).join(' / '),'各座位胜率',seats.map(t=>pct(t/n)).join(' / '))
 console.log('从先手起按行动顺序的胜率',byOrder.map(t=>pct(t/n)).join(' / '))
 console.log('各角色胜率',wins.map((t,i)=>world.heroes[i].name+' '+pct(t/appearances[i])).join('，'))
 if(loadout)console.log('起装胜率',hardware.map((id,i)=>world.cards[id]+' '+pct(gearWins[i]/starts[i])).join('，'))
}
