// node tests/resultStats.mjs
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'

const result = await build({
  stdin: { resolveDir: fileURLToPath(new URL('../', import.meta.url)), contents: `
    export {createGame} from './src/sbf/engine'
    export {createResultStats} from './src/resultStats.js'
  ` },
  format: 'esm', bundle: true, write: false,
})
const { createGame, createResultStats } = await import(
  'data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64')
)
const input = (...buttons) => ({
  held: new Set(buttons), pressed: new Set(buttons), released: new Set(),
  direction: { x: +buttons.includes('right'), y: -buttons.includes('down') },
})
const idle = input()
function match(ids, config = {}) {
  const players = ids.map((fighter, slot) =>
    ({ slot, fighter, name: fighter, cpu: false, cpuLevel: 2, skin: '00' }))
  const game = createGame({
    players, stage: 'moor', stocks: 1, items: false, itemFrequency: 'low', ...config,
  }, { seed: 123, countdownFrames: 0 })
  let snap = game.getSnapshot()
  const stats = createResultStats(snap)
  function tick(actions = {}) {
    snap = game.step(players.map((_, i) => actions[i] ?? idle))
    stats.step(snap)
    return snap
  }
  const place = xs => xs.forEach((x, i) => {
    const f = game.fighters[i]
    f.position.x = f.previousPosition.x = x
    f.position.y = f.previousPosition.y = f.definition.size.height / 2
    f.facing = x <= 0 ? 1 : -1
    f.supportPlatform = 'main'
    f.grounded = true
  })
  function out(...slots) {
    for (const i of slots) game.fighters[i].position.x = snap.stage.blastZone.right + 100 + i * 110
    return tick()
  }
  function results() {
    assert.equal(snap.phase, 'finished')
    const order = snap.fighters.map(f => f.slot)
    const rows = stats.standings(snap)
    assert.deepEqual(snap.fighters.map(f => f.slot), order)
    assert.equal(rows[0].slot, snap.result.winner)
    for (const r of rows) {
      assert.equal(r.kos, snap.result.kos[r.slot])
      assert.equal(r.stocks, snap.fighters[r.slot].stocks)
    }
    // A repeated frame or a second read of the report must have no effect.
    stats.step(snap)
    assert.deepEqual(rows, stats.standings(snap))
    return rows
  }
  return { game, tick, place, out, results }
}

{
  // Multi-target damage, self-damage, an early elimination and a tied second.
  const m = match(['yin', 'yin', 'yin', 'tian'])
  m.place([-58, 50, 94, 0])
  m.tick({ 3: input('down', 'special') })
  let s
  for (let i = 0; i < 25; i++) s = m.tick()
  assert.equal(s.fighters[3].percent, 5)
  const damage = s.fighters.slice(0, 3).reduce((sum, f) => sum + f.percent, 0)
  m.out(0)
  m.out(1, 2)
  const rows = m.results()
  assert.deepEqual(rows.map(r => [r.slot, r.rank]), [[3, 1], [1, 2], [2, 2], [0, 4]])
  assert.deepEqual(rows[0], { slot: 3, rank: 1, kos: 3, stocks: 1, damage, hits: 3 })
  assert(rows.slice(1).every(r => !r.hits && !r.damage))
}
{
  // Throw counts exactly once. The grab itself is not a hit.
  const m = match(['han', 'wan'])
  m.place([-32, 32])
  m.tick({ 0: input('grab') })
  m.tick()
  m.tick()
  const s = m.tick({ 0: input('attack') })
  const damage = s.fighters[1].percent
  assert(damage > 0)
  m.out(1)
  assert.deepEqual(m.results()[0], { slot: 0, rank: 1, kos: 1, stocks: 1, damage, hits: 1 })
}
{
  // The new owner gets the reflected bolt. The shield event is not damage.
  const m = match(['han', 'peng'])
  let s
  for (let i = 0; i < 70; i++) {
    s = m.tick(i === 0 ? { 0: input('special') } : i === 15 ? { 1: input('down', 'special') } : {})
  }
  const damage = s.fighters[0].percent
  assert(damage > 0)
  m.out(0)
  const [winner, other] = m.results()
  assert.equal(winner.damage, damage)
  assert.equal(winner.hits, 1)
  assert.equal(other.hits, 0)
  assert.equal(other.damage, 0)
}
{
  // At timeout a player waiting to respawn is still in the match.
  const m = match(['han', 'wan', 'ning', 'wei'], { stocks: 2, timeLimitSeconds: 3 / 60 })
  m.out(0, 1)
  m.out(3)
  m.tick()
  assert.deepEqual(m.results().map(r => [r.slot, r.rank, r.stocks]),
    [[2, 1, 2], [0, 2, 1], [1, 2, 1], [3, 2, 1]])
}
{
  // A prior elimination, a non-qualifier and two overtime finalists.
  const m = match(['han', 'wan', 'ning', 'wei'], { stocks: 2, timeLimitSeconds: 2 })
  m.place([-440, -30, 440, 30])
  m.out(0, 2)
  m.tick({ 1: input('attack') })
  for (let i = 0; i < 94; i++) m.tick()
  const damage = m.out(0).fighters[3].percent
  assert(damage > 0)
  let s
  for (let i = 97; i < 120; i++) s = m.tick()
  assert(s.suddenDeath)
  assert.deepEqual(s.fighters.map(f => f.percent), [0, 999, 0, 999])
  m.out(1)
  const rows = m.results()
  assert.deepEqual(rows.map(r => r.slot), [3, 1, 2, 0])
  assert.deepEqual(rows.map(r => r.rank), [1, 2, 3, 4])
  assert.equal(rows[1].damage, damage)
  assert.equal(rows[1].hits, 1)
  assert(rows.every(r => !r.kos))
  assert(rows.filter(r => r.slot !== 1).every(r => !r.damage && !r.hits))
}
{
  // All last stocks fall together. Only the engine's declared winner wins.
  const m = match(['han', 'wan', 'wei'])
  m.game.fighters[0].percent = 40
  m.game.fighters[1].percent = 20
  m.out(0, 1, 2)
  assert.deepEqual(m.results().map(r => [r.slot, r.rank]), [[2, 1], [0, 2], [1, 2]])
}
{
  // The result carries the authoritative KO tally. It must not break a tie.
  const fighters = [0, 1, 2, 3].map(slot => ({ slot, stocks: 1 }))
  const stats = createResultStats({ frame: 0, fighters })
  const end = { frame: 1, fighters, events: [
    { type: 'hit', slot: 2, target: 1, damage: 7.75 },
    { type: 'hit', slot: 2, target: 1, damage: 4.5 },
    { type: 'shield-hit', slot: 2, target: 1, value: 28 },
  ], result: { winner: 0, kos: [1, 0, 4, 2] } }
  stats.step(end)
  stats.step(end)
  const rows = stats.standings(end)
  assert.deepEqual(rows.map(r => r.rank), [1, 2, 2, 2])
  assert.deepEqual(rows[2], { slot: 2, rank: 2, kos: 4, stocks: 1, damage: 12.25, hits: 2 })
}
console.log('Match report: ranking, ties, overtime, ownership, damage and hit counts passed')
