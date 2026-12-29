import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createGame, initPhysics, step } from '../src/core/game.js'
import { escapeRun, doorZ, brakeZ } from '../src/core/escape.js'
import { score } from '../src/core/mission.js'

await initPhysics()
function start(t, emit) {
  const g = createGame(emit, escapeRun)
  t.after(() => g.dispose())
  return g
}

test('Escape requires movement, all three lock shots, both jumps and a manual brake pull', (t) => {
  const events = []
  const g = start(t, (e) => events.push(e))
  const s = g.state
  assert.equal(g.action('lever'), false)
  for (let tick = 0; tick < 60 * 70 && s.phase === 'defend'; tick++) {
    const gap = s.player.z - doorZ(s.coach)
    if (!s.jump && !s.cooldown && !s.reload) {
      const e = s.enemies
        .filter((e) => e.hp && !e.delay)
        .sort(
          (a, b) => Math.abs(a.z - s.player.z) - Math.abs(b.z - s.player.z),
        )[0]
      const lock = s.locks.findIndex((l) => !l.broken)
      if (e && Math.abs(e.z - s.player.z) < 5)
        g.action('fire', {
          kind: 'enemy',
          id: e.id,
          head: !e.shield || !!e.kneel,
          leg: e.shield && !e.kneel,
        })
      else if (gap < 5 && lock >= 0)
        g.action('fire', { kind: 'lock', id: lock })
    }
    if (s.coach === 2 && gap <= 1.8) {
      assert.equal(s.phase, 'defend')
      assert.ok(s.player.z <= brakeZ + 1.8)
      assert.equal(g.action('lever'), true)
    }
    g.update({ z: -1, sprint: true })
  }
  assert.equal(s.phase, 'won')
  assert.equal(events.filter((e) => e === 'vault').length, 2)
  assert.equal(events.filter((e) => e === 'sealed').length, 2)
  assert.equal(events.filter((e) => e === 'brake').length, 1)
  assert.ok(s.kills >= 3 && score(s) > 1000)
  const final = score(s)
  g.action('lever')
  assert.equal(score(s), final)
})
test('Closed door stops sprint and jump, broken lock still needs an approach', (t) => {
  const g = start(t),
    s = g.state
  s.player.z = -17
  s.enemies = []
  for (let i = 0; i < 30; i++) g.update({ z: -1, sprint: true })
  assert.ok(s.player.z > doorZ(0))
  assert.equal(g.action('lever'), false)
  s.player.z = -10
  g.action('fire', { kind: 'lock', id: 0 })
  for (let i = 0; i < 36; i++) g.update()
  assert.equal(s.open, 1)
  assert.equal(g.action('lever'), false)
  s.player.z = -17
  assert.equal(g.action('lever'), true)
  for (let i = 0; i < 55; i++) g.update()
  assert.equal(s.coach, 1)
  assert.equal(s.locks.length, 2)
  g.action('fire', { kind: 'lock', id: 1 })
  for (let i = 0; i < 50; i++) g.update({ z: 1 })
  assert.equal(s.open, 0)
  assert.ok(s.player.z < -20)
})
test('Rear attackers, turning, headshot combos and expired chains', (t) => {
  const g = start(t),
    s = g.state
  s.lookX = Math.PI
  for (let i = 0; i < 10; i++) g.update({ z: -1 })
  assert.ok(s.player.z > 0)
  for (const id of [0, 1]) {
    g.action('fire', { kind: 'enemy', id, head: true })
    for (let i = 0; i < 9; i++) g.update()
  }
  assert.equal(s.combo, 2)
  assert.equal(score(s), 600)
  assert.ok(s.enemies[0].pose)
  s.player.invulnerable = 10
  let rear = false
  for (let i = 0; i < 4 / step; i++) {
    g.update()
    rear ||= s.behind > 0
  }
  assert.ok(rear)
  assert.equal(s.combo, 1)
  assert.equal(s.bestCombo, 2)
})
test('Escape has a hard 90 second limit and alternating 15 second bursts', (t) => {
  const g = start(t),
    s = g.state
  s.player.invulnerable = 200
  for (let i = 1; i <= 90 / step; i++) {
    g.update()
    if (i === 901) assert.equal(s.burst, false)
    if (i === 1801) assert.equal(s.burst, true)
    if (i === 5399) assert.equal(s.phase, 'defend')
  }
  assert.equal(s.time, 0)
  assert.equal(s.phase, 'lost')
  assert.match(s.reason, /Time ran out/)
})
test('Commuter is a compressed skinned model with joint animations', () => {
  const f = readFileSync(
    new URL('../public/models/commuter.glb', import.meta.url),
  )
  const gltf = JSON.parse(f.subarray(20, 20 + f.readUInt32LE(12)))
  const mesh = gltf.meshes[0].primitives[0]
  assert.ok(mesh.extensions.KHR_draco_mesh_compression)
  assert.ok(
    mesh.attributes.JOINTS_0 != null && mesh.attributes.WEIGHTS_0 != null,
  )
  const joints = gltf.skins[0].joints
  assert.ok(joints.length >= 16)
  for (const name of ['Sprint', 'Stagger', 'Lunge', 'Death']) {
    const clip = gltf.animations.find((c) => c.name === name)
    assert.ok(
      clip.channels.filter((c) => joints.includes(c.target.node)).length >= 4,
      name,
    )
  }
})
