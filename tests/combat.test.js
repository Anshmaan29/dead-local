import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame, initPhysics, step } from '../src/core/game.js'
import { campaign } from '../src/core/mission.js'
await initPhysics()

function setup(t, chapter, opening = false) {
  const events = []
  const g = createGame((name) => events.push(name), campaign, {
    chapter,
    opening,
    seed: 0.315,
    mods: [],
  })
  t.after(g.dispose)
  const s = g.state
  const tick = (seconds, controls = {}) => {
    for (let i = 0; i < Math.round(seconds / step); i++) g.update(controls)
  }
  const fire = (target = {}) => g.action('fire', target)
  return { g, s, events, tick, fire }
}
test('Playable grille cold open rewards a save, then resets for the roof', (t) => {
  const { s, tick, fire, events } = setup(t, 0, true)
  assert.equal(s.roof, false)
  assert.ok(s.runner)
  fire({ kind: 'enemy', id: 0, head: true })
  tick(3.1)
  assert.equal(s.roof, true)
  assert.equal(s.ammo.carbine, 20)
  assert.equal(s.reserve, 1)
  assert.ok(events.includes('saved'))
})
test('Shotgun is finite, death impulse rotates the actor, drops replenish reserve', (t) => {
  const { g, s, tick, fire } = setup(t, 6)
  g.action('swap')
  tick(0.31)
  const e = s.enemies[0]
  fire({ kind: 'enemy', id: 0, head: true })
  const z = e.z
  tick(0.2)
  assert.ok(e.pose && e.pose.q.x !== 0 && e.z < z)
  assert.equal(s.drops.length, 1)
  tick(0.6)
  fire()
  g.action('reload')
  assert.equal(s.reload, 0)
  const drop = s.drops[0]
  Object.assign(s.player, { x: drop.x, z: drop.z })
  tick(0.04)
  assert.equal(s.reserve, 2)
  g.action('reload')
  tick(1.8)
  assert.equal(s.reserve, 0)
  assert.equal(s.ammo.shotgun, 2)
})
test('CO2 locks movement for three seconds and cannot be reused', (t) => {
  const { s, tick, fire } = setup(t, 1)
  const e = s.enemies[0]
  fire({ kind: 'trap', id: 0 })
  assert.equal(e.frozen, 3)
  tick(2.9)
  fire({ kind: 'trap', id: 0 })
  assert.ok(e.frozen < 0.2)
  tick(0.16)
  assert.equal(e.frozen, 0)
})
test('Live wire chains only through the puddle and switches off', (t) => {
  const { s, tick, fire } = setup(t, 1)
  const [a, b] = s.enemies
  a.z = -2
  fire({ kind: 'trap', id: 1 })
  tick(0.02)
  assert.equal(a.hp, a.max)
  assert.equal(b.hp, b.max - 2)
  tick(2.55)
  assert.equal(s.traps[1].time, 0)
})
test('Roof blast chains kills, fires one cut and throws both infected', (t) => {
  const { s, tick, fire, events } = setup(t, 0)
  fire({ kind: 'trap', id: 0 })
  tick(0.1)
  assert.equal(s.kills, 2)
  assert.ok(s.enemies.every((e) => e.pose))
  assert.equal(events.filter((n) => n === 'cut').length, 1)
})
test('Shield blocks head, legs expose it, kick breaks it', (t) => {
  const { s, g, tick, fire, events } = setup(t, 3)
  const e = s.enemies[0]
  Object.assign(e, { hp: 12, kind: 'heavy', shield: 8, z: -2 })
  fire({ kind: 'enemy', id: 0, head: true })
  assert.equal(e.hp, 12)
  tick(0.15)
  fire({ kind: 'enemy', id: 0, leg: true })
  assert.ok(e.kneel)
  tick(0.15)
  fire({ kind: 'enemy', id: 0, head: true })
  assert.equal(e.hp, 6)
  e.x = 0
  e.z = -1.55
  g.action('kick')
  assert.equal(e.shield, 0)
  assert.ok(events.includes('shatter'))
})
test('Held aim triggers a runner dodge, not an instant sidestep', (t) => {
  const { s, tick } = setup(t, 0)
  const e = s.enemies[0]
  e.kind = 'runner'
  tick(0.45, { tracking: 0 })
  assert.ok(!e.evade)
  tick(0.12, { tracking: 0 })
  assert.ok(e.evade > 0)
})
test('Conductor below half health leaps and telegraphs landing', (t) => {
  const { s, tick, events } = setup(t, 4)
  s.boss.hp = 54
  tick(0.45)
  assert.ok(s.boss.rage && s.boss.lift > 1)
  assert.ok(events.includes('leap'))
  tick(1.1)
  assert.ok(Math.abs(s.boss.lift) < 0.001)
})
test('A push to the hatch can bypass two packs', (t) => {
  const { s, g, tick } = setup(t, 0)
  for (let wave = 1; wave <= 2; wave++) {
    s.spawned = s.stage.count
    for (const e of s.enemies) {
      e.hp = 0
      e.fall = 1
    }
    g.update()
  }
  assert.equal(s.hatch, true)
  s.enemies = []
  s.nextSpawn = 8
  tick(2.65, { z: -1, sprint: true })
  assert.equal(s.phase, 'choice')
})
test('Rafiq repair progresses only nearby and restores the engineer once', (t) => {
  const { s, tick } = setup(t, 3)
  s.enemies = []
  s.nextSpawn = 20
  s.engineer = 44
  tick(2)
  assert.equal(s.repair, 0)
  tick(8, { x: -0.25, z: -1 })
  assert.equal(s.repaired, true)
  assert.equal(s.engineer, 79)
})
test('Braking throws loose baggage and living infected, not just the camera', (t) => {
  const { s, g, tick } = setup(t, 3)
  const e = s.enemies[0]
  const before = e.z
  g.action('brake')
  tick(0.14)
  assert.ok(e.z < before && e.pose)
  assert.ok(s.bag.translation().z < -7)
})
test('A pass repeats after 22–28 seconds and darkness has a warning flash', (t) => {
  const { s, tick, events } = setup(t, 1)
  s.enemies = []
  s.nextSpawn = 90
  tick(4.8)
  assert.ok(s.lightning > 0)
  tick(2)
  assert.ok(s.passing > 0)
  assert.ok(s.passAt >= 28 && s.passAt <= 34)
  tick(28)
  assert.equal(events.filter((n) => n === 'pass').length, 2)
})
test('Closing into the Conductor does not permanently reset his attack', (t) => {
  const { s, tick } = setup(t, 4)
  s.boss.z = -1.45
  tick(0.62)
  assert.equal(s.player.hp, 73)
})
