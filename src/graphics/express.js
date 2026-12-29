import * as T from 'three'
import {
  group,
  part,
  matte,
  lit,
  batch,
  texture,
  rod,
  tube,
  ball,
} from './geometry.js'
import { coachLength, doorZ } from '../core/escape.js'

// One shared coach shell, with the next carriage visible across the open gap.
export function createExpress(parent, carriage, m, destination) {
  const root = group(parent)
  const shell = group(root)
  carriage(shell, -18, 2)
  const next = shell.clone(true)
  next.position.z = -coachLength
  root.add(next)
  const wall = group(root)
  const stripe = lit(0xffad38),
    dark = matte(0x101921),
    steel = matte(0x677886, 0.42, 0.65)
  const beacon = lit(0xf13915),
    signal = lit(0xffcd69)
  function portal(z) {
    for (const side of [-1, 1]) {
      part(wall, m.cream, side * 1.43, 1.35, z, 1.04, 2.73, 0.16)
      part(wall, m.plum, side * 1.43, 0.53, z + 0.002, 1.05, 0.94, 0.17)
      part(wall, steel, side * 0.92, 1.23, z, 0.074, 2.55, 0.23)
      for (let i = 0; i < 10; i++)
        part(
          wall,
          i % 2 ? stripe : dark,
          side * 0.98,
          0.12 + i * 0.24,
          z,
          0.062,
          0.24,
          0.235,
        )
    }
    part(wall, m.cream, 0, 2.49, z, 2.12, 0.4, 0.15)
    part(wall, steel, 0, 0.018, z, 1.88, 0.036, 0.38)
  }
  portal(-18)
  portal(2)
  batch(wall)
  function door(z) {
    const halves = []
    for (const side of [-1, 1]) {
      const leaf = group(root, 0, 0, z)
      part(leaf, m.enamel, side * 0.45, 1.15, 0, 0.899, 2.3, 0.094)
      part(leaf, dark, side * 0.45, 1.67, 0, 0.65, 0.72, 0.115)
      part(leaf, steel, side * 0.45, 1.67, 0, 0.58, 0.65, 0.13)
      for (let i = 0; i < 5; i++)
        part(leaf, dark, side * 0.45, 0.32 + i * 0.068, 0, 0.42, 0.026, 0.12)
      part(leaf, m.plum, side * 0.45, 0.85, 0, 0.9, 0.23, 0.11)
      part(leaf, steel, side * 0.041, 1.15, 0, 0.049, 2.3, 0.15)
      halves.push(batch(leaf))
    }
    return (openness) =>
      halves.forEach(
        (leaf, i) => (leaf.position.x = (i ? 1 : -1) * openness * 0.92),
      )
  }
  const exit = door(-18),
    entry = door(2)
  const signs = ['02    NEXT COACH', '03    ENGINE CAB', 'EMERGENCY BRAKE'].map(
    (text) => {
      const map = texture(512, 80, (c) => {
        c.fillStyle = '#070c0c'
        c.fillRect(0, 0, 512, 80)
        c.textAlign = 'center'
        c.fillStyle = '#ffba52'
        c.font = 'bold 43px sans-serif'
        c.fillText(text, 256, 56, 490)
      })
      return part(
        root,
        new T.MeshBasicMaterial({ map }),
        0,
        2.47,
        -17.89,
        1.79,
        0.295,
        0.05,
      )
    },
  )
  const locks = [0, 1].map((id) => {
    const lock = group(root)
    lock.userData = { kind: 'lock', id }
    part(lock, dark, 0, 0, 0, 0.41, 0.47, 0.12)
    part(lock, stripe, 0, 0, 0.07, 0.375, 0.43, 0.055)
    part(lock, dark, 0, 0, 0.11, 0.305, 0.353, 0.04)
    part(lock, signal, 0, 0, 0.137, 0.166, 0.166, 0.025).rotation.z = 0.785
    for (const side of [-1, 1])
      part(lock, beacon, side * 0.163, 0, 0.124, 0.027, 0.384, 0.03)
    return batch(lock)
  })
  part(root, destination, 0, 2.47, 1.89, 1.79, 0.295, 0.05).rotation.y = Math.PI
  const gap = group(root)
  for (const side of [-1, 1]) {
    rod(
      gap,
      steel,
      [side * 0.94, 0.92, -17.96],
      [side * 0.94, 0.92, -20.1],
      0.042,
    )
    part(gap, beacon, side * 0.86, 0.055, -18, 0.12, 0.093, 0.25)
    part(gap, stripe, side * 0.86, 0.055, -20, 0.12, 0.093, 0.25)
    for (let j = 0; j < 18; j++)
      part(gap, steel, side * 0.75, -1.19, -19.2 - j * 0.68, 0.15, 0.18, 0.63)
  }
  part(gap, dark, 0, -0.59, -19, 0.38, 0.31, 2.18)
  batch(gap)
  const cab = group(root)
  const panel = group(cab, 0, 0, -17.72)
  part(panel, dark, 0, 0.52, 0, 2.47, 1.02, 0.72)
  part(panel, steel, 0, 1, 0, 2.54, 0.14, 0.81).rotation.x = 0.16
  for (const side of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const dial = part(
        panel,
        dark,
        side * (0.42 + j * 0.29),
        1.18,
        0.18,
        0.25,
        0.072,
        0.25,
        tube,
      )
      dial.rotation.x = 1.27
      part(
        panel,
        lit(0x89cdbc),
        dial.position.x,
        1.185,
        0.224,
        0.198,
        0.025,
        0.198,
        tube,
      ).rotation.x = 1.27
      part(
        panel,
        dark,
        dial.position.x,
        1.2,
        0.254,
        0.018,
        0.13,
        0.02,
      ).rotation.z = j - 0.85
    }
    for (let j = 0; j < 7; j++)
      part(
        panel,
        j % 3 === 0 ? beacon : signal,
        side * (0.38 + 0.105 * j),
        1.077,
        0.357,
        0.048,
        0.035,
        0.058,
      )
    rod(panel, steel, [side * 1.11, 1.1, 0], [side * 1.11, 2.35, 0], 0.045)
  }
  part(panel, dark, 0, 1.26, 0.28, 0.41, 0.58, 0.21)
  part(panel, stripe, 0, 1.39, 0.398, 0.24, 0.26, 0.032)
  part(panel, steel, 0, 1.45, 0.52, 0.068, 0.34, 0.074)
  part(panel, beacon, 0, 1.62, 0.53, 0.56, 0.12, 0.12)
  for (const side of [-1, 1])
    part(panel, beacon, 0.27 * side, 1.62, 0.53, 0.123, 0.123, 0.123, ball)
  batch(panel)
  const running = group(root)
  for (let i = 0; i < 9; i++) {
    for (const side of [-1, 1]) {
      part(
        running,
        signal,
        side * 0.92,
        0.017,
        -1.3 - i * 2,
        0.043,
        0.014,
        0.52,
      )
      part(running, steel, side * 1.79, 1.8, -0.86 - i * 2, 0.06, 0.4, 0.08)
    }
  }
  batch(running)
  function draw(s, t, motion) {
    root.visible = !!s.run
    if (!s.run) return
    root.position.z = -s.coach * coachLength
    cab.visible = s.coach === 2
    signs.forEach((m, i) => (m.visible = s.coach === i))
    next.visible = gap.visible = s.open > 0 && !cab.visible
    entry(s.seal || 0)
    exit(cab.visible ? 0 : s.open)
    signal.color.setRGB(1.7, 0.75 + motion * 0.29 * Math.sin(t * 8), 0.12)
    beacon.color.setRGB(cab.visible ? 2.4 : 1.6, 0.04, 0.01)
    locks.forEach((m, i) => {
      const l = s.locks[i]
      m.visible = !!l && !l.broken
      if (m.visible) m.position.set(l.x, l.y, l.z - root.position.z)
    })
  }
  return { root, locks, draw }
}
