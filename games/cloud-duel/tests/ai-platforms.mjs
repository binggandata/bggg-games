import assert from 'node:assert/strict'
import { build } from 'esbuild'

const result = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export { createGame } from './src/sbf/engine'
    export { createCpuController } from './src/sbf/ai'
    export { characters } from './src/sbf/generated/openFighterRegistry'
    export { arenas } from './src/sbf/generated/openStageRegistry'
  ` },
  format: 'esm', bundle: true, write: false,
})
const { createGame, createCpuController, characters, arenas } = await import(
  'data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64')
)
const idle = { held: new Set(), pressed: new Set(), released: new Set(), direction: {x:0, y:0} }
const surface = p => p.y+p.height/2
const match = (stage, ids, seed) => createGame({
  players: ids.map((fighter, slot) => ({slot, fighter, skin:'00', name:fighter, cpu:true, cpuLevel:2})),
  stage, stocks:2, items:false, itemFrequency:'low', timeLimitSeconds:60,
}, { countdownFrames:0, seed })

// Set up the initial position only. All subsequent inputs come from the CPU
// and all telemetry comes from real engine snapshots.
function place(game, slot, p, x=p.x, height=0) {
  const f = game.fighters[slot]
  f.supportPlatform = height ? null : p.id
  f.grounded = !height
  f.state = height ? 'fall' : 'idle'
  f.position.x = f.previousPosition.x = x
  f.position.y = f.previousPosition.y = surface(p)+f.definition.size.height/2+height
  f.facing = x > 0 ? -1 : 1
}
function navigate(stage, fighter, level, from, to, x=from.x, height=0, jumpsLeft=1) {
  const game = match(stage, [fighter,'wan'], 123)
  place(game, 0, from, x, height)
  if (height) game.fighters[0].jumpsRemaining=jumpsLeft
  place(game, 1, to)
  const bot = createCpuController(0, level, 512)
  let snap = game.getSnapshot(), jumps=0, specials=0, drops=0, maxIdle=0, idleCount=0
  const trace=[]
  for (let frame=0; frame<340; frame++) {
    const input = bot.next(snap)
    if (input.pressed.has('down')) drops++
    snap = game.step([input,idle])
    const f = snap.fighters[0]
    for(const e of snap.events) {
      if(e.type==='jump') jumps++
      if(e.type==='attack' && e.move==='up-special') specials++
    }
    idleCount = f.state==='idle' ? idleCount+1 : 0
    maxIdle = Math.max(maxIdle,idleCount)
    if(process.env.TRACE && frame%12===0) {
      trace.push([frame,Math.round(f.position.x),Math.round(f.position.y-f.size.height/2),f.state,[...input.held].join('+')])
    }
    if (f.stocks<2) break
    if (f.grounded && Math.abs(f.position.x-to.x)<=to.width/2 &&
        Math.abs(f.position.y-f.size.height/2-surface(to))<1) {
      return {jumps, specials, drops, maxIdle, frame}
    }
  }
  if(process.env.TRACE) console.log(stage,fighter,from.id,to.id,trace)
}
// Reach every platform from every other platform without an artificial boost.
// Recover separately from above, below, either edge and with no jumps left.
const failed=[]
let routes=0, worst=0
for (const [mapIndex,{id:stage}] of arenas.entries()) {
  const map=match(stage,['han','wan'],1).getSnapshot().stage.platforms
  const main=map.find(p=>p.id==='main')
  const tiers=map.filter(p=>p!==main)
  for(const [i,{id:fighter}] of characters.entries()) {
    const level=(i+mapIndex)%3+1
    for(const p of tiers) {
      if(surface(p)<0) {
        const side = Math.sign(p.x)
        const placements = [[p.x,90,1], [p.x,-90,1], [p.x,-110,0],
          [p.x+side*105,-47,1], [p.x-side*81,-80,1]]
        for(const [x,y,left] of placements) {
          const r=navigate(stage,fighter,level,p,main,x,y,left)
          if(!r || r.maxIdle>24 || r.jumps>4 || r.specials>1 || (y>0 && r.specials)) {
            failed.push([stage,fighter,p.id,x,y,left,r])
          }
          routes++
        }
      }
      for(const [from,to] of [[main,p], ...map.filter(q => q!==p).map(q=>[p,q])]) {
        const r=navigate(stage,fighter,level,from,to)
        if(!r || r.maxIdle>24 || r.jumps>4 || r.specials>0 ||
            (surface(from)>0 && to===main && !r.drops) ||
            (from===main && surface(to)>300 && r.jumps!==2)) {
          failed.push([stage,fighter,from.id,to.id,r])
        }
        if(r) worst=Math.max(worst,r.frame)
        routes++
      }
    }
  }
}
console.log({routes,worst,failed:failed.length},failed.slice(0,25))
assert.equal(failed.length,0)

// Two equally fast opponents on different tiers must engage, not swap tiers forever.
let mirrorMatches=0
for(const {id:stage} of arenas) {
  for (const level of [1,2,3]) {
    const map=match(stage,['han','wan'],1).getSnapshot().stage.platforms
    const main=map.find(p=>p.id==='main')
    for (const tier of map.filter(p=>p!==main)) {
      const game=match(stage,['han','han'],7)
      place(game,0,main,Math.max(-main.width/2+50,Math.min(main.width/2-50,tier.x)))
      place(game,1,tier)
      const bots=[0,1].map(i=>createCpuController(i,level,7))
      let snap=game.getSnapshot()

      for (let i=0;i<360;i++) {
        snap=game.step(bots.map(bot=>bot.next(snap)))
        if(snap.fighters.some(f=>f.percent>0))break
      }
      assert(snap.fighters.some(f=>f.percent>0),JSON.stringify({stage,level,tier:tier.id}))
      mirrorMatches++
    }
  }
}

const stats={mirrorMatches,matches:0,hits:0,jumps:0,upperFrames:0,shelfFrames:0,zeroDamageKOs:0,kos:0,worstIdle:0}
for(const n of [2,3,4]){
  for(const [mapIndex,{id:stage}] of arenas.entries()) {
    // Each fighter appears at every seat on every map, including added kits.
    for(let seed=0;seed<characters.length;seed++) {
      const ids=Array.from({length:n},(_,i)=>characters[(seed+i*3+n)%characters.length].id)
      const game=match(stage,ids,seed*7+11)
      const bots=ids.map((_,i)=>createCpuController(i,(seed+mapIndex)%3+1,seed*37+11*i))
      let snap=game.getSnapshot()
      const still=Array(n).fill(0)
      for(let i=0;i<7200 && snap.phase!=='finished';i++) {
        snap=game.step(bots.map(bot=>bot.next(snap)))
        for(const f of snap.fighters) {
          assert(Number.isFinite(f.position.x+f.position.y+f.percent))
          const canEngage=snap.fighters.some(g=>g!==f && g.stocks && !g.invulnerableFrames &&
            g.state!=='ko' && g.state!=='respawn')
          still[f.slot]=f.state==='idle' && canEngage ? still[f.slot]+1 : 0
          stats.worstIdle=Math.max(stats.worstIdle,still[f.slot])
          const feet=f.position.y-f.size.height/2
          if (f.grounded && feet>0) stats.upperFrames++
          if (f.grounded && feet<0) stats.shelfFrames++
        }
        for(const e of snap.events) {
          if(e.type==='hit')stats.hits++
          if(e.type==='jump')stats.jumps++
          if(e.type==='ko') {
            stats.kos++
            if(!snap.fighters[e.slot].percent)stats.zeroDamageKOs++
          }
        }
      }
      stats.matches++
      assert.equal(snap.phase,'finished',JSON.stringify({stage,ids,seed}))
    }
  }
}
console.log(stats)
assert(stats.upperFrames>0 && stats.shelfFrames>0)
assert(stats.worstIdle<180)
assert(stats.zeroDamageKOs<stats.kos*0.01)
