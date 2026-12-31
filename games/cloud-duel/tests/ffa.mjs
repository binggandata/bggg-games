import assert from 'node:assert/strict'
import { build } from 'esbuild'

const src = `
  export { createGame } from './src/sbf/engine'
  export { createCpuController } from './src/sbf/ai'
  export { characters } from './src/sbf/generated/openFighterRegistry'
  export { arenas } from './src/sbf/generated/openStageRegistry'
`
const result = await build({
  stdin: { contents: src, resolveDir: process.cwd() },
  format: 'esm', bundle: true, write: false,
})
const { createGame, createCpuController, characters, arenas } = await import(
  'data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64')
)

function match(ids, config = {}, options = {}) {
  const players = ids.map((fighter, slot) => ({
    fighter, slot, skin: '00', name: fighter, cpu: true, cpuLevel: 2,
  }))
  return createGame({
    players, stage: 'moor', stocks: 2, items: false, itemFrequency: 'low', ...config,
  }, { countdownFrames: 0, seed: 123, ...options })
}
function input(...buttons) {
  const held = new Set(buttons)
  return {
    held, pressed: new Set(buttons), released: new Set(),
    direction: { x: held.has('right') - held.has('left'), y: held.has('up') - held.has('down') },
  }
}
function tick(game, actions = {}) {
  return game.step(game.fighters.map((_, i) => actions[i] || input()))
}
// Deterministic initial positions let these tests exercise hit detection without
// making assertions depend on the bot's particular approach or recovery route.
function place(game, xs) {
  xs.forEach((x, slot) => {
    const f = game.fighters[slot]
    f.position.x = f.previousPosition.x = x
    f.position.y = f.previousPosition.y = f.definition.size.height/2
    f.supportPlatform='main'
    f.facing = x <= 0 ? 1 : -1
  })
}
function out(game, ...slots) {
  slots.forEach(slot => { game.fighters[slot].position.x = game.getSnapshot().stage.blastZone.right + 100 + slot * 100 })
  return tick(game)
}
function collect(game, frames, keys) {
  const events = []
  for (let i = 0; i < frames; i++) events.push(...tick(game, keys(i)).events)
  return events
}
const ids = ['han', 'wan', 'yin', 'le']
assert.throws(() => match(ids.slice(0, 1)), RangeError)
assert.throws(() => match([...ids, 'han']), RangeError)
assert.throws(() => match(ids).step([input(), input()]), RangeError)

for (const { id: stage } of arenas) {
  for (const n of [2, 3, 4]) {
    const game = match(ids.slice(0, n), { stage }, { countdownFrames: 2 })
    const initial = game.getSnapshot()
    assert.equal(new Set(initial.fighters.map(f => f.position.x)).size, n)
    assert(initial.fighters.every((f, i) => f.slot === i && f.grounded && f.stocks === 2))
    if(n>=3)assert(initial.fighters.slice(2).every(f=>f.position.y>180))
    const started = game.advance(3 / 60, initial.fighters.map(() => input()))
    assert.equal(started.phase, 'playing')
    assert.equal(started.events.filter(e => e.type === 'match-start').length, 1)
    assert.deepEqual(game.reset(), initial)
  }
}

