import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame, initPhysics } from '../src/core/game.js'
await initPhysics()
function setup(t) {
  const g = createGame()
  t.after(() => g.dispose())
  return {
    ...g,
    s: g.state,
    advance(seconds) {
      for (let i = 0; i < Math.round(seconds * 60); i++) g.update()
    },
  }
}
function reachRescue(g) {
  const { s, advance, action } = g
  for (let i = 0; i < 2; i++) {
    for (const e of s.enemies) {
      while (e.hp) {
        if (!s.ammo.pistol) {
          action('reload')
          advance(1.4)
        }
        action('fire', { kind: 'enemy', id: e.id })
        advance(0.28)
        assert.equal(s.phase, 'defend')
      }
    }
    advance(0.7)
  }
  assert.equal(s.phase, 'rescue')
  assert.equal(s.ammo.pistol, 3)
}
test('rescue by sound and detach', (t) => {
  const g = setup(t)
  reachRescue(g)
  g.action('fire', { kind: 'plate' })
  g.advance(4.3)
  assert.ok(g.s.safe)
  g.action('lever')
  g.advance(1.3)
  g.action('lever')
  g.advance(2.1)
  assert.equal(g.s.phase, 'won')
})
test('premature seal loses', (t) => {
  const g = setup(t)
  reachRescue(g)
  g.action('lever')
  g.advance(1.3)
  assert.equal(g.s.phase, 'lost')
})
test('gun cooldown, reload and no input defeat', (t) => {
  const g = setup(t)
  g.action('fire')
  g.action('fire')
  assert.equal(g.s.ammo.pistol, 7)
  g.action('reload')
  g.advance(1.5)
  assert.equal(g.s.ammo.pistol, 8)
  g.advance(35)
  assert.equal(g.s.phase, 'lost')
})
test('a blocked gate reopens, and the runner can still be rescued', (t) => {
  const g = setup(t)
  reachRescue(g)
  g.action('fire', { kind: 'plate' })
  g.advance(3.2)
  g.action('lever')
  g.advance(1.4)
  assert.equal(g.s.closing, false)
  assert.ok(g.s.safe)
})
test('spending the last three rounds on misses ends the mission', (t) => {
  const g = setup(t)
  reachRescue(g)
  for (let i = 0; i < 3; i++) {
    g.action('fire')
    g.advance(0.3)
  }
  assert.equal(g.s.phase, 'lost')
  assert.match(g.s.reason, /Out of rounds/)
})
test('luggage slides within bounds and resets on a clean start', (t) => {
  const g = setup(t)
  g.advance(2)
  assert.ok(g.s.bag.translation().x > -0.4)
  const fresh = setup(t)
  assert.ok(Math.abs(fresh.s.bag.translation().x + 0.65) < 0.01)
  assert.equal(fresh.s.player.hp, 100)
})
