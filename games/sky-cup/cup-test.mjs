// node cup-test.mjs — all scenarios start at kick-off and use public inputs.
import assert from 'node:assert/strict'
import { Match, angleDelta, RANGE, LIMIT, HALF_WIDTH } from './src/match.js'
import { BOLT_CD, WARD_CD } from './src/duel.js'
import { gates, end } from './src/stadium.js'

const dt = 1 / 60
const controls = (forward = 0, x = 0, h = 0, boost = false) => ({forward, x, h, boost})
const limit = n => Math.max(-1, Math.min(1, n))
const forward = controls(1), reverse = controls(-1)
function until(m, reached, steer = () => undefined, seconds = 5) {
  for (let i = 0; i < seconds / dt && !m.done && !reached(); i++) m.advance(dt, steer())
  assert.ok(reached(), `Timed out in ${m.phase} at ${m.clock.toFixed(2)} seconds`)
}

{
  const m = new Match()
  const {p, v} = m.player
  const start = p.clone()
  m.advance(.5, forward)
  assert.ok(v.z < -16 && p.z < start.z - 6 && Math.abs(v.x) < .01)
  const brakeAt = p.z, cruise = v.length()
  m.advance(.32)
  assert.ok(v.length() < .1 && brakeAt - p.z < 1)
  m.start(0, 0)
  m.advance(.28, controls(0, 0, 1))
  assert.ok(m.player.p.y > start.y + 2)
  m.advance(.45, controls(0, 0, -1))
  assert.ok(m.player.p.y < start.y - 1)
  m.start(0, 0)
  m.advance(.5, controls(1, 0, 0, true))
  assert.ok(m.boosting && m.player.v.length() > cruise * 1.3 && m.stamina < 1)
  const drained = m.stamina
  m.advance(.2)
  assert.ok(!m.boosting && m.stamina > drained)
}

// Fly a complete circle in either direction. Check both the velocity vector
// and actual displacement, so a camera-only yaw cannot satisfy the test.
for (const dir of [-1, 1]) {
  const m = new Match()
  m.cast('bolt')
  const turn = controls(1, dir)
  for (let quadrant = 1; quadrant <= 4; quadrant++) {
    const target = quadrant * Math.PI / 2
    until(m, () => dir * m.heading >= target, () => turn, 1)
    assert.ok(dir * m.heading - target < .06, 'Turn should be continuous')
    const {p, v} = m.player, prev = p.clone()
    m.advance(dt, turn)
    const delta = p.clone().sub(prev).divideScalar(dt)
    assert.ok(delta.distanceTo(v) < 1 && m.front(v) > 15)
    if (quadrant === 1) assert.ok(dir * v.x > 15)
    if (quadrant === 2) assert.ok(v.z > 15)
    if (quadrant === 3) assert.ok(dir * v.x < -15)
    if (quadrant === 4) assert.ok(v.z < -15)
  }
}

// The first defender steals. Holding S should make a single U-turn, then
// follow the carrier through the lateral and vertical changes of direction.
for (const level of [0, 1, 2]) {
  const m = new Match()
  m.start(level, 0)
  until(m, () => m.sight().pressure > 0, () => forward)
  until(m, () => m.phase === 'defend', () => forward)
  assert.equal(m.thief, 0)
  assert.equal(m.lost, 1)
  m.advance(.30)
  m.aboutFace()
  const chase = () => m.advance(dt, reverse)
  chase()
  assert.ok(m.turn && m.heading > 0 && m.heading < Math.PI / 2)
  for (let i = 1; i < 24; i++) chase()
  assert.ok(!m.turn && Math.abs(m.heading - Math.PI) < .05)
  const gap = m.player.p.distanceTo(m.carrier.p)
  for (let i = 0; i < 17; i++) chase()
  assert.ok(m.player.v.z > 14 && m.player.v.y > 1)
  until(m, () => m.tackleReady, () => reverse, 3)
  assert.ok(m.player.p.distanceTo(m.carrier.p) < gap)
  m.act()
  assert.equal(m.phase, 'attack')
  assert.equal(m.steals, 1)
}

// A second tap immediately after a close steal should turn back upfield.
{
  const m = new Match()
  until(m, () => m.defending, () => forward)
  until(m, () => m.tackleReady, () => reverse)
  assert.ok(m.turn)
  m.act()
  m.aboutFace()
  m.advance(.5)
  assert.equal(m.phase, 'attack')
  assert.ok(!m.turn && Math.abs(angleDelta(0, m.heading)) < .01)
}

