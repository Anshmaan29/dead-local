import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame, initPhysics, step } from '../src/core/game.js'
import { campaign, score } from '../src/core/mission.js'
await initPhysics()

const startAt = (chapter, emit) =>
  createGame(emit, campaign, { chapter, seed: 0.315, mods: [] })
const advance = (game, seconds, crouch = false) => {
  for (let n = 0; n < Math.round(seconds / step); n++) game.update({ crouch })
}

test('Full campaign, checkpoint gear, fuse locks, final separation', () => {
  const events = []
  const game = startAt(0, (name) => events.push(name))
  const s = game.state
  for (
    let tick = 0;
    tick < 600 / step && s.phase !== 'won' && s.phase !== 'lost';
    tick++
  ) {
    if (s.phase === 'choice') {
      if (s.chapter === 1) assert.equal(s.signal, 3)
      game.action('choose', s.choices[0].id)
      assert.equal(s.mods.length, s.chapter)
      const retry = createGame(
        undefined,
        campaign,
        JSON.parse(JSON.stringify(s.checkpoint)),
      )
      assert.deepEqual(retry.state.checkpoint, s.checkpoint)
      assert.deepEqual(retry.state.enemies, s.enemies)
      assert.equal(
        retry.state.mag,
        20 + 8 * s.mods.filter((m) => m === 'drum').length,
      )
      retry.dispose()
    }
    if (s.phase === 'defend' && !s.reload && !s.cooldown) {
      const enemy = s.enemies.filter((e) => e.hp).sort((a, b) => b.z - a.z)[0]
      if (enemy)
        game.action('fire', {
          kind: 'enemy',
          id: enemy.id,
          leg: !!enemy.shield && !enemy.kneel,
        })
      else if (s.chapter === 1 && s.signal < s.wave)
        game.action('fire', { kind: 'relay', id: s.signal })
    } else if (s.phase === 'rescue') {
      if (!s.safe && !s.lure) game.action('fire', { kind: 'plate' })
      if (s.safe && (!s.closing || s.gate === 1)) game.action('lever')
    }
    game.update({ crouch: s.beam > 0, x: s.arm ? s.safeLane : 0 })
  }
  assert.equal(s.phase, 'won', s.reason || s.stage.name)
  assert.equal(events.filter((e) => e === 'stage').length, 8)
  assert.equal(events.filter((e) => e === 'duck').length, 5)
  assert.ok(events.includes('charge'))
  assert.ok(s.elapsed > 245 && score(s) > 0)
  console.log(
    'Campaign',
    Math.round(s.elapsed),
    'seconds',
    s.kills,
    'infected',
    s.fired,
    'rounds',
  )
  game.dispose()
})
test('Duck avoids viaduct impact, standing does not', () => {
  for (const crouch of [true, false]) {
    const g = startAt(2)
    g.state.clock = 9.55
    advance(g, 0.56, crouch)
    assert.equal(g.state.player.hp, crouch ? 100 : 74)
    g.dispose()
  }
})
test('Engineer can be lost and brakes stop a charge with a cooldown', () => {
  const g = startAt(3)
  advance(g, 30)
  assert.equal(g.state.phase, 'lost')
  assert.match(g.state.reason, /engineer/)
  g.dispose()
  const boss = startAt(4)
  advance(boss, 5.7)
  assert.ok(boss.state.boss.windup > 0)
  boss.action('brake')
  assert.equal(boss.state.boss.windup, 0)
  boss.action('brake')
  assert.equal(boss.state.boss.hp, 108)
  boss.dispose()
})

import { nightService } from '../src/core/mission.js'
import { stick } from '../src/interface/controller.js'
test('Controller ignores stick drift with full range preserved', () => {
  assert.equal(stick(0.15), 0)
  assert.equal(stick(-1), -1)
  assert.ok(stick(0.45) < stick(0.81))
})
test('Endless service branches, forces a fifth stop boss and continues', () => {
  const game = createGame(undefined, nightService, {
    seed: 0.47,
    mods: [],
    chapter: 0,
  })
  const s = game.state
  for (
    let tick = 0;
    tick < 900 / step && s.phase !== 'lost' && s.stop < 6;
    tick++
  ) {
    if (s.phase === 'choice') {
      if (s.stop === 3) assert.ok(s.choices.every((p) => p.next === 4))
      else assert.equal(new Set(s.choices.map((p) => p.next)).size, 3)
      const next = s.choices[0]
      game.action('choose', next.id)
      assert.equal(s.chapter, next.next)
      assert.ok(s.stage.interval < campaign.route[s.chapter].interval)
    }
    if (!s.reload && !s.cooldown) {
      const enemy = s.enemies.filter((e) => e.hp).sort((a, b) => b.z - a.z)[0]
      if (enemy)
        game.action('fire', {
          kind: 'enemy',
          id: enemy.id,
          leg: !!enemy.shield && !enemy.kneel,
          head: !enemy.shield || !!enemy.kneel,
        })
      else if (s.chapter === 1 && s.signal < s.wave)
        game.action('fire', { kind: 'relay', id: s.signal })
    }
    game.update({ crouch: s.beam > 0, x: s.arm ? s.safeLane : 0 })
  }
  assert.equal(s.stop, 6, s.reason)
  assert.equal(s.mods.length, 5)
  game.dispose()
})

test('Movement eases into a sprint and supply cases are consumed once', () => {
  const game = startAt(0)
  const s = game.state
  const p = s.player
  const kit = s.kit
  s.ammo.carbine = 1
  game.action('brake')
  assert.ok(s.brake > 0)
  p.hp = 64
  game.update({ z: -1, sprint: true })
  assert.ok(p.vz < 0 && p.vz > -4)
  for (let n = 0; n < 110 && s.kit; n++) {
    game.update({ x: Math.sign(kit.x - p.x), z: -1, sprint: true })
  }
  assert.equal(s.kit, null)
  assert.equal(s.brake, 0)
  assert.equal(p.hp, 89)
  assert.equal(s.ammo.carbine, s.mag)
  advance(game, 0.1)
  assert.equal(p.hp, 89)
  game.dispose()
})
test('Signal arms respect the indicated safe lane', () => {
  for (const correct of [true, false]) {
    const game = startAt(5)
    const s = game.state
    s.clock = 6.3
    game.update({})
    assert.ok(s.arm > 0)
    for (let n = 0; n < 78; n++)
      game.update({ x: s.safeLane * (correct ? 1 : -1) })
    assert.equal(s.player.hp, correct ? 100 : 68)
    game.dispose()
  }
})
test('A living screamer deals damage when its countdown reaches zero', () => {
  const game = startAt(6)
  const s = game.state
  s.enemies[0].cry = 0.01
  game.update()
  assert.equal(s.player.hp, 82)
  assert.equal(s.enemies[0].cry, 6)
  game.dispose()
})
