export function traps(roof) {
  return roof
    ? [
        { type: 'fuel', x: -1.13, y: 0.41, z: -9 },
        { type: 'fuel', x: 1.08, y: 0.41, z: -16 },
      ]
    : [
        { type: 'frost', x: -0.93, y: 1.22, z: -7.7 },
        { type: 'arc', x: 0.58, y: 2.02, z: -9.2 },
      ]
}

export function trigger(s, trap, hit, emit) {
  if (!trap || trap.spent || s.phase !== 'defend') return
  trap.spent = true
  const fuel = trap.type === 'fuel'
  trap.time = fuel ? 0.7 : trap.type === 'arc' ? 2.5 : 3
  emit(trap.type)
  if (fuel) s.blast = 0.48
  for (const e of s.enemies) {
    if (!e.hp || Math.hypot(e.x - trap.x, e.z - trap.z) > (fuel ? 4.8 : 3.8))
      continue
    if (trap.type === 'arc') continue
    hit(e, fuel ? 16 : 1, fuel ? 9 : 4, e.x - trap.x)
    if (!fuel) e.frozen = e.stagger = 3
  }
}

export function conduct(s, hit, step) {
  for (const t of s.traps) {
    if (!(t.time > 0)) continue
    t.time = Math.max(0, t.time - step)
    if (t.type !== 'arc') continue
    for (const e of s.enemies) {
      if (
        !e.hp ||
        Math.abs(e.z - t.z) > 3.65 ||
        Math.abs(e.x) > 1.02 ||
        e.lift > 0.1 ||
        e.voltage > 0
      )
        continue
      hit(e, 2)
      e.voltage = 0.35
    }
  }
}