{
  const m = new Match()
  m.cast('bolt')
  assert.equal(m.boltCd, BOLT_CD)
  assert.equal(m.hits, 0, 'The spell needs time to travel')
  until(m, () => m.hits === 1, () => forward)
  const victim = m.foes[0], where = victim.p.clone()
  m.advance(.4, forward)
  assert.ok(victim.stun > 0 && victim.v.length() === 0 && victim.p.equals(where))
  m.cast('bolt')
  assert.equal(m.casts, 1, 'No recast while cooling down')
  until(m, () => m.phase === 'defend', () => forward, 6)
  assert.ok(m.player.p.z < -40)
  assert.equal(m.thief, 1, 'The other defender must also be able to steal')
  until(m, () => m.boltCd <= 0)
  assert.equal(victim.stun, 0)
  m.cast('bolt')
  assert.equal(m.casts, 2)
}

{
  const m = new Match()
  until(m, () => !!m.telegraph && m.telegraph.remaining < .4)
  m.cast('ward')
  assert.equal(m.wardCd, WARD_CD)
  until(m, () => m.bolts.some(b => b.enemy))
  until(m, () => m.parries === 1)
  assert.ok(m.ward > 0 && m.hitsTaken === 0 && m.dazed === 0)
  until(m, () => m.parries === 2)
  assert.ok(m.ward === 0 && m.lost === 0 && m.foes[0].stun > 0)
  m.cast('ward')
  assert.equal(m.casts, 1, 'Repelling a tackle should not reset the cooldown')
  until(m, () => m.wardCd <= 0, undefined, 10)
  m.cast('ward')
  assert.equal(m.casts, 2)
}

{
  const m = new Match()
  until(m, () => m.hitsTaken === 1)
  m.advance(.12, forward)
  assert.ok(m.dazed > 0 && m.player.v.length() < 7, 'A hit should slow the rider')
  m.cast('ward')
  assert.equal(m.dazed, 0)
}

// A late pass across the press can be intercepted and converted on the break.
{
  const m = new Match()
  until(m, () => m.sight().near < 4, () => forward)
  m.pass(1)
  assert.equal(m.phase, 'pass')
  until(m, () => m.phase !== 'pass')
  assert.equal(m.phase, 'defend')
  assert.equal(m.interceptions, 1)
  assert.equal(m.passes, 0)
  const stolenAt = m.carrier.p.z
  const lostAt = m.clock
  until(m, () => m.windup, undefined, 16)
  assert.ok(m.windup.b.distanceTo(m.carrier.p) <= RANGE)
  until(m, () => m.phase === 'counterShot', undefined, 2)
  assert.ok(m.clock - lostAt > 8 && m.shot.a.distanceTo(m.shot.b) <= RANGE)
  assert.ok(m.carrier.p.z - stolenAt > 100)
  until(m, () => m.phase === 'result')
  assert.equal(m.against, 10)
  assert.equal(m.score, 0)
}

// Arrive directly in front of the keeper. Compare shooting forwards and
// trying to shoot after a U-turn from the same position.
for (const backwards of [false, true]) {
  const m = new Match()
  m.act()
  assert.equal(m.attempts, 0, 'Cannot shoot from kick-off')
  m.cast('ward')
  until(m, () => m.sight().dist <= 24, () => {
    if(m.player.p.z < -49 && !m.boltCd) m.cast('bolt')
    return forward
  }, 10)
  until(m, () => m.sight().dist <= 14.25, () => controls(1, 0, limit((gates[1][1] - m.player.p.y) / 3), true))
  m.advance(.1)
  assert.equal(m.phase, 'attack')
  assert.equal(m.attempts, 0, 'No automatic shot at the goal line')
  assert.ok(m.sight().aligned && m.sight().guarded && m.sight().inRange)
  if (backwards) {
    m.aboutFace()
    m.advance(.42, reverse)
    assert.ok(!m.sight().pointed)
    m.act()
    assert.equal(m.phase, 'attack')
    assert.equal(m.attempts, 0)
  } else {
    m.act()
    assert.equal(m.phase, 'shot')
    until(m, () => m.phase === 'result')
    assert.equal(m.saved, 1)
    assert.equal(m.score, 0)
    const contact = m.ball.z
    m.advance(.2)
    assert.ok(m.ball.z > contact, 'A save should rebound into play')
  }
}

