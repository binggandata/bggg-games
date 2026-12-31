// node tests/replayBuffer.mjs
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'

const result = await build({
  stdin: { resolveDir: fileURLToPath(new URL('../', import.meta.url)), contents: `
    export {createGame} from './src/sbf/engine'
    export {createReplayBuffer} from './src/replayBuffer.js'
  ` },
  format: 'esm', bundle: true, write: false,
})
const { createGame, createReplayBuffer } = await import(
  'data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64')
)

const input = (...buttons) => ({
  held: new Set(buttons), pressed: new Set(buttons), released: new Set(),
  direction: { x: 0, y: -buttons.includes('down') },
})
const idle = input()
function duel(config = {}) {
  const players = ['han', 'peng'].map((fighter, slot) =>
    ({ fighter, slot, name: fighter, cpu: false, cpuLevel: 2, skin: '00' }))
  const game = createGame({
    players, stage: 'moor', stocks: 1, items: false, itemFrequency: 'low', ...config,
  }, { seed: 123, countdownFrames: 0 })
  const cache = createReplayBuffer()
  const history = [game.getSnapshot()]
  cache.push(history[0])
  function tick(a = idle, b = idle) {
    const s = game.step([a, b])
    cache.push(s)
    history.push(s)
    return s
  }
  function out(slot) {
    game.fighters[slot].position.x = history[0].stage.blastZone.right + 100
    return tick()
  }
  return { game, cache, history, out, tick }
}
function verify(cache, history, event, first) {
  const clip = cache.clip()
  assert(clip)
  assert.equal(clip.hit, event)
  assert(clip.frames[clip.hitIndex].events.includes(event))
  assert.equal(clip.hitIndex, event.frame - first)
  assert(clip.hitIndex >= 0 && clip.hitIndex <= 30)
  const expected = history.filter(s => s.frame >= first)
  assert.equal(clip.frames.length, expected.length)
  clip.frames.forEach((f, i) => assert.equal(f, expected[i]))
  assert.equal(clip.frames.at(-1).phase, 'finished')
}

{
  // Run past the ring boundary twice, then reflect a real projectile.
  const { cache, history, tick, out } = duel()
  assert.equal(cache.clip(), null)
  for (let i = 0; i < 385; i++) tick()
  for (let i = 0; i < 70; i++) {
    tick(i === 0 ? input('special') : idle, i === 15 ? input('down', 'special') : idle)
  }
  const event = history.flatMap(s => s.events).find(e => e.type === 'hit')
  assert.equal(event.slot, 1)
  assert.equal(event.target, 0)
  assert.equal(cache.clip(), null)
  out(0)
  verify(cache, history, event, event.frame - 30)
}
{
  // A throw during the first half second can include the initial snapshot.
  const { game, cache, history, tick, out } = duel()
  game.fighters[0].position.x = -30
  game.fighters[1].position.x = 30
  tick(input('grab'))
  tick()
  tick()
  const event = tick(input('attack')).events.find(e => e.type === 'throw')
  out(1)
  verify(cache, history, event, 0)
}
{
  // The engine still awards a KO after a long, unrelated fall.
  const { cache, tick, out } = duel()
  tick(input('special'))
  for (let i = 0; i < 170; i++) tick()
  const result = out(1)
  assert.equal(result.result.kos[0], 1)
  assert.equal(cache.clip(), null)
}
{
  // A stock lost immediately before timeout need not end a stock battle.
  const { cache, tick, out } = duel({ stocks: 2, timeLimitSeconds: 1 })
  tick(input('special'))
  for (let i = 0; i < 58; i++) tick()
  const s = out(1)
  assert.equal(s.phase, 'finished')
  assert.equal(s.remainingTimeMs, 0)
  assert.equal(s.result.kos[0], 1)
  assert.equal(cache.clip(), null)
}

const hit = (slot, target) => ({ type: 'hit', slot, target, damage: 10 })
const ko = (slot, target, value = 0) => ({ type: 'ko', slot, target, value })
// Synthetic ticks isolate edge cases that require exact simultaneous impacts.
function replay(events, { winner = 0, overtime = Infinity, stocks = [1, 0, 0, 0] } = {}) {
  const cache = createReplayBuffer(), history = []
  const end = Math.max(...Object.keys(events).map(Number))
  for (let frame = 0; frame <= end; frame++) {
    const final = frame === end
    const list = (events[frame] ?? []).map(e => Object.freeze({ ...e, frame }))
    const snap = Object.freeze({
      frame, phase: final ? 'finished' : 'playing', suddenDeath: frame >= overtime,
      winner: final ? winner : null, events: Object.freeze(list),
      fighters: Object.freeze(stocks.map((n, slot) => Object.freeze({ slot, stocks: final ? n : 1 }))),
    })
    cache.push(snap)
    cache.push(snap)
    history.push(snap)
  }
  return { cache, history, clip: cache.clip() }
}

assert.equal(replay({ 1: [hit(0, 1)], 3: [ko(1)] }).clip, null)
assert.equal(replay({ 1: [hit(0, 1)], 3: [ko(1, 1)] }).clip, null)
assert.equal(replay({ 1: [hit(0, 1)], 3: [{ type: 'match-end' }] }).clip, null)
assert.equal(replay({ 1: [hit(0, 1)], 3: [ko(1, 0, 1)] }).clip, null)
assert.equal(replay({ 1: [hit(0, 1)], 3: [ko(1, 0)] }, { stocks: [2, 0, 1] }).clip, null)
assert.equal(replay({ 1: [hit(0, 1)], 2: [hit(2, 1)], 3: [ko(1, 0)] }).clip, null)
assert.equal(replay({ 1: [hit(0, 1)], 3: [ko(1, 0, 1)], 4: [ko(1, 0)] }).clip, null)
assert.equal(replay({ 1: [hit(0, 1)], 2: [{ type: 'respawn', slot: 1 }], 3: [ko(1, 0)] }).clip, null)
assert.equal(replay({ 1: [hit(0, 1), { type: 'sudden-death' }], 2: [ko(1, 0)] }, { overtime: 1 }).clip, null)
assert.equal(replay({ 3: [hit(0, 1)], 124: [ko(1, 0)] }).clip, null)
assert.equal(replay({ 1: [hit(0, 1)], 400: [ko(1, 0)] }).clip, null)
{
  const { cache, history } = replay({ 1: [{ type: 'sudden-death' }], 4: [hit(0, 1)], 6: [ko(1, 0)] }, { overtime: 1 })
  verify(cache, history, history[4].events[0], 1)
}
{
  // Prefer a winning strike over a newer strike credited to a losing player.
  // Ignore the fall of the declared winner even if everyone lost a stock.
  const { cache, history } = replay({
    1: [hit(0, 2)], 2: [hit(0, 3)], 3: [hit(3, 1)], 4: [hit(1, 0)],
    5: [ko(0, 1), ko(1, 3), ko(2, 0), ko(3, 0)],
  }, { stocks: [0, 0, 0, 0] })
  verify(cache, history, history[2].events[0], 0)
}
{
  const { cache, history } = replay({ 10: [hit(3, 1), hit(3, 1), ko(1, 3)] })
  verify(cache, history, history[10].events[1], 0)
}
{
  const { cache, history } = replay({ 250: [hit(0, 1)], 370: [ko(1, 0)] })
  verify(cache, history, history[250].events[0], 220)
}
console.log('Replay buffer passed: tick order, ownership, throws, shared KOs, stale hits, overtime and clock endings')
