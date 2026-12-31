// One tracker per match. Feed the same simulation ticks as render.events.
// Count actual impacts, not percent deltas: self-damage, healing, respawns and
// the sudden-death reset to 999% are not attacks made by another player.
export function createResultStats(initialSnap) {
  const rows = initialSnap.fighters.map(f => ({
    hits: 0, damage: 0, kos: 0,
    eliminatedAt: f.stocks === 0 ? initialSnap.frame : null,
  }))
  let lastFrame = initialSnap.frame

  function step(snap) {
    if (snap.frame <= lastFrame) return
    for (const event of snap.events ?? []) {
      const { type, slot, target } = event
      if (type === 'ko') {
        // KO events name the fallen player first and the attacker second.
        if (target !== slot && rows[target]) rows[target].kos++
        if (event.value === 0) rows[slot].eliminatedAt ??= event.frame ?? snap.frame
      } else if ((type === 'hit' || type === 'throw') && slot !== target && rows[slot] && rows[target]) {
        const damage = event.damage ?? event.value
        if (!Number.isFinite(damage) || damage <= 0) continue
        rows[slot].hits++
        rows[slot].damage += damage
      }
    }
    // At the time limit the engine clears non-qualifiers without a KO event.
    // Keep earlier eliminations intact, including through sudden death.
    for (const f of snap.fighters) {
      if (f.stocks === 0) rows[f.slot].eliminatedAt ??= snap.frame
    }
    lastFrame = snap.frame
  }

  function standings(finalSnap) {
    const winner = finalSnap.result?.winner ?? finalSnap.winner
    const compare = (a, b) =>
      Number(b.slot === winner) - Number(a.slot === winner) ||
      b.stocks - a.stocks ||
      (rows[b.slot].eliminatedAt ?? 0) - (rows[a.slot].eliminatedAt ?? 0)
    const sorted = [...finalSnap.fighters].sort(compare)
    let rank = 1
    return sorted.map((f, index) => {
      if (index && compare(sorted[index - 1], f) !== 0) rank = index + 1
      const { slot, stocks } = f
      const { damage, hits } = rows[slot]
      const kos = finalSnap.result?.kos?.[slot] ?? rows[slot].kos
      return { slot, rank, kos, stocks, damage, hits }
    })
  }

  return { step, standings }
}