{
  const game = match(ids)
  place(game, [-320, 310, -25, 25])
  const grabbed = tick(game, { 2: input('grab') })
  assert.equal(grabbed.fighters[2].grabTarget, 3)
  assert.equal(grabbed.fighters[3].grabbedBy, 2)
  tick(game)
  tick(game)
  const thrown = tick(game, { 2: input('attack') })
  assert(thrown.events.some(e => e.type === 'throw' && e.slot === 2 && e.target === 3))
  assert(thrown.fighters[3].percent > 0)
  assert(thrown.fighters.every(f => f.grabTarget === null && f.grabbedBy === null))
}
{
  const game = match(ids)
  place(game, [-90, 310, -25, 25])
  tick(game, { 2: input('grab') })
  const interrupted = tick(game, { 0: input('grab') })
  assert.equal(interrupted.fighters[2].grabbedBy, 0)
  assert.equal(interrupted.fighters[2].grabTarget, null)
  assert.equal(interrupted.fighters[3].grabbedBy, null)
  assert.notEqual(interrupted.fighters[3].state, 'grabbed')
}
{
  const game = match(['han', 'han', 'han', 'han'])
  place(game, [-340, 340, -52, 52])
  const clashes = collect(game, 12, i => i === 0 ? { 2: input('attack'), 3: input('attack') } : {})
  assert(clashes.some(e => e.type === 'clank' && e.slot === 2 && e.target === 3))
  assert(game.getSnapshot().fighters.every(f => f.percent === 0))
}
for (const caster of ['staff', 'yang']) {
  const game = match(['han', 'wan', 'yin', caster])
  place(game, [-60, 48, 93, 0])
  const wave = collect(game, 30, i => i === 0 ? { 3: input('down', 'special') } : {})
  const hits = wave.filter(e => e.type === 'hit')
  assert.deepEqual(hits.map(e => e.target).sort(), [0, 1, 2])
  assert(hits.every(e => e.slot === 3))
  assert(hits[0].velocity.x < 0 && hits[1].velocity.x > 0)
}
for (const reflector of ['le', 'peng']) {
  const game = match(['yin', 'yin', 'han', reflector])
  place(game, [-480, 480, -213, 213])
  const events = collect(game, 70, i =>
    i === 0 ? { 2: input('special') } : i === 15 ? { 3: input('down', 'special') } : {})
  assert(events.some(e => e.sound === 'projectile-reflect' && e.slot === 3 && e.target === 2))
  assert(events.some(e => e.type === 'hit' && e.slot === 3 && e.target === 2))
  assert(game.getSnapshot().fighters.every((f, i) => i === 2 || f.percent === 0))
}
// Bolts stop at the first defender. Fireballs splash the pair, not the back row.
for (const [caster, expected] of [['yin', [3]], ['fang', [0, 3]]]) {
  const game = match(['yin', 'yin', caster, 'yin'])
  place(game, [65, 290, -260, 0])
  const events = collect(game, 60, i => i === 0 ? { 2: input('special') } : {})
  assert.deepEqual(events.filter(e => e.type === 'hit').map(e => e.target).sort(), expected, caster)
}
// At this spacing a ring can still touch the farthest target when it starts
// braking. Its hit list must reset only after its velocity actually reverses.
for (const caster of ['wan', 'bi', 'ning', 'peng']) {
  for (const sign of [1, -1]) {
    const game = match(['yin', 'yin', caster, 'yin'])
    place(game, [65, 290, -260, 0].map(x => sign * x))
    const events = collect(game, 140, i => i === 0 ? { 2: input('special') } : {})
    const hits = events.filter(e => e.type === 'hit')
    const outward = hits.filter(e => sign * e.velocity.x > 0).map(e => e.target)
    const inbound = hits.filter(e => sign * e.velocity.x < 0).map(e => e.target)
    assert.deepEqual(outward, [3, 0, 1], caster)
    assert(inbound.length > 0, caster)
    assert.equal(new Set(inbound).size, inbound.length, caster)
    assert.equal(hits.length, outward.length + inbound.length, caster)
  }
}
{
  const game = match(ids, { stocks: 1 })
  const playing = out(game, 0, 1)
  assert.equal(playing.phase, 'playing')
  assert.deepEqual(playing.fighters.map(f => f.stocks), [0, 0, 1, 1])
  for (let i = 0; i < 180; i++) {
    const s = tick(game, { 0: input('special'), 1: input('grab') })
    assert(s.fighters.slice(0, 2).every(f => f.state === 'ko' && f.respawnFrames === 0))
    assert.equal(s.projectiles.length, 0)
  }
  game.fighters[2].lastHitBy = 3
  game.fighters[2].lastHitFrames = 10
  const final = out(game, 2)
  assert.equal(final.result.winner, 3)
  assert.deepEqual(final.result.kos, [0, 0, 0, 1])
  assert.equal(final.events.filter(e => e.type === 'match-end').length, 1)
  assert.deepEqual(game.reset().fighters.map(f => f.stocks), [1, 1, 1, 1])
}
{
  const game = match(ids, { stocks: 1 })
  out(game, 0, 1)
  game.fighters[2].percent = 70
  game.fighters[3].percent = 61
  assert.equal(out(game, 2, 3).result.winner, 3)
}
{
  const game = match(ids)
  out(game, 0, 1, 2, 3)
  for (let i = 0; i < 89; i++) tick(game)
  const s = tick(game)
  assert.equal(s.events.filter(e => e.type === 'respawn').length, 4)
  assert.equal(new Set(s.fighters.map(f => f.position.x)).size, 4)
  assert(s.fighters.every(f => f.stocks === 1 && f.invulnerableFrames > 0))
}
{
  const game = match(ids, { timeLimitSeconds: 1 / 60 })
  assert.equal(out(game, 0, 1, 2).result.winner, 3)
}
{
  const game = match(ids, { timeLimitSeconds: 1 / 60 })
  const sudden = out(game, 0, 2)
  assert(sudden.suddenDeath)
  assert.deepEqual(sudden.fighters.map(f => f.stocks), [0, 1, 0, 1])
  assert.deepEqual(sudden.fighters.map(f => f.percent), [0, 999, 0, 999])
  assert.equal(sudden.fighters[1].facing, 1)
  assert.equal(sudden.fighters[3].facing, -1)
  assert.equal(out(game, 1).result.winner, 3)
}

