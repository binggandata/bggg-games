// node tests/platforms.mjs — stage traversal using real 60 Hz inputs.
import { build } from 'esbuild'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'

const result = await build({
  stdin: { resolveDir: fileURLToPath(new URL('../', import.meta.url)), contents: `
    export {createGame} from './src/sbf/engine'
    export {characters} from './src/sbf/generated/openFighterRegistry'
    export {getFighterDefinition} from './src/sbf/roster'
    export {STAGE_IDS,getStageDefinition,stageSurfaceYAt} from './src/sbf/stages'
  ` },
  format: 'esm', write: false, bundle: true,
})
const { createGame, characters, getFighterDefinition, STAGE_IDS, getStageDefinition, stageSurfaceYAt } =
  await import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64'))

const top = p => stageSurfaceYAt(p, p.x)
const left = p => p.x - p.width / 2
const right = p => p.x + p.width / 2
const foot = f => f.position.y - f.size.height / 2
function gameAt(stage, x, y, hero = characters[0]) {
  const players = [hero, characters[0]].map((h, slot) =>
    ({ slot, name: h.name, fighter: h.id, cpu: false, cpuLevel: 2, skin: '00' }))
  const spawnPositions = players.map(({ fighter }, i) => ({
    x: i ? (x < 0 ? 555 : -555) : x,
    y: getFighterDefinition(fighter).size.height / 2 + (i ? 0 : y) + 10,
  }))
  return createGame({ players, stage, stocks: 2, items: false, itemFrequency: 'low' },
    { seed: 45, countdownFrames: 0, spawnPositions })
}
const input = (buttons = [], pressed = buttons) => ({
  held: new Set(buttons), pressed: new Set(pressed), released: new Set(),
  direction: {
    x: buttons.includes('right') - buttons.includes('left'),
    y: buttons.includes('up') - buttons.includes('down'),
  },
})
const idle = input()
function tick(g, controls = idle) {
  const s = g.step([controls, idle]), f = s.fighters[0]
  assert(Number.isFinite(f.position.x + f.position.y))
  if (f.grounded) {
    const support = s.stage.platforms.find(p => p.id === g.fighters[0].supportPlatform)
    assert(support && f.position.x >= left(support) && f.position.x <= right(support),
      'A grounded fighter must be over the visible deck')
    assert.equal(foot(f), top(support))
  }
  return f
}
function land(g, expected) {
  let f
  for (let i = 0; i < 90; i++) {
    f = tick(g)
    if (f.grounded || f.state === 'ko' || f.state === 'ledge') break
  }
  assert(f.grounded && g.fighters[0].supportPlatform === expected.id,
    JSON.stringify([g.config.stage, expected.id, g.fighters[0].supportPlatform, f.state, f.position]))
  return f
}

