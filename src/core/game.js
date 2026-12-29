import { createEscape, doorZ, brakeZ, coachLength } from './escape.js'
import { createImpulses } from './impulses.js'
import { trigger } from './traps.js'
import { createRoute } from './route.js'
import { mumbai } from './mission.js'
import RAPIER from '@dimforge/rapier3d-compat'

export const step = 1 / 60
export const gateZ = -5
export const plate = { x: 0, y: 2.28, z: -15 }
export const weapons = {
  carbine: { size: 20, interval: 0.115, reload: 1.68, damage: 2 },
  pistol: { size: 8, interval: 0.22, reload: 1.25, damage: 1 },
  shotgun: { size: 4, interval: 0.78, reload: 1.65, damage: 3 },
}
const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
export async function initPhysics() {
  await RAPIER.init()
}

function createTrain() {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  world.timestep = step
  function box(x, y, z, w, h, d) {
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(w, h, d).setTranslation(x, y, z),
    )
  }
  box(0, -0.1, -32, 2, 0.1, 38)

  const bag = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(-0.65, 0.32, -7)
      .setAngularDamping(3),
  )
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(0.32, 0.27, 0.2).setFriction(0.18),
    bag,
  )
  return { world, bag }
}

export function createGame(emit = () => {}, mission = mumbai, saved = null) {
  const { world, bag } = createTrain()
  const s = {
    mission,
    phase: 'defend',
    time: mission.seconds,
    elapsed: 0,
    wave: 1,
    kills: 0,
    hits: 0,
    fired: 0,
    player: { x: 0, y: 1.58, z: 0, hp: 100, stamina: 100, invulnerable: 0 },
    weapon: 'pistol',
    ammo: { pistol: 8, shotgun: 4 },
    cooldown: 0,
    reload: 0,
    kick: 0,
    enemies: [],
    runner: null,
    safe: false,
    gate: 0,
    closing: false,
    lure: 0,
    recoil: 0,
    separation: 0,
    aiming: 0,
    lookX: 0,
    lookY: 0,
    sway: 0,
    bag,
    reason: '',
  }
  const physics = createImpulses(world, s)
  function spawn(count) {
    s.enemies = Array.from({ length: count }, (_, i) => ({
      id: i,
      x: (i % 2 ? 1 : -1) * (0.34 + (i % 3) * 0.17),
      z: -6.5 - i * 0.92,
      speed: i % 3 === 1 ? 1.28 : 0.8,
      hp: mission.waves[s.wave - 1]?.hp ?? 1,
      stagger: 0,
      flash: 0,
      fall: 0,
      delay: i * 0.34,
    }))
    emit('wave', s.wave)
  }
  const route = mission.escapeRun
    ? createEscape(s, emit, hit, end, step)
    : mission.route
      ? createRoute(s, emit, hit, end, step, saved)
      : null
  if (!route) spawn(mission.waves[0].count)
  const capacity = () =>
    s.weapon === 'carbine' ? s.mag : weapons[s.weapon].size
  function end(reason) {
    s.reason = reason
    s.phase = reason ? 'lost' : 'won'
    emit(s.phase, reason)
  }
  function reload() {
    if (s.phase !== 'defend' || s.reload || s.ammo[s.weapon] === capacity())
      return
    if (route && s.weapon === 'shotgun' && !s.reserve) {
      emit('noShells')
      return
    }
    s.reload = weapons[s.weapon].reload * (s.loadSpeed || 1)
    emit('reload')
  }
  function hit(e, damage, force = 0, side, critical = false) {
    if (!e.hp) return
    e.critical = !!critical
    e.hp = Math.max(0, e.hp - damage)
    e.stagger = Math.max(
      e.frozen || 0,
      e.kneel || 0,
      e.kind === 'boss' ? 0 : e.kind === 'heavy' ? 0.1 : 0.34,
    )
    if (!e.hp || force)
      physics.launch(e, !e.hp && e.critical ? 9 : force || 3.4, side)
    else if (e.kind !== 'boss') e.z += s.run && e.z > s.player.z ? 0.12 : -0.12
    if (e.windup > 0 && (e.interrupt = (e.interrupt || 0) + damage) >= 8) {
      e.windup = e.age = e.interrupt = 0
      e.stagger = 1.2
      emit('stunned')
    }
    e.flash = 0.12
    if (!e.hp) {
      e.lift = 0
      s.kills++
      if (route) {
        if (e.kind === 'heavy' || e.kind === 'screamer') {
          // Slide the loose shells into the traversable part of the aisle.
          s.drops.push({
            x: Math.max(-0.72, Math.min(0.72, e.x)),
            z: s.run ? e.z : Math.max(s.roof ? -10 : -3.4, e.z),
            life: 15,
          })
        }
        if (
          e.kind === 'boss' ||
          (s.elapsed - s.lastKill < 1.2 && s.elapsed - s.lastCut > 2)
        ) {
          s.lastCut = s.elapsed
          emit('cut')
        }
        if (s.run) {
          s.combo =
            s.elapsed - s.lastKill <= 3.25 && s.chain
              ? Math.min(8, s.combo + 1)
              : 1
          s.bestCombo = Math.max(s.bestCombo, s.combo)
          s.points +=
            (e.critical ? 200 : e.kind === 'heavy' ? 175 : 100) * s.combo
        }
        s.chain++
        s.lastKill = s.elapsed
        s.brake = Math.max(0, s.brake - 0.6)
      }
    }
    emit('impact', e.id)
  }
  function action(type, target = {}) {
    if (type === 'choose') return route?.choose?.(target)
    if (!['defend', 'rescue'].includes(s.phase)) return
    if (s.run && (type === 'lever' || type === 'brake')) return route.interact()
    if (s.opening && type !== 'fire') return
    if (type === 'brake') {
      if (route && !s.brake && s.phase === 'defend')
        bag.applyImpulse({ x: 0.07, y: 0.18, z: -bag.mass() * 7 }, true)
      return route?.brake()
    }
    if (type === 'reload') return reload()
    if (type === 'swap' && s.phase === 'defend') {
      if (route && s.weapon !== 'shotgun' && !s.reserve && !s.ammo.shotgun)
        return emit('noShells')
      s.reload = 0
      s.weapon =
        s.weapon === 'shotgun' ? (route ? 'carbine' : 'pistol') : 'shotgun'
      s.cooldown = 0.28
      emit('swap')
      if (route && s.weapon === 'shotgun' && !s.ammo.shotgun && s.reserve)
        reload()
    }
    if (type === 'kick' && !s.kick) {
      s.kick = 1.5
      for (const e of s.enemies) {
        if (
          e.hp &&
          !e.delay &&
          Math.hypot(e.x - s.player.x, e.z - s.player.z) < 2.2
        ) {
          const broken = !!e.shield
          e.shield = 0
          hit(e, s.phase === 'rescue' ? 0 : 1, s.phase === 'rescue' ? 0 : 5)
          if (broken) emit('shatter')
          if (s.phase === 'rescue') e.z -= 1.25
          if (e.kind === 'boss') e.charge = e.age = e.windup = 0
        }
      }
      emit('kick')
    }
    if (type === 'lever' && s.phase === 'rescue') {
      if (s.gate === 1) {
        if (!s.safe) return end('The passenger was left behind.')
        s.phase = 'escape'
        emit('detach')
      } else {
        s.closing = !s.closing
        emit('lever')
      }
    }
    if (type !== 'fire' || s.cooldown > 0 || s.reload > 0) return
    const weapon = weapons[s.weapon]
    if (!s.ammo[s.weapon]) {
      if (route && s.weapon === 'shotgun' && !s.reserve) {
        action('swap')
        return emit('noShells')
      }
      emit('empty')
      return reload()
    }
    s.ammo[s.weapon]--
    s.fired++
    s.cooldown = weapon.interval
    s.recoil =
      s.weapon === 'shotgun' ? 0.16 : s.weapon === 'carbine' ? 0.052 : 0.085
    s.impact = target.point || null
    s.surface = target.kind === 'enemy' ? 'spore' : 'steel'
    s.kickSide =
      (s.fired % 2 ? 1 : -1) * (0.4 + Math.abs(Math.sin(s.fired * 5)))
    emit('shot', s.weapon)
    if (s.run && target.kind === 'lock') return route.breakLock(target.id)
    if (target.kind === 'trap')
      return trigger(s, s.traps?.[target.id], hit, emit)
    if (
      target.kind === 'relay' &&
      s.chapter === 1 &&
      target.id === s.signal &&
      s.signal < s.wave
    ) {
      s.signal++
      emit('relay')
    }
    if (
      target.kind === 'plate' &&
      (!route || s.phase === 'rescue') &&
      s.gate < 0.95
    ) {
      s.lure = mission.rescue.ringSeconds
      emit('clang')
    }
    if (target.kind === 'bag')
      bag.applyImpulse({ x: 0.25, y: 0.09, z: -0.42 }, true)
    if (target.kind === 'enemy') {
      const e = s.enemies[target.id]
      if (e?.hp) {
        s.hits++
        const critical = target.head && s.phase === 'defend'
        const spread = s.weapon === 'shotgun'
        const broken = e.shield && spread
        if (e.shield && (!e.kneel || spread)) {
          if (spread) {
            e.shield = 0
          } else if (target.leg) {
            e.stagger = e.kneel = 2.4
            emit('kneel')
          } else {
            s.surface = 'steel'
            e.flash = 0.12
            emit('shield')
            return
          }
        }
        const power = spread && route ? 7 + 3 * s.heavy : weapon.damage
        hit(
          e,
          s.phase === 'rescue' ? 0 : critical ? power * 2 : power,
          spread && e.kind !== 'boss' ? 6 : 0,
          undefined,
          critical,
        )
        if (critical) emit('critical')
        if (spread && route) {
          for (const other of s.enemies) {
            if (
              other !== e &&
              other.hp &&
              Math.hypot(other.x - e.x, other.z - e.z) < 2 + s.heavy
            )
              hit(other, 3, 4)
          }
        }
        if (broken) emit('shatter')
      }
    }
  }
  function update(input = {}) {
    s.tracking = input.tracking
    if (s.phase === 'escape') {
      s.separation += step
      if (s.separation >= 2) end('')
      return
    }
    if (s.phase === 'choice' || s.phase === 'won' || s.phase === 'lost') return
    const p = s.player
    s.elapsed += step
    const timed = s.run || !route || s.phase === 'rescue'
    if (timed) s.time -= step
    if (s.run && s.time < 1e-8) {
      s.time = 0
      return end('Time ran out. Reach the red lever in the cab.')
    }
    if (timed && s.time <= 0)
      return end(
        'The train reached ' +
          (s.profile?.station || 'Dadar') +
          ' before separation.',
      )
    for (const k of ['cooldown', 'recoil', 'kick', 'lure'])
      s[k] = Math.max(0, s[k] - step)
    s.punch = Math.max(0, (s.punch || 0) - step)
    p.invulnerable = Math.max(0, p.invulnerable - step)
    if (s.reload > 0) {
      s.reload = Math.max(0, s.reload - step)
      if (!s.reload) {
        const rounds = Math.min(
          capacity() - s.ammo[s.weapon],
          route && s.weapon === 'shotgun' ? s.reserve : Infinity,
        )
        if (route && s.weapon === 'shotgun') s.reserve -= rounds
        s.ammo[s.weapon] += rounds
      }
    }
    if (s.opening) input = {}
    if (s.run) {
      const c = Math.cos(s.lookX),
        t = Math.sin(s.lookX),
        x = input.x || 0,
        z = input.z || 0
      input = { ...input, x: c * x + t * z, z: c * z - t * x }
    }
    const sprint =
      input.sprint && !input.crouch && (input.x || input.z) && p.stamina > 0
    p.stamina = clamp(
      p.stamina + step * (sprint ? -28 : input.sprint ? 0 : 16),
      0,
      100,
    )
    const pace =
      (input.crouch ? 1.25 : sprint ? (s.run ? 4.75 : 4) : s.run ? 2.92 : 2.4) /
      Math.max(1, Math.hypot(input.x || 0, input.z || 0))
    const blend = 1 - Math.exp(-step * 16)
    p.vx = (p.vx || 0) * (1 - blend) + (input.x || 0) * pace * blend
    p.vz = (p.vz || 0) * (1 - blend) + (input.z || 0) * pace * blend
    const width = s.roof ? 1.42 : 0.82
    const px = p.x,
      pz = p.z
    p.x = clamp(p.x + p.vx * step, -width, width)
    // Never let the player walk through a live attacker.
    let limit = s.run
      ? s.coach === 2
        ? brakeZ + 1.48
        : doorZ(s.coach) + (s.open < 0.92 ? 2.15 : 0.65)
      : s.roof
        ? -11
        : s.phase === 'rescue'
          ? -2.8
          : -3.55
    for (const e of s.enemies)
      if (
        e.hp &&
        (!s.run || (!e.stagger && !e.enter)) &&
        e.z < pz &&
        Math.abs(p.x - e.x) < (e.kind === 'boss' ? 1.4 : 0.74)
      )
        limit = Math.max(limit, Math.min(pz, e.z + 0.94))
    let back = s.run ? 1.45 - s.coach * coachLength : s.roof ? 2.3 : 0.7
    if (s.run)
      for (const e of s.enemies)
        if (
          e.hp &&
          !e.delay &&
          !e.stagger &&
          !e.enter &&
          e.z > pz &&
          Math.abs(p.x - e.x) < 0.74
        )
          back = Math.min(back, Math.max(pz, e.z - 0.82))
    if (!s.jump) p.z = clamp(p.z + p.vz * step, limit, back)
    const stride = p.stride || 0
    p.stride = stride + Math.hypot(p.x - px, p.z - pz) * 4.1
    if (Math.floor(stride / Math.PI) !== Math.floor(p.stride / Math.PI))
      emit('footstep', s.roof)
    p.y += ((input.crouch ? 1.08 : 1.58) - p.y) * 0.15
    s.sway = Math.sin(s.elapsed * 1.15)
    bag.resetForces(true)
    bag.addForce({ x: bag.mass() * 5 * s.sway, y: 0, z: 0 }, true)
    physics.tick(step)
    if (route && s.phase === 'defend') return route.update(input)
    if (s.phase === 'defend' && s.enemies.every((e) => !e.hp && e.fall >= 1)) {
      if (s.wave < mission.waves.length) {
        s.wave++
        spawn(mission.waves[s.wave - 1].count)
      } else {
        s.phase = 'rescue'
        s.wave++
        s.runner = { x: 0, z: -13 }
        s.weapon = 'pistol'
        s.reload = s.lure = 0
        s.ammo.pistol = mission.rescue.rounds
        spawn(mission.rescue.count)
      }
    }
    for (const e of s.enemies) {
      e.flash = Math.max(0, e.flash - step)
      if (!e.hp) {
        e.fall = Math.min(1, e.fall + step * 2)
        continue
      }
      if (e.delay > 0 && !s.lure) {
        e.delay -= step
        continue
      }
      if (e.stagger > 0) {
        e.stagger -= step
        continue
      }
      const retreat = s.lure > 0 && e.z < gateZ && s.gate < 0.95
      const limit = s.phase === 'rescue' ? gateZ - 0.45 : p.z - 0.74
      const goal = retreat ? -14 + Math.floor(e.id / 2) * 0.82 : limit
      const speed = retreat ? 3.4 : e.speed
      e.z += clamp(goal - e.z, -speed * step, speed * step)
      if (s.phase === 'rescue') {
        e.x += ((e.id % 2 ? 1 : -1) * 0.67 - e.x) * 0.08
      } else if (p.z - e.z < 3) e.x += (p.x - e.x) * 0.04
      for (const other of s.enemies) {
        if (other === e || !other.hp || Math.abs(other.x - e.x) > 0.48) continue
        if (other.z > e.z && other.z - e.z < 0.73) e.z = other.z - 0.73
      }
      if (!retreat && e.z >= limit - 0.01 && s.gate < 0.85 && !p.invulnerable) {
        p.hp -= s.phase === 'rescue' ? 20 : 12
        p.invulnerable = 1
        emit('hurt')
        if (p.hp <= 0) return end('The infected breached your post.')
      }
    }
    if (s.phase === 'rescue') {
      const r = s.runner
      if (s.safe || (s.lure > 0 && s.gate < 0.65))
        r.z = Math.min(-3.65, r.z + step * 2.1)
      if (!s.safe && r.z > gateZ + 0.35) {
        s.safe = true
        emit('safe')
      }
      if (s.closing && Math.abs(r.z - gateZ) < 0.36 && s.gate > 0.38) {
        s.closing = false
        emit('jam')
      }
      s.gate = clamp(
        s.gate + (s.closing ? step : -step) / mission.rescue.gateSeconds,
        0,
        1,
      )
      if (s.gate === 1 && !s.safe)
        return end('Gate sealed too early. Wait for the yellow vest.')
      if (!s.safe && !s.lure && !s.ammo.pistol)
        return end(
          'Out of rounds. Shoot the yellow plate to draw the crowd away.',
        )
    }
  }
  return { state: s, action, update, dispose: () => world.free() }
}