let rounds = 0, totalHits = 0, botHits = 0
const winners = new Set()
for (const n of [3, 4]) {
  for (const [mapIndex, arena] of arenas.entries()) {
    const coverage = Array.from({ length: n }, () => new Set())
    for (let i = 0; i < characters.length; i++) {
      const lineup = Array.from({ length: n }, (_, slot) =>
        characters[(i + slot * 3 + mapIndex) % characters.length].id)
      const game = match(lineup, { stage: arena.id, timeLimitSeconds: 60 })
      const bots = lineup.map((_, slot) => createCpuController(slot, 2, 31 * i + mapIndex * 13 + 79))
      let state = game.getSnapshot()
      for (const f of state.fighters) {
        assert.equal(f.fighter, lineup[f.slot])
        coverage[f.slot].add(f.fighter)
      }
      const eliminated = new Set()
      for (let frame = 0; frame < 7200 && state.phase !== 'finished'; frame++) {
        state = game.step(bots.map(bot => bot.next(state)))
        for (const [slot, f] of state.fighters.entries()) {
          assert.equal(f.slot, slot)
          assert(Number.isFinite(f.position.x + f.position.y + f.percent))
          if (eliminated.has(slot)) assert.equal(f.stocks, 0)
          if (f.stocks === 0) eliminated.add(slot)
        }
        for (const event of state.events) {
          if (event.type === 'hit') {
            assert.notEqual(event.slot, event.target)
            totalHits++
            if (event.slot > 0 && event.target > 0) botHits++
          }
        }
      }
      assert.equal(state.phase, 'finished', JSON.stringify([arena.id, lineup, state.fighters.map(f => [f.state, f.position])]))
      assert.equal(state.result.kos.length, n)
      winners.add(state.result.winner)
      rounds++
    }
    for (const picks of coverage) assert.equal(picks.size, characters.length, arena.id)
  }
}
assert(botHits > 0)
assert.deepEqual([...winners].sort(), [0, 1, 2, 3])
console.log({ rounds, totalHits, botHits, winners: [...winners].sort() })


