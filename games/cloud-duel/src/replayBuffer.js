// The engine runs at 60 Hz and retains KO credit much longer than a launch.
// Only replay a recent impact on the same life, with up to 0.5 s of lead-in.
const CAPACITY = 180
const MAX_HIT_AGE = 120
const LEAD = 30

export function createReplayBuffer() {
  const ring = new Array(CAPACITY)
  const at = frame => ring[frame % CAPACITY]
  let first = 0, last = null

  function push(snap) {
    if (last?.frame === snap.frame) return
    if (!last || snap.frame !== last.frame + 1 ||
        snap.suddenDeath !== last.suddenDeath || last.phase === 'countdown') {
      first = snap.frame
    }
    first = Math.max(first, snap.frame - CAPACITY + 1)
    ring[snap.frame % CAPACITY] = snap
    last = snap
  }

  function impact(ko) {
    const limit = Math.max(first, last.frame - MAX_HIT_AGE)
    for (let frame = last.frame; frame >= limit; frame--) {
      const snap = at(frame)
      // The reset event can follow a hit on the same tick. Those hits were
      // made before the arena was reset and cannot be credited in overtime.
      if (snap.events.some(e => e.type === 'sudden-death')) break
      for (let i = snap.events.length - 1; i >= 0; i--) {
        const e = snap.events[i]
        if (e === ko) continue
        if (e.slot === ko.slot && (e.type === 'respawn' || e.type === 'ko')) return null
        if (e.target === ko.slot && (e.type === 'hit' || e.type === 'throw')) {
          // KO.slot is the victim. Hit.slot is the attacker.
          return e.slot === ko.target ? { hit: e, frame } : null
        }
      }
    }
    return null
  }

  function clip() {
    if (last?.phase !== 'finished') return null
    // A KO can coincide with the clock expiring while other players survive.
    if (last.fighters.filter(f => f.stocks > 0).length > 1) return null
    const winner = last.result?.winner ?? last.winner
    // For simultaneous knockouts favor the winner's strike, then the latest
    // impact. If everyone fell together, never replay the winner as the loser.
    const [chosen] = last.events
      .filter(e => e.type === 'ko' && e.value === 0 && e.slot !== winner &&
        e.target != null && e.target !== e.slot)
      .map(impact)
      .filter(Boolean)
      .sort((a, b) => Number(b.hit.slot === winner) - Number(a.hit.slot === winner) ||
        b.frame - a.frame)
    if (!chosen) return null
    const start = Math.max(first, chosen.frame - LEAD)
    const frames = []
    for (let frame = start; frame <= last.frame; frame++) frames.push(at(frame))
    return { frames, hitIndex: chosen.frame - start, hit: chosen.hit }
  }

  return { push, clip }
}
