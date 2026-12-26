import { smooth, mix } from './geometry.js'
export const length = 17.8

// The prologue uses separate actor positions. It never advances the player's clock.
export function openingFrame(s, t) {
  const inside = t >= 5.8 && t < 12.5
  const rush = smooth(9, 12.5, t)
  const enemies = s.enemies.map((e, i) => ({
    ...e,
    kind: i ? 'walker' : 'runner',
    x: i ? -0.53 : 0.13,
    z: inside ? -8.8 + 7.4 * rush - i * 1.85 : -13 + 1.1 * (t - 12.5) - i * 2.3,
    swing: inside && t > 12.1 ? 0.44 : 0,
  }))
  const fade =
    smooth(0, 0.8, t) *
    (1 - smooth(5.51, 5.8, t) + smooth(5.8, 6.12, t)) *
    (1 - smooth(12.25, 12.5, t) + smooth(12.55, 12.97, t)) *
    (1 - smooth(17.48, length, t))
  return {
    ...s,
    preview: true,
    introTime: t,
    roof: !inside,
    elapsed: t,
    chapter: inside ? 1 : 0,
    fade,
    exposure: inside ? 0.62 + 0.22 * Math.sin(9 * t) : 0.61,
    enemies: t < 5.8 ? [] : enemies,
    runner: inside && t < 9.55 ? { x: -0.42, z: -6 + 1.47 * (t - 5.8) } : null,
  }
}
export function openingCamera(camera, t) {
  const portrait = camera.aspect < 1
  if (t < 5.8) {
    const u = smooth(0, 5.8, t)
    camera.position.set(4.1 - u * 0.83, -2.28 + u * 0.92, portrait ? 9 : 5.3)
    camera.lookAt(4.12, -1.46, -27 + t * 4.45)
    camera.fov = portrait ? 62 : 36 + 9 * u
    camera.rotateZ(-0.045 + 0.056 * u)
  } else if (t < 12.5) {
    const u = smooth(5.8, 12.5, t)
    camera.position.set(mix(0.43, -0.01, u), mix(0.81, 1.42, u), 0.61 - u)
    camera.lookAt(0.04, 1.35, -6)
    camera.fov = mix(62, portrait ? 68 : 49, u)
    camera.rotateZ(0.042 * Math.sin(t * 1.3))
  } else {
    const u = smooth(12.5, length, t)
    camera.position.set(-0.59 * (1 - u), mix(0.21, 1.58, u), mix(-2.2, 0, u))
    camera.lookAt(0, mix(1, 0.81, u), -9)
    camera.fov = mix(39, 63, u)
  }
  camera.updateProjectionMatrix()
}
