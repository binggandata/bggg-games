import {build} from 'esbuild'
import assert from 'node:assert/strict'
const src="export {getFighterDefinition} from './src/sbf/roster';export {createGame} from './src/sbf/engine';export {createCpuController} from './src/sbf/ai'; export{characters}from './src/sbf/generated/openFighterRegistry';export{arenas}from './src/sbf/generated/openStageRegistry'"
const result=await build({stdin:{contents:src,resolveDir:process.cwd()},format:'esm',write:false,bundle:true})
const {getFighterDefinition,createGame,createCpuController,characters,arenas}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].text).toString('base64'))
function match(a,b,stage,sec=90){
 const players=[a,b].map((p,slot)=>({slot,fighter:p.id,skin:'00',name:p.name,cpu:true,cpuLevel:2}))
 return createGame({players,stage,stocks:2,items:false,itemFrequency:'low',timeLimitSeconds:sec},{countdownFrames:0,seed:123})
}
function btn(...args){return {held:new Set(args),pressed:new Set(args),released:new Set(),direction:{x:+args.includes('right'),y:+args.includes('up')-args.includes('down')}}}
assert.equal(new Set(characters.map(c=>c.id)).size,characters.length)
assert(characters.every(c=>c.id && c.arts.length===4))
const added = [['wei','魏无涯',12],['yang','至阳上人',13],['ning','白凝',14],['peng','吾鹏',15]]
for (const [id,name,pic] of added) {
 const c=characters.find(c=>c.id===id)
 assert.equal(c?.name,name,id)
 assert.equal(c.pic,pic,id)
 assert.equal(new Set(c.arts.map(a=>a.label)).size,4,id)
}
// Check actual contact on both levels as well as the unopposed animation.
// Only the initial placement is scripted. Projectiles, launch, status effects
// and counter timing all come from the engine and its normal inputs.
function verifyHit(c,dir,key,kit,upper) {
 const g=match(c,characters[0],'moor')
 const shelves=g.getSnapshot().stage.platforms.filter(p=>p.kind==='platform').sort((a,b)=>a.y-b.y)
 const target=upper?shelves.at(-1):shelves[0]
 const spacing=kit.projectile?182:key==='side-special'?106:54
 for(const f of g.fighters){
   f.position.x=f.previousPosition.x=target.x+(f.slot-.5)*spacing
   f.position.y=f.previousPosition.y=target.y+target.height/2+f.definition.size.height/2
   f.supportPlatform=target.id
 }
 const label=[c.id,key,target.id].join('/')
 let contacts=0
 for(let frame=0;frame<90;frame++){
   const cast=frame===0?(dir?btn('special',dir):btn('special')):btn()
   const jab=kit.counters&&frame===kit.startup+2?btn('attack'):btn()
   const s=g.step([cast,jab])
   const hit=s.events.find(e=>e.type==='hit'&&e.slot===0&&e.target===1&&e.move===key)
   if(!hit)continue
   assert(hit.damage>0 && s.fighters[1].percent>0,label)
   assert.equal(hit.source,kit.projectile?'projectile':'melee',label)
   if(kit.statusEffect)assert.equal(s.fighters[1].statusEffect,kit.statusEffect,label)
   if(++contacts===(kit.multiHit??1)){
     if(kit.multiHit)assert.equal(s.fighters[1].percent,kit.damage,label)
     return
   }
 }
 assert.fail('Incomplete hit sequence '+label)
}
let arts=0, tierHits=0
for(const c of characters)for(const [index,[dir,move]] of [['','neutral'],['right','side'],['up','up'],['down','down']].entries()){
 const g=match(c,characters[0],'valley')
 const key=move+'-special', kit=getFighterDefinition(c.id).attacks[key], label=c.id+'/'+key
 assert.equal(kit.label,c.arts[index].label,label)
 let state=g.step([dir?btn('special',dir):btn('special'),btn()])
 const start=state.fighters[0].position
 assert.equal(state.fighters[0].currentMove,key,label)
 const phases=new Set()
 let activations=0,thrown=false,rose=false,dashed=false
 for(let f=0;f<kit.startup+kit.active+kit.recovery+40;f++){
   const caster=state.fighters[0]
   if(caster.currentMove===key)phases.add(caster.specialPhase)
   activations+=state.events.filter(e=>e.type==='attack-active'&&e.slot===0&&e.move===key).length
   thrown ||= state.projectiles.some(p=>p.owner===0)
   rose ||= caster.position.y-start.y>159
   dashed ||= caster.position.x-start.x>32
   state=g.step([btn(),btn()])
 }
 assert.equal(activations,1,label)
 assert.deepEqual([...phases],['startup','active','recovery'],label)
 assert.equal(state.fighters[0].currentMove,null,label)
 if(move==='neutral')assert(thrown,label)
 if(move==='side')assert(dashed,label)
 if(move==='up')assert(rose,label)
 if(kit.selfDamage)assert.equal(state.fighters[0].percent,kit.selfDamage,label)
 for(const upper of [false,true]){
   verifyHit(c,dir,key,kit,upper)
   tierHits++
 }
 arts++
}
assert.equal(arts,characters.length*4)
for(const c of characters){
 const ward=c.arts[3]
 if(!ward.reflectsProjectiles&&!ward.absorbsProjectiles)continue
 const g=match(characters[0],c,'moor')
 let fired=false,reflected=false,s
 for(let f=0;f<68;f++){
   s=g.step([f===0?btn('special'):btn(),f===15?btn('down','special'):btn()])
   if(s.projectiles[0]?.owner===0)fired=true
   if(s.projectiles[0]?.owner===1)reflected=true
 }
 assert(fired,c.id)
 assert.equal(s.fighters[1].percent,0,c.id)
 assert.equal(reflected,!!ward.reflectsProjectiles,c.id)
 assert.equal(s.fighters[0].percent>0,reflected,c.id)
}
let hits=0,kos=0,over=0
for(let s=0;s<arenas.length;s++)for(let i=0;i<characters.length;i++){
 const g=match(characters[i],characters[(i+3+s)%characters.length],arenas[s].id)
 const bots=[createCpuController(0,2,i*31+71),createCpuController(1,2,s*42+83)]
 let state=g.getSnapshot()
 for(let j=0;j<8000&&state.phase!=='finished';j++){
  state=g.step(bots.map(bot=>bot.next(state)))
  for(const f of state.fighters)assert(Number.isFinite(f.position.x+f.position.y+f.percent))
  hits+=state.events.filter(e=>e.type==='hit').length
  kos+=state.events.filter(e=>e.type==='ko').length
 }
 if(state.phase!=='finished')console.log('unfinished',s,i,state.fighters.map(f=>[f.position,f.stocks]))
 else over++
}
console.log({fighters:characters.length,arts,tierHits,hits,kos,over})
assert.equal(over,characters.length*arenas.length)
