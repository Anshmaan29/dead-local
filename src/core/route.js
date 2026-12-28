import { traps, conduct } from './traps.js'
import { perks } from './mission.js'

// One continuous train ride. Checkpoints contain only the last loadout and totals.
export function createRoute(s, emit, hit, end, step, saved) {
  const p = s.player
  Object.assign(s, {
    chapter: 0,
    stop: 0,
    elapsed: 0,
    mods: [],
    seed: Math.random(),
    engineer: 100,
    ...saved,
  })
  function rand() {
    s.seed = (s.seed * 1664525 + 1013904223 / 4294967296) % 1
    return s.seed
  }
  function start(index) {
    s.chapter = index
    s.stage = s.mission.route[index]
    if (s.mission.endless) {
      const pace = Math.max(0.42, 1 - s.stop * 0.045)
      s.stage = { ...s.stage, interval: s.stage.interval * pace }
    }
    s.roof = !!s.stage.roof
    s.phase = 'defend'
    s.reserve = 0
    s.drops = []
    s.traps = traps(s.roof)
    s.passAt = 5 + index
    s.passing = s.lightning = s.blast = 0
    s.lastCut = -5
    s.lookX = s.lookY = 0
    s.weapon = 'carbine'
    s.mag = 20 + 8 * s.mods.filter((m) => m === 'drum').length
    s.loadSpeed = 0.78 ** s.mods.filter((m) => m === 'spring').length
    s.brakeSpeed = 1.28 ** s.mods.filter((m) => m === 'battery').length
    s.heavy = s.mods.filter((m) => m === 'slug').length
    s.ammo = { carbine: s.mag, pistol: 8, shotgun: 2 }
    p.max = 100 + 15 * s.mods.filter((m) => m === 'med').length
    Object.assign(p, {
      x: 0,
      z: 0,
      y: 1.58,
      vx: 0,
      vz: 0,
      stride: 0,
      hp: Math.min(p.max, s.entryHP ?? 100),
      invulnerable: 0,
    })
    s.checkpoint = {
      chapter: index,
      seed: s.seed,
      kills: s.kills,
      elapsed: s.elapsed,
      mods: [...s.mods],
      fired: s.fired,
      hits: s.hits,
      entryHP: p.hp,
    }
    Object.assign(s, {
      clock: 0,
      hatch: false,
      repair: 0,
      repaired: false,
      wave: 1,
      brake: 0,
      shock: 0,
      beam: 0,
      arm: 0,
      safeLane: 0,
      signal: 0,
      damage: 0,
      gate: 0,
      lure: 0,
      reload: 0,
      recoil: 0,
      cooldown: 0,
      kick: 0,
      engineer: 100,
      runner: index === 3 ? { x: -0.81, z: -4.27 } : null,
      enemies: [],
      spawned: 0,
      nextSpawn: 0.4,
      boss: null,
      aiming: 0,
      chain: 0,
      lastKill: -5,
      arenaTime: 0,
    })
    // A single off-centre supply case rewards a risky push along the roof.
    s.kit =
      s.roof && index !== 4
        ? { x: s.seed > 0.5 ? 1.02 : -1.02, z: -4.5 - 3 * s.seed }
        : null
    if (s.opening) {
      s.roof = false
      s.traps = []
      s.kit = null
      s.gate = 0.98
      p.z = -2.7
      s.runner = { x: -0.63, z: -4.37 }
      Object.assign(add(0, 'runner'), { x: 0.08, z: -5.7, hp: 4 })
      return
    }
    startPack()
    emit('stage', index)
  }
  function add(id, kind, initial = false) {
    const roof = s.roof
    const boss = kind === 'boss',
      heavy = kind === 'heavy'
    const side = rand() > 0.5 ? 1 : -1
    const hp = boss
      ? 110 + Math.min(120, s.stop * 10)
      : heavy
        ? 10
        : kind === 'runner'
          ? 2
          : kind === 'crawler'
            ? 3
            : 4
    const scale = boss ? 1.69 : heavy ? 1.16 : 0.9 + rand() * 0.16
    const e = {
      id,
      kind,
      scale,
      shield: heavy,
      focus: 0,
      lift: 0,
      hp,
      max: hp,
      x: side * (0.24 + rand() * (roof ? 1.16 : 0.49)),
      z: initial ? -7 - id * 2.1 : roof ? -14 - rand() * 6 : -12 - rand() * 1.5,
      side,
      age: 0,
      speed:
        (kind === 'runner'
          ? 3.25
          : heavy
            ? 0.89
            : kind === 'crawler'
              ? 1.83
              : 1.21) *
        (0.9 + 0.25 * rand()) *
        (1 + Math.min(0.65, s.stop * 0.045)),
      swing: 0,
      flash: 0,
      fall: 0,
      stagger: 0,
      delay: 0,
      charge: 0,
      windup: 0,
    }
    if (!initial && kind === 'crawler' && roof) {
      e.x = side * 1.65
      e.z = p.z - 5 - rand() * 4
      e.climb = 1
    }
    if (!roof && !initial && (kind === 'crawler' || kind === 'runner')) {
      e.entry = kind === 'runner' ? 'vault' : rand() < 0.5 ? 'window' : 'rack'
      e.x = side * (e.entry === 'rack' ? 1.34 : 1.72)
      e.z = -6.9 - 2 * Math.floor(rand() * 3)
      e.enter = 0.86
      e.lift = e.entry === 'rack' ? 1.93 : e.entry === 'window' ? 1.15 : 0.43
      e.originX = e.x
      e.originY = e.lift
      emit(e.entry === 'window' ? 'glass' : 'vault', side)
    }
    if (roof && initial) e.z += Math.min(0, p.z)
    if (roof && !initial && !e.climb) e.z = Math.min(e.z, p.z - 6)
    if (boss) {
      e.z = -13
      e.x = 0
      s.boss = e
    }
    s.enemies[id] = e
    s.spawned++
    return e
  }
  function spawn(id, first = false) {
    const r = rand()
    const kind =
      s.spawned === 0 && s.chapter === 4
        ? 'boss'
        : s.chapter === 0 && s.wave === 1 && first
          ? 'walker'
          : r < 0.29
            ? 'runner'
            : r < 0.49
              ? 'crawler'
              : r < 0.67 && s.chapter > 0
                ? 'heavy'
                : 'walker'
    if (s.chapter === 6 && s.spawned % 4 === 0) {
      const e = add(id, 'screamer', first)
      e.hp = e.max = 8
      e.cry = 6
      e.speed = 0.75
      emit('alarm')
    } else add(id, kind, first)
  }
  function startPack() {
    s.spawned = 0
    s.enemies = []
    s.nextSpawn = 1.1
    if (s.chapter === 0 && s.wave === 3) {
      s.hatch = true
      emit('hatch')
    }
    for (let i = 0; i < (s.chapter === 4 ? 1 : 2); i++) spawn(i, true)
    emit('pack', s.wave)
  }
  function cleared() {
    if (s.chapter === s.mission.route.length - 1) {
      s.phase = 'rescue'
      s.traps = []
      s.drops = []
      s.weapon = 'pistol'
      s.ammo.pistol = 3
      s.runner = { x: 0, z: -13 }
      s.damage = 0
      s.gate = s.reload = s.lure = s.cooldown = 0
      s.time = 35
      s.enemies = []
      for (let i = 0; i < 8; i++) {
        const e = add(i, 'walker')
        e.x = i % 2 ? 0.64 : -0.64
        e.z = -7 - 0.95 * i
        e.speed = 0.64
      }
      emit('rescue')
      return
    }
    s.phase = 'choice'
    s.choices = [
      perks[s.chapter % perks.length],
      perks[(s.chapter + 2) % 5],
      perks[(s.chapter + 3) % 5],
    ]
    if (s.mission.endless) {
      const pool = [0, 1, 2, 3, 5, 6].filter((n) => n !== s.chapter)
      s.choices = s.choices.map((item, i) => {
        const next =
          (s.stop + 2) % 5 === 0
            ? 4
            : pool.splice(Math.floor(rand() * pool.length), 1)[0]
        return { ...item, next }
      })
    }
    emit('cleared')
  }
  function choose(id) {
    if (s.phase !== 'choice' || !s.choices.some((m) => m.id === id)) return
    if (s.mission.endless) {
      s.stop++
      // Replace the oldest piece of gear to keep trade-offs meaningful.
      if (s.mods.length >= 5) s.mods.shift()
    }
    s.mods.push(id)
    s.entryHP = p.hp + 25 + (id === 'med' ? 45 : 0)
    start(
      s.mission.endless
        ? s.choices.find((c) => c.id === id).next
        : s.chapter + 1,
    )
  }
  function hurt(n) {
    if (p.invulnerable) return
    p.hp = Math.max(0, p.hp - n)
    p.invulnerable = 0.8
    s.damage = 0.55
    emit('hurt')
    if (!p.hp) end('The infected broke through.')
  }
  function brake() {
    if (s.brake > 0 || s.phase !== 'defend') return
    s.shock = 0.65
    s.brake = 12
    emit('brake')
    for (const e of s.enemies) {
      if (!e.hp) continue
      hit(e, 2, e.kind === 'boss' ? 3 : 7)
      e.age = e.charge = e.windup = e.interrupt = 0
      e.stagger = 1.6
      e.jump = e.lift = 0
    }
  }
  function move(e) {
    e.flash = Math.max(0, e.flash - step)
    if (!e.hp) {
      e.fall = Math.min(1, e.fall + step * 1.15)
      return
    }
    for (const key of ['kneel', 'frozen', 'voltage', 'evade'])
      if (e[key] > 0) e[key] = Math.max(0, e[key] - step)
    if (e.flight > 0) {
      e.enter = e.lift = e.jump = 0
      e.stagger = Math.max(0, e.stagger - step)
      return
    }
    if (e.enter > 0) {
      e.enter = Math.max(0, e.enter - step)
      const u = 1 - e.enter / 0.86
      e.x = e.originX * (1 - u) + e.side * 0.54 * u
      e.lift =
        e.originY * (1 - u * u) +
        Math.sin(u * Math.PI) * (e.entry === 'vault' ? 0.58 : 0.12)
      e.z += step * 1.85
      return
    }
    if (e.kind === 'runner') {
      e.focus = s.tracking === e.id && !e.evade ? e.focus + step : 0
      if (e.focus > 0.5 && p.z - e.z > 2) {
        e.evade = 1.8
        e.dodge = e.x > 0 ? -1 : 1
        e.focus = 0
      }
    }
    if (e.stagger > 0) {
      e.stagger -= step
      return
    }
    if (e.cry > 0) {
      e.cry -= step
      if (e.cry <= 0) {
        hurt(18)
        e.cry = 6
      }
    }
    e.age += step
    if (e.climb > 0) {
      e.climb = Math.max(0, e.climb - step)
      return
    }
    const boss = e.kind === 'boss'
    if (boss && e.hp < e.max * 0.5 && !e.rage) {
      e.rage = true
      e.windup = e.charge = 0
      e.age = 0
      e.nextLeap = 0
      s.lightning = 0.38
      emit('rage')
    }
    if (e.rage) {
      e.nextLeap -= step
      if (e.nextLeap <= 0) {
        e.jump = 1.45
        e.nextLeap = 5.2
        e.takeoff = e.z
        e.from = e.x
        e.land = e.x > 0 ? -1.1 : 1.1
        e.windup = e.charge = e.age = 0
        emit('leap')
      }
      if (e.jump > 0) {
        e.jump = Math.max(0, e.jump - step)
        const u = 1 - e.jump / 1.45
        e.lift = 2.65 * Math.sin(Math.PI * u)
        e.x = e.from + (e.land - e.from) * u
        e.z = e.takeoff + (p.z - 3 - e.takeoff) * u - 7 * Math.sin(Math.PI * u)
        if (!e.jump) {
          s.blast = 0.36
          if (Math.abs(p.x - e.land) < 0.82) hurt(19)
          emit('slam')
        }
        return
      }
    }
    const xGoal = s.chapter === 3 ? -0.64 : p.x
    const zGoal = s.chapter === 3 ? -4.7 : p.z - (boss ? 2 : 1.15)
    const distance = zGoal - e.z
    const lane = s.roof ? 1.35 : 0.72
    const weaving =
      distance > 2
        ? Math.sin(e.age * (e.kind === 'runner' ? 3 : 1.2) + e.id * 4) * lane
        : 0
    e.x +=
      Math.min(1, step * (distance < 2 ? 4 : 1.55)) *
      ((distance > 2 ? weaving : xGoal) - e.x)
    if (e.evade > 1.53) e.x += (e.dodge * lane - e.x) * 0.21
    if (
      boss &&
      (e.age > (e.rage ? 2.65 : 5.5) ||
        (!e.rage && !e.charged && e.hp < e.max * 0.8)) &&
      !e.windup &&
      !e.charge
    ) {
      e.interrupt = 0
      e.charged = true
      e.windup = e.rage ? 0.85 : 1.75
      emit('charge')
    }
    if (e.windup > 0) {
      e.windup -= step
      if (e.windup <= 0) e.charge = 1.5
      return
    }
    if (!e.warned && distance < 3 && !boss) {
      e.warned = true
      emit('snarl', e.x - p.x)
    }
    const leap = distance < 2.8 && e.kind === 'runner'
    if (distance > 0)
      e.z += Math.min(
        distance,
        step *
          (e.charge > 0
            ? 9
            : leap
              ? 5.7
              : e.speed * (0.9 + 0.25 * Math.sin(e.age * 4 + e.id))),
      )
    e.charge = Math.max(0, e.charge - step)
    // Passing an attacker on the other side of the roof evades the swing.
    if (distance < -0.22 && s.chapter !== 3) {
      e.z = Math.min(e.z, p.z - 0.68)
      if (Math.abs(e.x - p.x) > 0.78) {
        e.swing = 0
        e.stagger = 0.46
        e.z = p.z - 1.85
        e.charge = e.age = 0
        return
      }
    }
    if (distance <= 0.01 && Math.abs(e.x - xGoal) < (boss ? 1.1 : 0.72)) {
      e.swing += step
      if (e.swing > 0.46) {
        if (s.chapter === 3) {
          s.engineer -= 12
          emit('hurt')
          if (s.engineer <= 0) end('The engineer was overwhelmed.')
        } else hurt(boss ? 27 : e.kind === 'heavy' ? 17 : 10)
        e.swing = 0
        e.z -= boss ? 9 : 1.4
        e.age = e.charge = 0
      }
    } else e.swing = 0
  }
  function update() {
    if (s.opening) {
      s.clock += step
      const e = s.enemies[0]
      if (e.hp) {
        e.flash = Math.max(0, e.flash - step)
        e.z =
          -5.68 + 0.43 * Math.sin((Math.min(1, s.clock * 2.6) * Math.PI) / 2)
        e.swing = 0.45 * Math.sin(s.clock * 4) ** 2
        if (!e.slammed && s.clock > 0.34) {
          e.slammed = true
          emit('slam')
          s.blast = 0.27
        }
      } else move(e)
      s.blast = Math.max(0, s.blast - step)
      if (s.clock >= 3) {
        s.opening = false
        const saved = e.hp === 0
        start(0)
        if (saved) {
          s.reserve++
          emit('saved')
        }
      }
      return
    }
    // A push through the swarm can bypass the second half of the roof.
    if (s.hatch && p.z < -8.4 && Math.abs(p.x) < 0.86) return cleared()
    // Repair alongside Rafiq to skip the final pack. Leaving pauses the repair.
    if (
      s.chapter === 3 &&
      !s.repaired &&
      Math.hypot(p.x - s.runner.x, p.z - s.runner.z) < 1.55
    ) {
      s.repair = Math.min(1, s.repair + step / 6)
      if (s.repair === 1) {
        s.repaired = true
        s.engineer = Math.min(100, s.engineer + 35)
        emit('fixed')
      }
    }
    conduct(s, hit, step)
    for (let i = s.drops.length - 1; i >= 0; i--) {
      const d = s.drops[i]
      d.life -= step
      if (Math.hypot(d.x - p.x, d.z - p.z) < 1.05) {
        s.reserve += 2
        emit('shells')
      } else if (d.life > 0) continue
      s.drops.splice(i, 1)
    }
    if (s.kit && Math.hypot(p.x - s.kit.x, p.z - s.kit.z) < 0.92) {
      p.hp = Math.min(p.max, p.hp + 25)
      s.ammo.carbine = s.mag
      s.brake = 0
      s.reserve += 3
      s.kit = null
      emit('kit')
    }
    s.clock += step
    s.arenaTime += step
    if (s.clock >= s.passAt) {
      s.passAt += 22 + Math.floor(rand() * 7)
      s.passing = 3.7
      emit('pass')
    }
    if (s.passing > 0) s.passing = Math.max(0, s.passing - step)
    if (
      ((s.chapter === 1 && s.signal < 3) || s.boss?.rage) &&
      s.clock % 4.7 < step
    ) {
      s.lightning = 0.31
      emit('thunder')
      for (const e of s.enemies)
        if (e.hp && !e.stagger && !e.enter && p.z - e.z > 3.6) e.z += 1.5
    }
    s.brake = Math.max(0, s.brake - step * s.brakeSpeed)
    for (const key of ['shock', 'damage', 'lightning', 'blast'])
      s[key] = Math.max(0, s[key] - step)
    if (s.elapsed - s.lastKill > 2.4) s.chain = 0
    if (s.chapter === 5) {
      const remaining = 7.5 - (s.clock % 7.5)
      if (remaining < 2.9 && !s.arm) {
        s.safeLane = rand() < 0.5 ? 1 : -1
        emit('alarm')
      }
      if (remaining > 7 && s.arm > 0 && p.x * s.safeLane < 0.3) hurt(32)
      s.arm = remaining < 2.9 ? remaining : 0
      if (s.clock >= s.stage.duration && s.phase !== 'lost') return cleared()
    }
    if (s.chapter === 2) {
      const next = 10 - (s.clock % 10)
      if (next < 2.35 && s.beam === 0) emit('duck')
      if (next > 9 && s.beam > 0 && p.y > 1.26) hurt(26)
      s.beam = next < 2.35 ? next : 0
      if (s.clock >= s.stage.duration && s.phase !== 'lost') return cleared()
    }
    for (const e of s.enemies) {
      move(e)
      if (s.phase === 'lost') return
      if (!e.hp) continue
      for (const other of s.enemies) {
        if (other === e || !other.hp || Math.abs(other.x - e.x) > 0.49) continue
        if (other.z > e.z && other.z - e.z < 0.7 && !e.charge)
          e.z = other.z - 0.7
      }
    }
    if (s.boss && !s.boss.hp) {
      if (s.boss.fall === 1) cleared()
      return
    }
    const continuous = s.stage.duration || s.chapter === 4
    if (s.spawned < s.stage.count || continuous) {
      s.nextSpawn -= step
      if (s.nextSpawn <= 0) {
        let slot = s.enemies.findIndex((e) => e.fall >= 1)
        if (slot < 0) slot = s.enemies.length
        if (slot < (s.boss ? 4 : 8)) {
          spawn(slot)
          s.nextSpawn = s.stage.interval * (0.8 + rand() * 0.65)
        }
      }
    } else if (s.enemies.every((e) => e.fall === 1)) {
      if (s.chapter === 1 && s.signal < s.wave) return
      if (s.wave >= s.stage.waves - (s.repaired ? 1 : 0)) return cleared()
      s.wave++
      startPack()
    }
  }
  start(s.chapter)
  return { update, brake, choose }
}
