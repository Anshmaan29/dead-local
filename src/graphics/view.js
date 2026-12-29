import { createEncounters } from './encounters.js'
import { createFilm } from './film.js'
import { openingCamera } from './prologue.js'
import * as T from 'three'
import { createMonsoon, haloMap } from './monsoon.js'
import { part, matte, lit } from './geometry.js'
import { createActors } from './actors.js'
import { createExterior } from './exterior.js'
import { clamp, group, mix, smooth } from './geometry.js'
import { coachEnvironment, contactMaterial } from './materials.js'
import { createTrain } from './train.js'
import { createWeapon } from './weapon.js'

export function createView(canvas) {
  const handheld = matchMedia('(pointer: coarse)').matches
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
  })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.12
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(64, 1, 0.035, 178)
  // Layer 1 holds fine details too small to resolve in a floor reflection.
  camera.layers.enable(1)
  scene.add(camera)
  scene.background = new T.Color(0x101c2c)
  scene.fog = new T.FogExp2(0x172739, 0.029)
  scene.environment = coachEnvironment()
  scene.environmentIntensity = 0.57

  const front = group(scene)
  const rear = group(scene)
  const contact = contactMaterial()
  const city = group(scene)
  const world = createExterior(city)
  const storm = createMonsoon(scene)
  const characters = group(scene)
  const beam = new T.SpotLight(0xd9eaff, 42, 22, 0.38, 0.7, 1.35)
  camera.add(beam, beam.target)
  beam.position.set(-0.2, 0, 0)
  beam.target.position.z = -9
  const relays = [
    [-0.82, 1.83, -8],
    [0.83, 1.78, -6.2],
    [0.39, 2.1, -10.2],
  ].map(([x, y, z], id) => {
    const node = group(rear, x, y, z)
    node.userData = { kind: 'relay', id }
    part(node, matte(0x273541), 0, 0, 0, 0.43, 0.57, 0.15)
    const face = part(node, lit(0xff5b14), 0, 0, 0.09, 0.32, 0.42, 0.05)
    for (const h of [-0.12, 0, 0.12])
      part(node, matte(0x251f14), 0, h, 0.12, 0.24, 0.04, 0.02)
    return { node, face }
  })
  const bulb = new T.PointLight(0xff5413, 0, 2)
  rear.add(bulb)
  const flareMap = haloMap()
  const encounters = createEncounters(scene, flareMap)
  const passLight = new T.PointLight(0xffd384, 0, 10)
  scene.add(passLight)
  let lastFired = 0,
    sparkAge = 1
  const trace = part(scene, lit(0xffd286), 0, 0, 0, 0.011, 0.011, 1)
  const muzzle = new T.Vector3()

  const train = createTrain(front, rear, contact)
  city.traverse((o) => o.layers.set(1))
  for (const coach of [front, rear])
    coach.traverse((o) => {
      if (o.isMesh && (o.material.transparent || o.material.metalness > 0.5))
        o.layers.set(1)
    })
  const actors = createActors(characters, scene, contact)
  const drawWeapon = createWeapon(camera, renderer)

  const ambient = new T.HemisphereLight(0xa5c3e5, 0x62544b, 1.33)
  scene.add(ambient)
  const fill = new T.DirectionalLight(0x94c5f1, 0.66)
  fill.position.set(4, 1.4, -2.5)
  scene.add(fill)
  const key = new T.DirectionalLight(0xffd5ad, 0.78)
  key.position.set(-1.5, 5, 3)
  scene.add(key)
  const rim = new T.DirectionalLight(0xb1e2ff, 1.56)
  rim.position.set(2, 0.7, -5)
  scene.add(rim)
  const film = createFilm(renderer, scene, key, handheld)
  for (const node of [characters, actors.runner])
    node.traverse((o) => {
      if (o.isMesh && !o.material.transparent) {
        if (!o.isSkinnedMesh) o.layers.set(1)
        o.castShadow = !!o.isSkinnedMesh
        o.receiveShadow = true
      }
    })
  const lamps = []
  for (const [x, z, intensity] of [
    [0.3, -1.8, 2.6],
    [-0.46, -6.75, 4.6],
    [0.48, -11.1, 4.2],
    [0, -14.55, 2.2],
  ]) {
    const lamp = new T.PointLight(0xffba7c, intensity, 5.1)
    lamp.position.set(x, 2.21, z)
    scene.add(lamp)
    lamps.push({ lamp, intensity, z })
  }

  const ray = new T.Raycaster()
  ray.layers.enable(1)
  const pointer = new T.Vector2()
  const candidates = []
  function collect(node) {
    if (!node.visible || node.userData.targetable === false) return
    if (node.isMesh && !node.material.transparent) candidates.push(node)
    for (const child of node.children) collect(child)
  }
  function aim(x, y, assist = false) {
    if (!last || last.separation > 0 || last.phase === 'escape') return {}
    candidates.length = 0
    collect(characters)
    collect(front)
    collect(rear)
    collect(actors.runner)
    collect(encounters.root)
    collect(train.express.root)
    ray.setFromCamera(pointer.set(x, y), camera)
    const hit = ray.intersectObjects(candidates, false)[0]
    let head = false
    for (let node = hit?.object; node; node = node.parent) {
      head ||= !!node.userData.head
      const { kind, id } = node.userData
      if (kind) {
        const enemy = kind === 'enemy' ? last.enemies[id] : null
        return {
          kind,
          id,
          point: hit.point,
          head: head || hit.head,
          leg: !!enemy && (hit.leg ?? false),
        }
      }
    }
    if (assist && last.phase === 'rescue' && !last.safe) {
      const goal = new T.Vector3(0, 2.28, -15).project(camera)
      if (Math.hypot((x - goal.x) * w, (y - goal.y) * h) < 80)
        return aim(goal.x, goal.y, false)
    }
    if (assist) {
      let best = Math.min(44, Math.max(29, Math.min(w, h) * 0.089)),
        point = null
      for (const node of [
        ...characters.children,
        ...relays.map((r) => r.node),
        ...encounters.targets,
        ...train.express.locks,
      ]) {
        if (
          !node.visible ||
          node.userData.targetable === false ||
          !node.parent.visible
        )
          continue
        const location = node.getWorldPosition(new T.Vector3())
        // Keep sustained centre fire from opening both doors across a coach.
        // Direct hits still work at any distance, as do deliberate touch taps.
        if (
          last.run &&
          x === 0 &&
          y === 0 &&
          node.userData.kind !== 'enemy' &&
          location.distanceTo(camera.position) > 6
        )
          continue
        if (last.phase === 'rescue' && node.userData.kind === 'enemy') continue
        node.userData.aimAt?.(location)
        location.project(camera)
        if (location.z > 1 || location.z < 0) continue
        const pixels =
          Math.hypot((x - location.x) * w, (y - location.y) * h) * 0.5
        if (pixels < best) {
          point = location
          best = pixels
        }
      }
      if (point) return aim(point.x, point.y, false)
    }
    return { point: hit?.point || ray.ray.at(26, new T.Vector3()) }
  }

  // Project only live body centres when tracking. Shots still raycast the
  // actual geometry so aim assistance cannot fire through the gate.
  const projected = new T.Vector3()
  function nearby(x = 0, y = 0, runnerOnly = false) {
    let best = runnerOnly ? 22 : Math.min(54, Math.min(w, h) * 0.12),
      result = null
    if (!last || last.phase !== 'defend') return null
    for (const node of characters.children) {
      const e = last.enemies[node.userData.id]
      if (!node.visible || !e?.hp || (runnerOnly && e.kind !== 'runner'))
        continue
      node.userData.aimAt(projected)
      projected.project(camera)
      if (projected.z < 0 || projected.z > 1) continue
      const dx = (projected.x - x) * w * 0.5,
        dy = (y - projected.y) * h * 0.5
      const dist = Math.hypot(dx, dy)
      if (dist < best) {
        result = { id: e.id, x: dx, y: dy }
        best = dist
      }
    }
    return result
  }
  let low = handheld
  let w,
    h,
    resolution = 1,
    cinematic = false
  function updateLens() {
    const landscape = smooth(0.58, 1.64, camera.aspect)
    camera.fov = cinematic ? mix(82, 55, landscape) : mix(66, 60, landscape)
    camera.updateProjectionMatrix()
  }
  function resize() {
    w = canvas.clientWidth || innerWidth
    h = canvas.clientHeight || innerHeight
    camera.aspect = w / h
    updateLens()
    const maxPixels = low ? 430000 : handheld ? 820000 : 1650000
    const ratio = Math.min(
      devicePixelRatio,
      handheld ? 1.25 : 1.55,
      Math.sqrt(maxPixels / (w * h)),
    )
    renderer.setPixelRatio(ratio * resolution)
    renderer.setSize(w, h, false)
  }
  resize()
  addEventListener('resize', resize)

  let zoom = 0
  let wasOpening,
    lastStage,
    last,
    wave,
    elapsed = 0,
    separation = 0
  let lastFrame = 0,
    samples = 0,
    slow = 0,
    fast = 0
  const previous = { x: 0, z: 0, sway: 0 }
  function draw(s) {
    if (w !== canvas.clientWidth || h !== canvas.clientHeight) resize()
    const nextLow = s.quality ? s.quality === 'low' : handheld
    if (nextLow !== low) {
      low = nextLow
      resolution = low ? 0.85 : 1
      resize()
    }
    const reset =
      lastStage !== s.stage ||
      wasOpening !== s.opening ||
      (last !== s && (s.introTime == null || last?.introTime == null)) ||
      elapsed > s.elapsed
    const dt = reset
      ? 0
      : clamp(s.elapsed - elapsed + s.separation - separation, 0, 0.1)
    const resetActors = reset || wave !== s.wave
    const motion = reduced.matches ? 0 : 1
    const cut = s.phase === 'escape' || s.separation > 0
    if (cut !== cinematic) {
      cinematic = cut
      updateLens()
    }
    const stage = clamp(s.separation / 2, 0, 1)
    const clock = s.elapsed + s.separation + (s.idle || 0)
    if (reset) {
      previous.x = s.player.x
      previous.z = s.player.z
      previous.sway = s.sway
    }
    rear.position.z = -7.6 * stage ** 1.55
    characters.position.z = rear.position.z
    const outside = !!s.roof
    const outage = s.chapter === 1 && s.signal < 3
    const lightning = motion * Math.min(1, (s.lightning || 0) * 5)
    const dark = s.boss?.rage
    const blackout = outage
      ? 0.038 + lightning * 1.9
      : s.opening
        ? 0.49 + 0.32 * motion * Math.cos(clock * 21)
        : s.chapter === 3
          ? 0.47
          : 1
    const sweep = s.passing > 0 ? (3.7 - s.passing) * 44 - 54 : -200
    passLight.position.set(
      2.05,
      outside ? 1.12 : 1.67,
      sweep + (s.run ? s.player.z : 0),
    )
    passLight.intensity = motion && s.passing ? 78 : 0
    encounters.draw(s, clock, reset, motion)
    const offset = s.run ? -s.coach * 22 : 0
    train.express.draw(s, clock, motion)
    city.visible = !outside
    city.position.z = offset
    front.visible = rear.visible = !outside && !s.run
    storm.root.visible = outside
    storm.local(s, clock, motion)
    rim.intensity = outside ? 0.92 : 0.88 * blackout + 0.42
    ambient.intensity = outside ? 1.25 : 0.88 * blackout
    scene.environmentIntensity = outside ? 0.72 : 0.34 * blackout
    fill.intensity = outside ? 1.14 : 0.58 * blackout
    key.intensity = outside ? 1.25 : 0.72 * blackout
    if (dark) {
      rim.intensity = 0.63 + lightning * 6
      ambient.intensity = 0.13 + lightning
      scene.environmentIntensity = 0.12 + lightning
      fill.intensity = 0.07 + lightning * 4
      key.intensity = 0.14 + lightning
    }
    scene.fog.density = outside ? 0.018 : outage ? 0.053 : 0.035
    for (const { lamp, intensity, z } of lamps) {
      lamp.visible = !outside
      lamp.position.z = z + offset + (z < -5 ? rear.position.z : 0)
      lamp.intensity =
        intensity *
        (1 -
          0.24 *
            motion *
            Math.pow(
              Math.max(0, Math.cos(clock * 8.35 + lamp.position.z)),
              18,
            )) *
        blackout *
        (outage ? 0.3 + 0.7 * Math.pow(Math.cos(clock * 3), 10) : 1)
      lamp.color.setHex(
        s.coach === 2 || s.chapter === 3
          ? 0xff5526
          : s.coach === 1 || s.chapter === 6
            ? 0x63cacf
            : 0xffba7c,
      )
    }
    bulb.intensity = 0
    relays.forEach(({ node, face }, i) => {
      node.visible = s.chapter === 1 && i === s.signal && s.signal < s.wave
      if (!node.visible) return
      bulb.position.copy(node.position)
      bulb.position.z += 0.26
      bulb.intensity = 2.8 + motion * 1.3 * Math.sin(clock * 10)
      face.material.color.setScalar(0.8).setRGB(1, 0.24 * bulb.intensity, 0.025)
    })
    beam.intensity = outage || dark ? 46 : outside ? 6 : 8
    beam.target.position.set(
      (s.aimX || 0) * camera.aspect * 5,
      (s.aimY || 0) * 5,
      -9,
    )
    if (s.introTime != null) beam.intensity = s.introTime > 9 ? 18 : 3
    if (!outside && !outage) fill.intensity += 0.42
    if (s.run) {
      rim.intensity = 1.85 + lightning * 3
      fill.intensity = 0.74 + lightning * 1.5
      beam.intensity = 18
    }
    if (!outside) train.draw(s, clock, motion)
    actors.draw(s, dt, resetActors, motion)
    if (!outside) world.draw(clock, s.separation, motion)
    if (cut) {
      camera.position.set(
        8.5 + motion * stage * 0.72,
        2.5 + motion * 0.75 * stage,
        -4.83,
      )
      camera.lookAt(0, 0.98, -6.1 + rear.position.z * 0.43)
    } else {
      const p = s.player
      const move = clamp(
        Math.hypot(p.x - previous.x, p.z - previous.z) / (dt || 1),
        0,
        4,
      )
      previous.sway = mix(previous.sway, s.sway, 0.12)
      camera.position.set(
        p.x + Math.cos(p.stride || 0) * 0.008 * move * motion,
        p.y + Math.sin((p.stride || 0) * 2) * 0.009 * move * motion,
        p.z,
      )
      const wind =
        s.passing > 0 && sweep > -4
          ? Math.sin(clock * 39) * 0.014 * Math.min(1, s.passing)
          : 0
      const jolt =
        -Math.sin((s.shock || 0) * 4.83) * 0.125 +
        wind +
        Math.sin(clock * 59) * (s.blast || 0) * 0.1
      camera.rotation.set(
        (outside ? -0.092 : -0.045) +
          s.recoil * 0.45 * motion +
          (s.lookY || 0) +
          jolt * motion,
        (s.lookX || 0) + motion * s.recoil * (s.kickSide || 0) * 0.14,
        (previous.sway * 0.012 + jolt * 0.4 + (s.damage || 0) * 0.052) * motion,
        'YXZ',
      )
      zoom = mix(reset ? 0 : zoom, s.aiming || 0, 1 - Math.exp(-dt * 17))
      camera.fov =
        mix(69, 61, smooth(0.5, 1.63, camera.aspect)) -
        zoom * 16 +
        (s.run ? 3 : 0) -
        motion * (s.punch || 0) * 24
      camera.updateProjectionMatrix()
      if (s.introTime != null) openingCamera(camera, s.introTime)
      else if (s.preview) {
        camera.position.set(-1.3, 1.24, 1)
        camera.rotation.set(-0.085, 0.19, -0.024)
      }
      if (outside) storm.draw(s, camera, clock, motion)
    }
    drawWeapon(s, camera.aspect, dt, reset, motion, previous)
    sparkAge += dt
    if (s.fired !== lastFired && !reset && s.impact) {
      sparkAge = 0
      camera.updateMatrixWorld()
      muzzle.set(0.12, -0.094, -0.74).applyMatrix4(camera.matrixWorld)
      trace.position.lerpVectors(muzzle, s.impact, 0.5)
      trace.scale.z = muzzle.distanceTo(s.impact)
      trace.lookAt(s.impact)
    }
    lastFired = s.fired
    trace.visible = !!s.impact && sparkAge < 0.041
    previous.x = s.player.x
    previous.z = s.player.z
    wasOpening = s.opening
    lastStage = s.stage
    last = s
    wave = s.wave
    elapsed = s.elapsed
    separation = s.separation

    const now = performance.now()
    const frame = now - lastFrame
    lastFrame = now
    if (frame < 110 && !reset) {
      samples++
      if (frame > (handheld ? 30 : 21)) slow++
      if (frame < 18) fast++
      if (samples === 72) {
        const quality = clamp(
          resolution + (slow > 37 ? -0.12 : fast >= 69 ? 0.05 : 0),
          0.7,
          1,
        )
        if (quality !== resolution) {
          resolution = quality
          resize()
        }
        samples = slow = fast = 0
      }
    }
    renderer.info.autoReset = false
    renderer.info.reset()
    film(camera, s, clock, resolution, motion, low)
  }
  return {
    draw,
    aim,
    tracking: (x, y) => nearby(x, y, true)?.id ?? -1,
    magnet: () => nearby(),
    ready: actors.ready,
    stats: () => ({
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      weapon: camera.userData.viewmodel || 'Fallback',
      resolution,
    }),
  }
}