let surfaces = 0, ascents = 0, drops = 0, returns = 0, runoffs = 0, heldDrops = 0, reentries = 0
for (const id of STAGE_IDS) {
  const stage = getStageDefinition(id)
  const main = stage.platforms.find(p => p.id === 'main')
  const upper = stage.platforms.filter(p => top(p) > 0)
  const lower = stage.platforms.filter(p => top(p) < 0)
  assert(main.width >= 1240 && main.width <= 1480)
  assert.equal(lower.length, 2)
  assert(upper.length >= 3 && upper.length <= 5)
  assert(upper.some(p => top(p) >= 300) && upper.some(p => top(p) <= 175))
  assert.deepEqual(stage.spawns.map(p => p.x), [-213, 213])
  assert(stage.blastZone.top > Math.max(...upper.map(top)) + 320)
  for (const p of stage.platforms) {
    assert(left(p) > stage.blastZone.left + 180 && right(p) < stage.blastZone.right - 180)
    for (const x of [left(p) + 1, p.x, right(p) - 1]) {
      const g = gameAt(id, x, top(p))
      land(g, p)
      for (let i = 0; i < 15; i++) assert(tick(g).grounded)
      surfaces++
    }
    if (p === main) continue
    // The old landing tolerance could leave the foot pivot hanging in space.
    for (const x of [left(p) - 1, right(p) + 1]) {
      const g = gameAt(id, x, top(p))
      for (let i = 0; i < 12; i++) {
        tick(g)
        assert.notEqual(g.fighters[0].supportPlatform, p.id)
      }
    }
    const g = gameAt(id, p.x, top(p))
    land(g, p)
    assert(!tick(g, input(['down'])).grounded)
    const below = stage.platforms.filter(q =>
      top(q) < top(p) && p.x >= left(q) && p.x <= right(q)).sort((a, b) => top(b) - top(a))[0]
    if (below) land(g, below)
    else {
      let f
      for (let i = 0; i < 90; i++) {
        f = tick(g)
        if (f.state === 'ko') break
      }
      assert.equal(f.state, 'ko')
    }
    drops++
  }
  for (const p of upper) {
    assert.equal(p.kind, 'platform')
    assert(Math.abs(p.x) < right(main))
    assert(p.width >= 300)
    for (const hero of characters) {
      const g = gameAt(id, p.x, 0, hero)
      land(g, main)
      let f, jumped = false, doubled = false, cleared = false
      for (let i = 0; i < 110; i++) {
        const again = top(p) >= 300 && jumped && !doubled && f.velocity.y <= 35
        if (again) doubled = true
        f = tick(g, i === 0 || again ? input(['jump']) : (i < 10 ? input(['jump'], []) : idle))
        if (!f.grounded) jumped = true
        if (foot(f) > top(p)) cleared = true
        if (jumped && f.grounded) break
      }
      assert(cleared && f.grounded && g.fighters[0].supportPlatform === p.id,
        JSON.stringify([id, hero.id, p.id, f.position, foot(f), 'ascent']))
      ascents++
      // Holding down skips intermediate shelves and stops at the solid floor.
      for (let i = 0; i < 50; i++) {
        f = tick(g, input(['down'], i ? [] : ['down']))
        if (f.grounded) break
      }
      assert.equal(g.fighters[0].supportPlatform, main.id)
      heldDrops++
    }
  }
  for (const p of lower) {
    const sign = Math.sign(p.x), edge = right(main), inner = Math.abs(p.x) - p.width / 2
    const inward = sign < 0 ? 'right' : 'left', outward = sign > 0 ? 'right' : 'left'
    assert(p.width >= 220 && inner > edge + 29)
    assert(top(p) >= -180 && top(p) <= -145)
    assert(stage.blastZone.bottom < top(p) - 200)
    // Recover from below the shelf with an air jump through its underside.
    for (const hero of characters) {
      const rescue = gameAt(id, p.x, top(p) - 116, hero)
      const airJump = tick(rescue, input(['jump']))
      assert(airJump.velocity.y > 0 && foot(airJump) < top(p))
      land(rescue, p)
      reentries++
      // An ordinary run off either end reaches the outer shelf without having
      // to cancel an automatic ledge grab. Braking starts once the shelf is near.
      const run = gameAt(id, sign * (edge - 100), 0, hero)
      land(run, main)
      let f, leftDeck = false
      for (let i = 0; i < 90; i++) {
        f = tick(run, !f || Math.abs(f.position.x) < inner + 20 ? input([outward], i ? [] : [outward]) : idle)
        if (!f.grounded) leftDeck = true
        if (leftDeck && f.grounded) break
      }
      assert.equal(run.fighters[0].supportPlatform, p.id, [id, hero.id, p.id, 'runoff', f.state, f.position.x].join('/'))
      runoffs++
    }
    for (const hero of characters) for (const runUp of [false, true]) {
      // Return by a single full jump with horizontal input. No ledge warp,
      // second jump, recovery spell or hidden platform is needed.
      const g = gameAt(id, runUp ? p.x : sign * (inner + 32), top(p), hero)
      land(g, p)
      if (runUp) {
        for (let i = 0; i < 28 && Math.abs(g.fighters[0].position.x) > inner + 42; i++) {
          const step = tick(g, input([inward], i ? [] : [inward]))
          assert(step.grounded)
        }
      }
      let jumped = false, f
      for (let i = 0; i < 90; i++) {
        f = tick(g, input(i < 10 ? [inward, 'jump'] : [inward], i ? [] : [inward, 'jump']))
        if (!f.grounded) jumped = true
        if (jumped && f.grounded) break
      }
      assert(jumped && g.fighters[0].supportPlatform === main.id,
        JSON.stringify([id, hero.id, p.id, 'return', f.position, f.state]))
      returns++
    }
  }
}
assert.equal(ascents, heldDrops)
assert.equal(reentries, runoffs)
assert.equal(returns, runoffs * 2)
console.log({ fighters: characters.length, arenas: STAGE_IDS.length, surfaces, ascents, drops, heldDrops, runoffs, reentries, returns })