function steer(m, x, y, z) {
  const p = m.player.p
  const error = angleDelta(Math.atan2(x - p.x, p.z - z), m.heading)
  const fly = Math.abs(error) > .85 ? 0 : limit(Math.hypot(x - p.x, z - p.z) / 3)
  return controls(fly, limit(error * 6), limit((y - p.y) / 3), true)
}

// Draw pressure high, switch wings, and turn toward the unguarded hoop.
function play(m) {
  const p = m.player.p
  if (m.phase === 'attack') {
    const s = m.sight()
    if (m.telegraph && m.wardCd <= 0) m.cast('ward')
    if (s.near < 16 && m.boltCd <= 0) m.cast('bolt')
    const wing = m.keeper.p.x > 0 ? -1 : 1
    if (s.aligned && s.inRange && !s.guarded) m.act()
    else if (Math.abs(p.x) < 6 && p.z > -24 && s.near < 17 && m.passCd <= 0) m.pass(wing)
    else if (Math.abs(p.x) < 6 && p.z > -5) return steer(m, 0, 25, end)
    else {
      const side = Math.abs(p.x) > 6 ? Math.sign(p.x) : wing
      return steer(m, ...gates[side > 0 ? 2 : 0], end)
    }
  } else if (m.phase === 'defend') {
    if (!m.tackleReady) return reverse
    m.act()
  } else if (m.phase === 'chase') {
    if (!m.ready) return steer(m, m.fly.x, m.fly.y, m.fly.z)
    m.act()
  }
}

// A break has to cross the pitch in every round, even with no pursuit.
assert.equal(-2 * end, 280)
assert.ok(LIMIT >= 125 && HALF_WIDTH >= 50)
let conceded = 0, saved = 0
for (const level of [0,1,2]) {
  const m = new Match()
  m.start(level,0)
  until(m,()=>m.defending,()=>forward)
  const from = m.clock
  until(m,()=>m.windup,undefined,16)
  assert.ok(m.windup.left >= .9 && m.carrier.p.distanceTo(m.windup.b) <= RANGE)
  const warningAt=m.clock
  until(m,()=>m.phase==='counterShot',undefined,2)
  assert.ok(m.clock-from > 8 && m.clock-warningAt >= .9)
  assert.ok(m.shot.a.distanceTo(m.shot.b) <= RANGE)
  console.log('Counter', level + 1, (m.clock-from).toFixed(2)+' s', m.shot.a.distanceTo(m.shot.b).toFixed(1)+' m')
  until(m,()=>m.phase==='result')
  assert.equal(m.homeSaves+m.against/10,1)
  conceded+=m.against
  saved+=m.homeSaves
}
assert.ok(conceded > 0 && saved > 0)
// Test the end-to-end approach using the same controls available in play.
for (const boost of [false,true]) {
  const m = new Match()
  m.cast('ward')
  until(m,()=>m.sight().inRange,()=>{
    if (m.player.p.z < -49 && !m.boltCd) m.cast('bolt')
    return controls(1,0,0,boost)
  },9)
  assert.equal(m.lost,0)
  assert.ok(Math.abs(m.clock-(boost?4.93:6.17))<.08)
  console.log(boost?'Sprint':'Cruise',m.clock.toFixed(2)+' s into range')
}
// Pursue late enough to need a spell during the final aiming window.
{
  const m = new Match()
  until(m,()=>m.defending,()=>forward)
  m.advance(3.2)
  until(m,()=>!!m.windup,()=>reverse,12)
  m.cast('bolt')
  until(m,()=>m.hits===1,()=>reverse,1.1)
  assert.equal(m.windup,null)
  until(m,()=>m.tackleReady,()=>reverse,1.65)
  m.act()
  assert.equal(m.phase,'attack')
  assert.equal(m.against,0)
  console.log('Interrupted counter shot and recovered possession')
}
const cup = new Match()
let passes = 0
for (const level of [0, 1, 2]) {
  cup.start(level, 0)
  until(cup, () => cup.done, () => play(cup), 160)
  assert.ok(cup.won && cup.score >= [40, 60, 80][level])
  assert.ok(cup.goals > 0 && cup.caught)
  assert.equal(cup.score, cup.goals * 10 + 20)
  passes += cup.passes
  console.log(`Round ${level + 1} won ${cup.score}–${cup.against}, ${cup.goals} goals and a catch`)
}
assert.ok(passes > 0)
