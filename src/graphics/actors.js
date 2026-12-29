import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import {
  group,
  part,
  batch,
  matte,
  lit,
  sheet,
  ball,
  clamp,
} from './geometry.js'

const colors = [0x6a5041, 0x506269, 0x987357, 0x785047, 0x536157, 0x79634c]
function uniform(mesh, id, friend) {
  const geometry = mesh.geometry.clone()
  const { color, uv, position } = geometry.attributes
  const c = new T.Color()
  for (let i = 0; i < color.count; i++) {
    const zone = Math.round(uv.getX(i) * 8)
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i)
    const shade = uv.getY(i)
    c.fromBufferAttribute(color, i)
    if (zone === 1)
      c.setHex(friend ? 0xffbe00 : colors[id % colors.length]).multiplyScalar(
        shade,
      )
    if (zone === 2) c.setHex(friend ? 0xfff3bb : 0xada38b).multiplyScalar(shade)
    if (friend && zone === 6) c.setHex(0x835637).multiplyScalar(shade)
    if (friend && zone === 7) c.setHex(0x804631).multiplyScalar(shade)
    if (zone === 5 && !friend) c.setHex(0x928d78).multiplyScalar(shade)
    if (!friend && (zone === 1 || zone === 5)) {
      const grime =
        Math.sin(x * 97 + Math.cos(y * 39)) * Math.cos(z * 55 + y * 47) +
        Math.sin(y * 16 + x * 23 + id)
      if (grime > 1.01) c.multiplyScalar(0.34)
    }
    if (!friend && zone === 4) c.setRGB(2, 0.52, 0.11)
    color.setXYZ(i, c.r, c.g, c.b)
  }
  mesh.geometry = geometry
  mesh.material = mesh.material.clone()
  mesh.frustumCulled = false
  mesh.castShadow = mesh.receiveShadow = true
  // Keep deformation bounds current on a shot, not for every animation frame.
  const cast = mesh.raycast.bind(mesh)
  const bound = new T.Sphere()
  mesh.raycast = (ray, hits) => {
    bound.center.set(0, 0.95, 0)
    bound.radius = 1.18
    bound.applyMatrix4(mesh.matrixWorld)
    if (!ray.ray.intersectsSphere(bound)) return
    mesh.boundingSphere ??= new T.Sphere()
    mesh.boundingSphere.center.set(0, 0.95, 0)
    mesh.boundingSphere.radius = 1.65
    const start = hits.length
    cast(ray, hits)
    for (let i = start; i < hits.length; i++) {
      const h = hits[i]
      const idx = h.face.a
      h.head = position.getY(idx) > 1.517
      h.leg = position.getY(idx) < 0.65
    }
  }
}
function door(parent) {
  const panel = group(parent, 0, 1.2, 0.39)
  const steel = matte(0x495560, 0.38, 0.62),
    trim = matte(0xa3b7bc, 0.33, 0.65),
    paint = matte(0xf2a325)
  part(panel, steel, 0, -0.09, 0, 0.75, 0.98, 0.055)
  for (const side of [-1, 1])
    part(panel, trim, side * 0.346, 0.02, 0.03, 0.064, 1.22, 0.06)
  for (const y of [-0.27, -0.19, -0.11, 0.32, 0.59])
    part(panel, trim, 0, y, 0.038, 0.72, 0.038, 0.025)
  for (let i = -2; i <= 2; i++)
    part(
      panel,
      paint,
      i * 0.124,
      -0.452,
      0.036,
      0.061,
      0.16,
      0.018,
    ).rotation.z = -0.4
  return batch(panel)
}
function actor(parent, id, friend, contact) {
  const shape = group(parent),
    pivot = group(shape)
  shape.userData = friend ? { kind: 'friend' } : { kind: 'enemy', id }
  const shadow = part(shape, contact, 0, 0.018, 0, 0.87, 0.69, 1, sheet)
  shadow.rotation.x = -Math.PI / 2
  shadow.raycast = () => {}
  const shield = door(pivot)
  const ember = lit(0xff3a0a)
  const throat = part(pivot, ember, 0, 1.4, 0.19, 0.14, 0.09, 0.095, ball)
  const rig = group(pivot)
  const actions = {}
  let mixer, mesh, actor, last, active
  shape.visible = false
  function install(model) {
    const node = clone(model.scene)
    node.traverse((o) => {
      if (o.isSkinnedMesh) mesh = o
    })
    uniform(mesh, id, friend)
    const head = mesh.skeleton.getBoneByName('head')
    const spine = mesh.skeleton.getBoneByName('spine01')
    const chest = new T.Vector3()
    shape.userData.aimAt = (out) =>
      out
        .setFromMatrixPosition(head.matrixWorld)
        .lerp(chest.setFromMatrixPosition(spine.matrixWorld), 0.42)
    rig.add(node)
    mixer = new T.AnimationMixer(node)
    for (const clip of model.animations) {
      const action = mixer.clipAction(clip)
      if (['Stagger', 'Death', 'Lunge'].includes(clip.name)) {
        action.setLoop(T.LoopOnce, 1)
        action.clampWhenFinished = true
      }
      actions[clip.name] = action
    }
  }
  function draw(e, s, dt, reset, motion) {
    shape.visible =
      !!mixer && !!e && e.fall !== 1 && !(e.delay > 0 && s.phase !== 'rescue')
    shape.userData.targetable = shape.visible && (friend || e.hp > 0)
    if (!shape.visible) {
      actor = null
      return
    }
    const fresh = reset || !actor || (actor !== e && s.introTime == null)
    if (fresh) {
      actor = e
      last = e.z
      mixer.stopAllAction()
      active = null
    }
    const boss = e.kind === 'boss',
      heavy = e.kind === 'heavy'
    const scale = e.scale || 1
    const width =
      scale * (boss ? 1.51 : heavy ? 1.25 : 1.025 + (id % 3) * 0.045)
    shape.scale.set(width, scale, width)
    shape.position.set(
      e.x,
      e.pose ? 0 : (e.lift || 0) - (e.climb || 0) * 1.32,
      e.z,
    )
    const fleeing = s.lure > 0 && e.z < -5 && !friend
    const direction = friend
      ? s.chapter === 3
        ? -1.36
        : 0
      : fleeing
        ? Math.PI
        : Math.atan2(s.player.x - e.x, s.player.z - e.z)
    const rotation = direction - shape.rotation.y
    shape.rotation.y = fresh
      ? direction
      : shape.rotation.y +
        Math.atan2(Math.sin(rotation), Math.cos(rotation)) *
          (1 - Math.exp(-dt * 14))
    const speed = Math.abs(e.z - last) / (dt || 1)
    last = e.z
    const clip =
      e.fall > 0
        ? 'Death'
        : e.kneel
          ? 'Kneel'
          : e.stagger > 0
            ? 'Stagger'
            : e.swing > 0 || e.jump > 0
              ? 'Lunge'
              : e.kind === 'crawler'
                ? 'Crawl'
                : speed > 1.68 || e.kind === 'runner'
                  ? 'Sprint'
                  : speed > 0.05 || !friend
                    ? 'Walk'
                    : 'Idle'
    const next = actions[clip]
    if (active !== next) {
      next.reset().play()
      if (active)
        next.crossFadeFrom(active, clip === 'Death' ? 0.04 : 0.095, false)
      else if (['Walk', 'Sprint'].includes(clip)) next.time = id * 0.087
      active = next
    }
    next.timeScale =
      clip === 'Sprint'
        ? clamp(speed / 3.45, 0.85, 1.55)
        : clip === 'Walk'
          ? clamp(speed / 1.36, 0.66, 1.35)
          : 1
    mixer.update(e.frozen ? 0 : dt)
    pivot.position.set(0, 0, 0)
    pivot.rotation.set(
      e.windup ? 0.37 : 0,
      0,
      e.enter
        ? e.side * 0.39 * Math.sin(e.enter * 3.66)
        : e.evade > 1.5
          ? -e.dodge * 0.27
          : 0,
    )
    if (e.pose) {
      const h = 0.66 + (e.height || 0)
      pivot.quaternion.copy(e.pose.q)
      pivot.position.set(0, -h, 0).applyQuaternion(pivot.quaternion)
      pivot.position.y += e.pose.y / scale
    }
    shield.visible = !!e.hp && !!e.shield && !e.kneel
    throat.visible = !!e.hp && (!!e.cry || boss)
    ember.color.setRGB(
      e.windup ? 3 : 1.4 + 0.48 * Math.sin(s.elapsed * 9),
      0.04,
      0.01,
    )
    mesh.material.emissive.setHex(
      e.flash > 0
        ? 0x702409
        : e.frozen || e.voltage
          ? 0x164d68
          : friend
            ? 0x181306
            : 0x000000,
    )
    mesh.material.color.setHex(boss ? 0xa69789 : heavy ? 0xa3b5ca : 0xffffff)
    shadow.visible = !e.lift && !(e.fall > 0.78)
    if (e.fall > 0.71) rig.position.y = -(e.fall - 0.71) * 3
    else rig.position.y = 0
  }
  return { shape, install, draw }
}

export function createActors(rear, scene, contact) {
  const infected = Array.from({ length: 10 }, (_, i) =>
    actor(rear, i, false, contact),
  )
  const runner = actor(scene, 0, true, contact)
  const base = import.meta.env.BASE_URL
  const decoder = new DRACOLoader()
    .setDecoderPath(base + 'decoders/')
    .setWorkerLimit(1)
  const ready = new GLTFLoader()
    .setDRACOLoader(decoder)
    .loadAsync(base + 'models/commuter.glb')
    .then((model) => {
      for (const a of [...infected, runner]) a.install(model)
    })
    .finally(() => decoder.dispose())
  return {
    runner: runner.shape,
    ready,
    draw(s, dt, reset, motion) {
      infected.forEach((a, i) => a.draw(s.enemies[i], s, dt, reset, motion))
      runner.draw(s.runner, s, dt, reset, motion)
    },
  }
}
