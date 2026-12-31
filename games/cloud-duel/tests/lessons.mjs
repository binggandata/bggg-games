import {build} from 'esbuild'
import assert from 'node:assert/strict'
const out=await build({
 stdin:{resolveDir:process.cwd(),contents:`
  export {practiceSpawns,lessons} from './src/lessons'
  export {createGame} from './src/sbf/engine'
  export {characters} from './src/sbf/generated/openFighterRegistry'
  export {arenas} from './src/sbf/generated/openStageRegistry'`},
 format:'esm',bundle:true,write:false,
})
const {practiceSpawns,lessons,createGame,characters,arenas}=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].contents).toString('base64'))
const cases={
 move:[['right',1,45]],jump:[['jump',1,12],['jump',17,26]],
 drop:[['down',1,17]],jab:[['attack',1,4]],bolt:[['special',1,5]],
 dash:[['right',1,24],['special',3,5]],ward:[['down',1,9],['special',3,5]],
 guard:[['shield',1,36]],throw:[['grab',1,3],['right',11,18]],
 rise:[['right',1,85],['up',3,6],['special',3,6]]
}
function input(plan=[],t){
 const held=new Set(),pressed=new Set(),released=new Set()
 for(const [action,start,end] of plan){
   if(t>=start&&t<end)held.add(action)
   if(t===start)pressed.add(action)
   if(t===end)released.add(action)
 }
 return {held,pressed,released,direction:{x:+held.has('right'),y:+held.has('up')-held.has('down')}}
}
let total=0,failures=[]
for(const arena of arenas)for(const hero of characters)for(const l of lessons(hero)){
 const heroes=[hero,characters[14]]
 const players=heroes.map((h,slot)=>({fighter:h.id,slot,skin:'00',name:h.name,cpu:false,cpuLevel:1}))
 const game=createGame({players,stocks:2,stage:arena.id,timeLimitSeconds:0,items:false,itemFrequency:'low'},
  {countdownFrames:0,seed:12,spawnPositions:practiceSpawns(l.id,arena,heroes)})
 const idle=input()
 const initial=game.step([idle,idle])
 assert.equal(initial.remainingTimeMs,null)
 assert(initial.fighters.every(f=>f.grounded))
 const history={}
 let success=false
 const debug=[]
 for(let t=1;t<=130;t++){
  const controls=input(cases[l.id],t)
  const snap=game.step([controls,idle])
  const me=snap.fighters[0],events=snap.events.filter(e=>!e.slot)
  if(events.length||t%20===0)debug.push([t,Math.round(me.position.x),Math.round(me.position.y),me.state,events.map(e=>e.type+'-'+e.source)])
  if(l.check({me,controls,history,events})){success=true;break}
 }
 if(!success)failures.push([arena.id,hero.id,l.id,debug])
 total++
}
console.log(total,'drills tested.',failures.length,'failed.',[...new Set(failures.map(f=>f[2]))])
if(failures.length)console.log(JSON.stringify(failures.slice(0,2)))
assert.equal(failures.length,0)
