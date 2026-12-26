import * as T from 'three'
import {
  batch,
  clamp,
  group,
  matte,
  mix,
  part,
  rod,
  rounded,
  smooth,
  texture,
} from './geometry.js'
import { buildRig } from './weaponFallback.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
async function loadViewmodels(renderer) {
  const base = import.meta.env.BASE_URL
  const draco = new DRACOLoader()
    .setDecoderPath(base + 'decoders/')
    .setWorkerLimit(2)
  const ktx = new KTX2Loader()
    .setTranscoderPath(base + 'decoders/')
    .detectSupport(renderer)
    .setWorkerLimit(2)
  try {
    const { scene } = await new GLTFLoader()
      .setDRACOLoader(draco)
      .setKTX2Loader(ktx)
      .loadAsync(base + 'models/arsenal.glb')
    return scene
  } finally {
    draco.dispose()
    ktx.dispose()
  }
}

export function createWeapon(camera, renderer) {
  const rig = group(camera)
  const carbon = matte(0x25292a, 0.53, 0.31)
  const edge = matte(0x74716a, 0.37, 0.53)
  const rubber = matte(0x211e1d, 0.83)
  const cuff = matte(0x293b45, 0.88)
  // Swap only the model subtree. The flash sprite and light stay on the rig.
  const models = group(rig)
  let nodes = buildRig(models)
  loadViewmodels(renderer)
    .then((loaded) => {
      const next = {}
      for (const id of Object.keys(nodes)) {
        next[id] = loaded.getObjectByName(id)
        if (!next[id]) throw Error('Missing weapon joint ' + id)
      }
      models.traverse((o) => {
        if (!o.isMesh) return
        o.geometry.dispose()
        o.material.dispose()
      })
      models.clear()
      models.add(loaded)
      nodes = next
      camera.userData.viewmodel = 'Draco / KTX2'
    })
    .catch((error) => console.warn('Using local fallback rig', error.message))
  const brass = matte(0xf6b245, 0.27, 0.71)
  const shells = Array.from({ length: 5 }, () => {
    const casing = group(camera)
    rod(casing, brass, [0, 0, 0], [0, 0.039, 0], 0.011)
    rod(casing, edge, [0, 0, 0], [0, 0.004, 0], 0.013)
    casing.visible = false
    return casing
  })
  const boot = group(camera)
  rounded(boot, carbon, 0, 0.032, -0.13, 0.145, 0.14, 0.27, 0.053)
  rounded(boot, rubber, 0, -0.032, -0.136, 0.153, 0.027, 0.281, 0.012)
  rounded(boot, cuff, 0, 0.04, 0.065, 0.157, 0.161, 0.35, 0.043)
  for (let j = 0; j < 5; j++)
    part(
      boot,
      edge,
      0,
      0.084 + j * 0.004,
      -0.147 + j * 0.017,
      0.069,
      0.008,
      0.008,
    )
  batch(boot)

  const flashMap = texture(128, 128, (c) => {
    const glow = c.createRadialGradient(64, 64, 1, 64, 64, 62)
    glow.addColorStop(0, '#fff5d6ed')
    glow.addColorStop(0.2, '#ffd581bf')
    glow.addColorStop(0.65, '#eb832937')
    glow.addColorStop(1, '#ff430900')
    c.fillStyle = glow
    c.fillRect(0, 0, 128, 128)
    c.fillStyle = '#fff2bcdf'
    c.beginPath()
    c.moveTo(64, 22)
    c.lineTo(68, 59)
    c.lineTo(105, 64)
    c.lineTo(69, 67)
    c.lineTo(64, 101)
    c.lineTo(60, 68)
    c.lineTo(22, 64)
    c.lineTo(59, 60)
    c.fill()
  })
  const flame = new T.Sprite(
    new T.SpriteMaterial({
      map: flashMap,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  rig.add(flame)
  const light = new T.PointLight(0xffae55, 0, 2.6)
  rig.add(light)
  light.position.set(0, 0.03, -0.35)
  let equipped, swapTime, fired, shotAge, walk
  return function drawWeapon(s, aspect, dt, reset, motion, previous) {
    const {
      carbine,
      shotgun,
      pistol,
      slide,
      magazine,
      pistolSupport,
      pump,
      longSupport,
      support,
      rifleMag,
      bolt,
    } = nodes
    const shotgunUp = s.weapon === 'shotgun'
    const rifle = s.weapon === 'carbine'
    if (reset || equipped === undefined) {
      equipped = s.weapon
      fired = s.fired
      swapTime = 1
      shotAge = 1
      walk = 0
    }
    if (s.weapon !== equipped) {
      swapTime = s.phase === 'defend' ? 0 : 1
      equipped = s.weapon
    }
    if (fired !== s.fired) {
      if (motion) {
        const casing = shells[s.fired % shells.length]
        casing.visible = true
        casing.position.set(
          rig.position.x + 0.064,
          rig.position.y + 0.05,
          -0.64,
        )
        casing.userData.age = 0
      }
      shotAge = 0
      fired = s.fired
    } else shotAge += dt
    for (const shell of shells) {
      if (!shell.visible) continue
      const age = (shell.userData.age += dt)
      if (reset || age > 0.58 || s.preview) {
        shell.visible = false
        continue
      }
      shell.position.x += dt * 1.45
      shell.position.z += dt * 0.39
      shell.position.y += dt * (1.22 - 7 * age)
      shell.rotation.set(age * 22, age * 15, age * 11)
    }
    swapTime += dt
    const walking = Math.min(
      4,
      Math.hypot(s.player.x - previous.x, s.player.z - previous.z) / (dt || 1),
    )
    walk += dt * walking * 8.2
    const bob = Math.sin(walk) * 0.011 * smooth(0.04, 1.0, walking) * motion
    const raise = 1 - smooth(0, 0.25, swapTime)
    const duration =
      (rifle ? 1.68 : shotgunUp ? 1.65 : 1.25) * (s.loadSpeed || 1)
    const progress = s.reload ? clamp(1 - s.reload / duration, 0, 1) : 1
    const reload = smooth(0, 0.21, progress) * (1 - smooth(0.73, 1, progress))
    const kick = 1 - (1.5 - s.kick) / 0.37
    const thrust = s.kick > 1.13 ? Math.sin(Math.PI * smooth(0, 1, kick)) : 0
    const recoil =
      motion *
      (s.recoil * (shotgunUp ? 0.58 : 0.76) +
        0.014 *
          Math.sin(Math.min(1, shotAge / 0.16) * Math.PI * 2) *
          Math.exp(-shotAge * 12))
    const escape = s.separation > 0 || s.phase === 'escape'
    rig.visible = !escape && !s.preview
    boot.visible = thrust > 0.005 && !escape
    boot.position.set(
      mix(0.21, 0.036, thrust),
      -0.45 + 0.18 * thrust,
      -0.56 - 0.34 * thrust,
    )
    boot.rotation.set(-0.36 + 0.58 * thrust, -0.13, -0.31)
    const horizontal = clamp(aspect * 0.135, 0.061, 0.237)
    rig.scale.setScalar(mix(0.81, 0.95, smooth(0.45, 1.3, aspect)))
    rig.position.set(
      horizontal - reload * 0.012 + bob * 0.46,
      -0.204 + bob - reload * 0.088 - raise * 0.32 - thrust * 0.17,
      -0.485 + recoil,
    )
    rig.rotation.set(
      0.105 + recoil * 2.25 - reload * 0.33 - raise * 0.58 - thrust * 0.29,
      0.17 + reload * 0.24,
      -0.066 - reload * 0.42 + motion * s.sway * 0.009,
    )
    const sight = s.aiming || 0
    if (rifle) {
      rig.position.x *= 1 - sight
      rig.position.y += -0.046 + (0.25 - 0.166 * rig.scale.x) * sight
      rig.position.z -= 0.055 - 0.11 * sight
      rig.rotation.y *= 1 - sight
      rig.rotation.x -= 0.042 + 0.063 * sight
      rig.rotation.z *= 1 - sight
    }
    const track = (1 - sight) * (1 - reload)
    rig.rotation.y -= track * (s.aimX || 0) * 0.31
    rig.rotation.x += track * (s.aimY || 0) * 0.21
    rig.position.y -= track * Math.max(0, -(s.aimY || 0)) * 0.085
    carbine.visible = rifle
    pistol.visible = !shotgunUp && !rifle
    shotgun.visible = shotgunUp
    slide.position.z = shotgunUp ? 0 : Math.max(0, 1 - shotAge / 0.108) * 0.067
    const magOut =
      smooth(0.15, 0.43, progress) * (1 - smooth(0.53, 0.8, progress))
    const reach =
      smooth(0.03, 0.32, progress) * (1 - smooth(0.69, 0.98, progress))
    const pull =
      smooth(0.26, 0.44, progress) * (1 - smooth(0.48, 0.71, progress))
    support.position.set(
      -0.034 - reach * 0.046,
      -0.066 - 0.096 * reach - 0.215 * pull,
      -0.483 + 0.21 * reach,
    )
    support.rotation.z = -0.36 + 0.75 * reach
    rifleMag.position.set(-0.027 * pull, -0.246 * pull, -0.018 * pull)
    rifleMag.rotation.z = -pull * 0.17
    bolt.position.z = 0.07 * Math.sin(Math.PI * Math.min(1, shotAge / 0.093))
    magazine.position.y = -0.186 - magOut * 0.094
    pistolSupport.position.y = -0.099 - reload * 0.043 - magOut * 0.06
    pistolSupport.position.x = -0.061 + reload * 0.026
    const cycle =
      smooth(0.08, 0.25, shotAge) * (1 - smooth(0.32, 0.53, shotAge))
    pump.position.z = cycle * 0.124 + reload * 0.073
    longSupport.position.y =
      -0.083 - Math.sin(progress * 4 * Math.PI) ** 2 * reload * 0.057
    const flare = Math.max(0, 1 - shotAge / (shotgunUp ? 0.069 : 0.056))
    flame.visible = flare > 0
    flame.position.set(0, 0.033, rifle ? -0.94 : shotgunUp ? -0.97 : -0.37)
    flame.scale.setScalar((shotgunUp ? 0.29 : 0.21) * (0.68 + flare * 0.34))
    flame.material.opacity = flare * (motion ? 0.98 : 0.65)
    flame.material.rotation = s.fired * 1.57 + (s.fired % 3) * 0.21
    light.position.copy(flame.position)
    light.intensity = flare * (shotgunUp ? 8.4 : 5.7) * (motion ? 1 : 0.57)
  }
}
