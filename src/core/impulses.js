import R from '@dimforge/rapier3d-compat'

// Walking actors drive kinematic capsules. A hit hands the same collider to
// Rapier for the flight, then a living actor takes back control on landing.
export function createImpulses(world, s) {
  const bodies = new Map()
  const fixtures = []
  let roof, coach
  function resetTrack() {
    for (const c of fixtures) world.removeCollider(c, true)
    fixtures.length = 0
    coach = s.coach
    roof = !!s.roof
    for (const side of [-1, 1]) {
      if (roof) {
        fixtures.push(
          world.createCollider(
            R.ColliderDesc.cuboid(0.1, 0.16, 25).setTranslation(
              side * 1.8,
              0.1,
              -20,
            ),
          ),
        )
        continue
      }
      fixtures.push(
        world.createCollider(
          R.ColliderDesc.cuboid(0.33, 0.34, 10).setTranslation(
            side * 1.46,
            0.34,
            -7 - (coach || 0) * 22,
          ),
        ),
      )
      for (const z of [
        -15.87, -13.87, -11.87, -9.87, -7.87, -5.87, -4.87, -2.87, -0.87,
      ])
        fixtures.push(
          world.createCollider(
            R.ColliderDesc.cylinder(1.35, 0.04).setTranslation(
              side * 1.1,
              1.35,
              z - (coach || 0) * 22,
            ),
          ),
        )
    }
  }
  function center(e) {
    return { x: e.x, y: e.height + 0.66 + (e.lift || 0), z: e.z }
  }
  function bodyFor(e) {
    if (bodies.has(e)) return bodies.get(e)
    e.height = e.kind === 'crawler' ? -0.28 : 0
    const { x, y, z } = center(e)
    const body = world.createRigidBody(
      R.RigidBodyDesc.kinematicPositionBased()
        .setTranslation(x, y, z)
        .setAngularDamping(1.7)
        .setLinearDamping(0.85),
    )
    world.createCollider(
      R.ColliderDesc.capsule(0.38 + e.height, 0.26)
        .setMass(1)
        .setFriction(0.65)
        .setRestitution(0.18),
      body,
    )
    bodies.set(e, body)
    return body
  }
  function launch(e, force, side) {
    const body = bodyFor(e)
    if (!body.isDynamic()) {
      body.setBodyType(R.RigidBodyType.Dynamic, true)
      body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    }
    const dir = side ?? (e.x - s.player.x || e.side || 1)
    const kick = Math.sign(dir)
    const eject = s.run && !e.hp && e.critical
    body.applyImpulse(
      {
        x: kick * force * (eject ? 0.85 : 0.32),
        y: force * (eject ? 0.62 : 0.32),
        z: s.run && e.z > s.player.z ? force : -force,
      },
      true,
    )
    body.applyTorqueImpulse({ x: -0.42, y: dir * 0.13, z: -kick * 0.24 }, true)
    e.flight = e.hp ? 0.32 : 1
    e.stagger = Math.max(e.stagger, e.flight)
  }
  function tick(dt) {
    if (roof !== !!s.roof || coach !== s.coach) resetTrack()
    for (const [e, body] of bodies) {
      if (!s.enemies.includes(e) || e.fall === 1 || (!e.hp && !e.flight)) {
        world.removeRigidBody(body)
        bodies.delete(e)
      }
    }
    for (const e of s.enemies) {
      if (!e.hp || e.delay > 0) continue
      const body = bodyFor(e)
      if (!body.isDynamic()) body.setNextKinematicTranslation(center(e))
    }
    world.step()
    for (const [e, body] of bodies) {
      if (!body.isDynamic()) continue
      const pos = body.translation()
      e.x = pos.x
      e.z = s.run ? pos.z : Math.min(s.player.z - 0.85, pos.z)
      e.pose = { y: pos.y, q: body.rotation() }
      e.flight = Math.max(0, e.flight - dt)
      if (e.hp && !e.flight) {
        const limit = roof ? 1.4 : 0.8
        e.x = Math.max(-limit, Math.min(limit, e.x))
        e.pose = null
        body.setBodyType(R.RigidBodyType.KinematicPositionBased, true)
        body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true)
        body.setTranslation(center(e), true)
      }
    }
  }
  return { launch, tick }
}
