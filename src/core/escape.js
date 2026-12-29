import { conduct } from './traps.js'

// Metres from the start. Negative world Z runs toward the locomotive.
export const coachLength = 22
export const brakeZ = -62
export const escapeRun = { id: 'last-brake-v1', seconds: 90, escapeRun: true }
export const stations = ['Coach 01', 'Coach 02', 'Engine cab']
export const doorZ = (i) => -18 - coachLength * i
export function createEscape(s, emit, hit, end, step) {
  const p = s.player
  let next = 1.2,
    serial = 0
  Object.assign(s, {
    run: true,
    roof: false,
    coach: 0,
    clock: 0,
    points: 0,
    combo: 1,
    bestCombo: 1,
    lastKill: -5,
    lastCut: -5,
    chain: 0,
    shock: 0,
    blast: 0,
    damage: 0,
    lightning: 0,
    brake: 0,
    heavy: 0,
    reserve: 2,
    drops: [],
    traps: [],
    locks: [],
    open: 0,
    jump: 0,
    seal: 0,
    weapon: 'carbine',
    mag: 24,
    ammo: { carbine: 24, shotgun: 3 },
    loadSpeed: 0.81,
    nextPass: 6,
    behind: 0,
    burst: true,
  })
  p.max = 100
  function spawn(d, rear = false, force) {
    let id = s.enemies.findIndex((e) => e.fall === 1)
    if (id === -1) id = s.enemies.length
    if (id >= 10) return
    const i = serial++,
      side = (i + s.coach) % 2 ? 1 : -1
    const kind =
      force ||
      (i % 7 === 5
        ? 'heavy'
        : i % 5 === 3
          ? 'crawler'
          : i % 3 === 1
            ? 'walker'
            : 'runner')
    const hp = { runner: 3, heavy: 10, walker: 4, crawler: 3 }[kind]
    const entry = !rear && kind === 'crawler'
    const e = {
      id,
      kind,
      hp,
      max: hp,
      x: side * (entry ? 1.66 : 0.32 + Math.random() * 0.33),
      z: -d,
      side,
      age: 0,
      scale: kind === 'heavy' ? 1.12 : 0.95 + Math.random() * 0.1,
      shield: kind === 'heavy',
      speed: kind === 'runner' ? 3.9 : kind === 'heavy' ? 1.36 : 2.27,
      swing: 0,
      flash: 0,
      fall: 0,
      stagger: 0,
      delay: 0,
      focus: 0,
      evade: 0,
      enter: entry ? 0.65 : 0,
      entry: entry ? 'window' : null,
      lift: entry ? 1.1 : 0,
    }
    s.enemies[id] = e
    if (entry) emit('glass')
  }
  function enter(coach) {
    s.coach = coach
    s.behind = 0
    const base = coach * coachLength
    s.open = 0
    s.locks =
      coach === 2
        ? []
        : Array.from({ length: coach + 1 }, (_, id) => ({
            x: coach ? (id ? 0.53 : -0.53) : 0,
            y: coach && id ? 1.76 : 1.32,
            z: doorZ(coach) + 0.21,
            broken: false,
          }))
    s.traps = [
      { type: 'frost', x: -0.94, y: 1.34, z: -base - 7.8 },
      { type: 'arc', x: 0.62, y: 2.03, z: -base - 13.3 },
    ]
    s.drops = []
    s.enemies = []
    spawn(base + 6.3, false, 'runner')
    spawn(base + 10.4, false, coach === 1 ? 'heavy' : 'walker')
    spawn(base + 15, false, coach === 2 ? 'heavy' : 'runner')
    if (!coach) {
      spawn(-1.54, true, 'walker')
      s.enemies.at(-1).delay = 2.6
    }
    if (coach) {
      s.points += 350 * s.combo
      s.ammo.carbine = s.mag
      s.reserve += 2
      p.hp = Math.min(100, p.hp + 18)
      s.reload = 0
      s.seal = 1
      s.shock = 0.42
      emit('sealed', coach)
    }
  }
  function jump() {
    if (
      s.coach === 2 ||
      s.open < 0.92 ||
      s.jump ||
      p.z - doorZ(s.coach) > 1.9 ||
      Math.abs(p.x) > 0.85
    )
      return false
    s.behind = 0
    s.jump = 0.84
    s.takeoff = p.z
    emit('vault')
    return true
  }
  function interact() {
    if (s.coach !== 2) return jump()
    if (p.z - brakeZ > 1.8 || Math.abs(p.x) > 0.85) return false
    s.points += Math.ceil(s.time) * 25 + 1000
    emit('brake')
    end('')
    return true
  }
  function breakLock(id) {
    const lock = s.locks[id]
    if (!lock || lock.broken) return
    lock.broken = true
    s.points += 125 * s.combo
    emit('shatter')
    if (s.locks.every((l) => l.broken)) emit('lever')
  }
  function move(e) {
    if (e.delay > 0) {
      e.delay = Math.max(0, e.delay - step)
      return
    }
    for (const key of [
      'stagger',
      'flash',
      'kneel',
      'frozen',
      'voltage',
      'evade',
    ])
      if (e[key] > 0) e[key] = Math.max(0, e[key] - step)
    if (!e.hp) {
      e.fall = Math.min(1, e.fall + step * 1.17)
      return
    }
    if (e.stagger > 0 || e.flight > 0) return
    if (e.enter > 0) {
      e.enter = Math.max(0, e.enter - step)
      e.lift = 1.1 * (e.enter / 0.65) ** 0.65
      e.x = e.side * (0.48 + (1.18 * e.enter) / 0.65)
      return
    }
    e.age += step
    const dx = p.x - e.x,
      dz = p.z - e.z,
      dist = Math.hypot(dx, dz)
    const chase = dz < 0
    if (e.kind === 'runner') {
      e.focus = s.tracking === e.id && !e.evade ? e.focus + step : 0
      if (e.focus > 0.5 && dist > 2) {
        e.evade = 1.52
        e.dodge = e.x > 0 ? -1 : 1
      }
    }
    const lane = dist > 3 ? 0.65 * Math.sin(e.age * 2.7 + e.id) : p.x
    e.x +=
      ((e.evade > 1.27 ? e.dodge * 0.79 : lane) - e.x) *
      step *
      (dist < 2 ? 5 : 2.6)
    const speed =
      e.speed * (chase ? 1.12 : 1) * (0.95 + 0.13 * Math.sin(6 * e.age + e.id))
    if (dist > 1) e.z += Math.sign(dz) * Math.min(Math.abs(dz), speed * step)
    for (const other of s.enemies) {
      if (
        other === e ||
        !other.hp ||
        other.delay ||
        other.enter ||
        Math.abs(other.x - e.x) > 0.49
      )
        continue
      const d = other.z - e.z
      if (d * dz > 0 && Math.abs(d) < 0.66) e.z = other.z - Math.sign(d) * 0.66
    }
    if (dist < 1.32 && !s.jump) {
      e.swing += step
      if (e.swing > 0.43) {
        if (!p.invulnerable) {
          p.hp = Math.max(0, p.hp - (e.kind === 'heavy' ? 17 : 10))
          p.invulnerable = 1.04
          s.damage = 0.56
          s.combo = 1
          s.chain = 0
          emit('hurt')
          if (!p.hp)
            end('Overrun in ' + stations[s.coach] + '. Kick to make space.')
        }
        e.swing = 0
        e.z -= Math.sign(dz || 1) * 0.85
      }
    } else e.swing = 0
    if (chase && dist < 5) s.behind++
    e.z = Math.max(
      doorZ(s.coach) + 0.52,
      Math.min(1.65 - s.coach * coachLength, e.z),
    )
  }
  function update(input) {
    s.clock += step
    for (const key of [
      'shock',
      'blast',
      'damage',
      'lightning',
      'seal',
      'passing',
    ])
      if (s[key] > 0) s[key] = Math.max(0, s[key] - step)
    if (s.clock >= s.nextPass) {
      s.nextPass += 23
      s.passing = 3.7
      emit('pass')
    }
    if (s.clock % 7.7 < step) {
      s.lightning = 0.25
      emit('thunder')
    }
    if (s.elapsed - s.lastKill > 3.25) {
      s.combo = 1
      s.chain = 0
    }
    if (s.locks.length && s.locks.every((l) => l.broken))
      s.open = Math.min(1, s.open + step * 2.2)
    if (s.jump) {
      s.jump = Math.max(0, s.jump - step)
      const u = 1 - s.jump / 0.84
      p.x *= 0.88
      p.y = 1.56 + 0.67 * 4 * u * (1 - u)
      p.z = s.takeoff + (-coachLength * (s.coach + 1) - s.takeoff) * u
      if (!s.jump) {
        enter(s.coach + 1)
        next = s.clock + 1
      }
      return
    }
    if (input.sprint && p.vz < -1.5 && p.z - doorZ(s.coach) < 1.18 && jump())
      return
    conduct(s, hit, step)
    for (let i = s.drops.length - 1; i >= 0; i--) {
      const d = s.drops[i]
      if (Math.hypot(d.x - p.x, d.z - p.z) < 1) {
        s.reserve += 2
        emit('shells')
      } else if ((d.life -= step) > 0) continue
      s.drops.splice(i, 1)
    }
    s.behind = 0
    for (const e of s.enemies) {
      move(e)
      if (s.phase === 'lost') return
    }
    s.burst = Math.floor(s.clock / 15) % 2 === 0
    if (s.clock >= next) {
      const base = s.coach * coachLength
      const behind = -p.z > base + 12 || (serial % 3 === 0 && -p.z > base + 3)
      const d = behind
        ? Math.max(base - 1.42, -p.z - 6)
        : Math.min(base + 17, -p.z + 6 + Math.random() * 4)
      spawn(d, behind)
      next = s.clock + (s.burst ? 0.94 : 1.88)
    }
  }
  enter(0)
  return { update, breakLock, interact, brake: interact }
}
