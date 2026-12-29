import { createExpress } from './express.js'
import * as T from 'three'
import { gateZ, plate } from '../core/game.js'
import {
  emitter,
  batch,
  box,
  group,
  lit,
  part,
  random,
  rod,
  rounded,
  sheet,
  texture,
  tube,
} from './geometry.js'
import { coachMaterials } from './materials.js'

const sides = [-1, 1]
const rim = new T.TorusGeometry(1, 0.075, 5, 26)
const axisZ = Math.PI / 2

function placards() {
  const rng = random(732)
  function sign(w, h, background, ink, paint) {
    return new T.MeshBasicMaterial({
      map: texture(w, h, (c) => {
        c.fillStyle = background
        c.fillRect(0, 0, w, h)
        c.strokeStyle = ink
        c.lineWidth = 2
        c.strokeRect(8, 8, w - 16, h - 16)
        c.fillStyle = ink
        c.textBaseline = 'middle'
        paint(c, w, h)
        for (let i = 0; i < (w * h) / 90; i++) {
          c.fillStyle = i % 3 ? '#332d2319' : '#e5d2ab38'
          c.fillRect(rng() * w, rng() * h, rng() * 13 + 1, rng() * 2 + 0.3)
        }
      }),
      color: 0xbfb2a0,
    })
  }
  const devanagari =
    '"Devanagari Sangam MN","Noto Sans Devanagari","Nirmala UI",sans-serif'
  return {
    station: sign(512, 128, '#d4c5a3', '#28232a', (c) => {
      c.font = 'bold 71px ' + devanagari
      c.fillText('दादर', 32, 71)
      c.fillRect(211, 28, 3, 72)
      c.font = 'bold 49px sans-serif'
      c.fillText('DADAR', 245, 68)
    }),
    notice: sign(384, 128, '#c9c0a2', '#3d2630', (c) => {
      c.font = 'bold 35px ' + devanagari
      c.fillText('दरवाजापासून दूर राहा', 20, 46)
      c.font = 'bold 23px sans-serif'
      c.fillText('KEEP CLEAR OF THE DOORS', 20, 95)
    }),
    coach: sign(256, 96, '#67364c', '#f2e0bf', (c) => {
      c.font = 'bold 37px ' + devanagari
      c.fillText('मध्य रेल्वे', 26, 32)
      c.font = 'bold 21px sans-serif'
      c.fillText('CENTRAL RAILWAY', 26, 69)
    }),
    sill: sign(512, 64, '#c38a2f', '#232220', (c, w, h) => {
      for (let x = -25; x < w; x += 63) {
        c.beginPath()
        c.moveTo(x, h)
        c.lineTo(x + 35, h)
        c.lineTo(x + 78, 0)
        c.lineTo(x + 43, 0)
        c.fill()
      }
    }),
  }
}

function rainGlass() {
  const rng = random(98327)
  return new T.MeshBasicMaterial({
    map: texture(256, 128, (c, w, h) => {
      c.fillStyle = '#335b811c'
      c.fillRect(0, 0, w, h)
      for (let i = 0; i < 290; i++) {
        const x = rng() * w
        const y = rng() * h
        const length = rng() ** 3 * 32 + 1
        c.strokeStyle = i % 4 ? '#a8ceed60' : '#e1effeaa'
        c.lineWidth = 0.35 + rng() * 0.7
        c.beginPath()
        c.moveTo(x, y)
        c.quadraticCurveTo(
          x + length * 0.08,
          y + length * 0.6,
          x + length * 0.24,
          y + length,
        )
        c.stroke()
        c.fillStyle = '#c0dfec70'
        c.fillRect(x - 0.6, y, 1.2, 1.3)
      }
      const edge = c.createLinearGradient(0, 0, 0, h)
      edge.addColorStop(0, '#7ca4c46b')
      edge.addColorStop(0.25, '#47799707')
      edge.addColorStop(0.74, '#56809e14')
      edge.addColorStop(1, '#80a6c46b')
      c.fillStyle = edge
      c.fillRect(0, 0, w, h)
    }),
    side: T.DoubleSide,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  })
}

function hoop(m) {
  const pivot = group(null)
  part(pivot, m.rubber, 0, -0.075, 0, 0.029, 0.15, 0.044)
  const path = new T.CatmullRomCurve3(
    [
      new T.Vector3(-0.078, -0.32, 0),
      new T.Vector3(0.078, -0.32, 0),
      new T.Vector3(0.094, -0.29, 0),
      new T.Vector3(0.029, -0.163, 0),
      new T.Vector3(0, -0.143, 0),
      new T.Vector3(-0.029, -0.163, 0),
      new T.Vector3(-0.094, -0.29, 0),
    ],
    true,
    'centripetal',
  )
  part(
    pivot,
    m.handle,
    0,
    0,
    0,
    1,
    1,
    1,
    new T.TubeGeometry(path, 18, 0.013, 5, true),
  )
  return batch(pivot)
}

function handholds(root, prototype, points) {
  const meshes = prototype.children.map((mesh) => {
    const instances = new T.InstancedMesh(
      mesh.geometry,
      mesh.material,
      points.length,
    )
    instances.instanceMatrix.setUsage(T.DynamicDrawUsage)
    instances.frustumCulled = false
    root.add(instances)
    return instances
  })
  const pivot = new T.Object3D()
  return (clock, sway, motion) => {
    for (let i = 0; i < points.length; i++) {
      const [side, z] = points[i]
      pivot.position.set(side * 0.77, 2.44, z)
      pivot.rotation.set(
        motion * Math.sin(clock * 2.5 + i * 0.37) * 0.036,
        0,
        motion * (sway * 0.066 + Math.sin(clock * 1.7 + i * 0.23) * 0.045),
      )
      pivot.updateMatrix()
      for (const mesh of meshes) mesh.setMatrixAt(i, pivot.matrix)
    }
    for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true
  }
}

function fan(root, fixed, m, z) {
  part(fixed, m.rubber, 0, 2.63, z, 0.2, 0.115, 0.2, tube)
  for (const radius of [0.17, 0.26, 0.36]) {
    const ring = part(fixed, m.trim, 0, 2.46, z, radius, radius, 0.17, rim)
    ring.rotation.x = -axisZ
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    rod(
      fixed,
      m.trim,
      [0, 2.46, z],
      [Math.sin(a) * 0.36, 2.46, z + Math.cos(a) * 0.36],
      0.012,
    )
  }
  const rotor = group(root, 0, 2.51, z)
  part(rotor, m.trim, 0, 0, 0, 0.135, 0.045, 0.135, tube)
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3
    const blade = rounded(
      rotor,
      m.trim,
      Math.sin(a) * 0.19,
      0,
      Math.cos(a) * 0.19,
      0.106,
      0.026,
      0.235,
      0.012,
    )
    blade.rotation.set(0, a + 0.27, 0.14)
  }
  return batch(rotor)
}

export function createTrain(front, rear, contact) {
  const m = coachMaterials()
  const glass = rainGlass()
  const signs = placards()
  const lamp = emitter(0xffd6a0, 2.7)
  const destination = new T.MeshBasicMaterial({
    map: texture(1024, 192, () => {}),
  })
  const panel = destination.map.image.getContext('2d')
  let lastSign = ''
  function updateSign({
    name = 'Arjun',
    city = 'Mumbai',
    station = 'Dadar',
  } = {}) {
    const text = city.toUpperCase() + '  /  ' + station.toUpperCase()
    if (lastSign === text + name) return
    lastSign = text + name
    const localNames = {
      Dadar: 'दादर',
      Nizamuddin: 'निज़ामुद्दीन',
      Howrah: 'হাওড়া',
      Central: 'சென்ட்ரல்',
      Junction: 'जंक्शन',
      Majestic: 'ಮೆಜೆಸ್ಟಿಕ್',
      Deccan: 'దక్కన్',
    }
    const placard = signs.station.map.image.getContext('2d')
    placard.fillStyle = '#d4c5a3'
    placard.fillRect(12, 12, 488, 104)
    placard.fillStyle = '#28232a'
    placard.textAlign = 'center'
    placard.font = 'bold 52px sans-serif'
    placard.fillText(localNames[station] || city, 119, 67, 204)
    placard.fillRect(230, 28, 3, 72)
    placard.font = 'bold 49px sans-serif'
    placard.fillText(station.toUpperCase(), 367, 67, 240)
    signs.station.map.needsUpdate = true
    panel.fillStyle = '#0e0d08'
    panel.fillRect(0, 0, 1024, 192)
    panel.textAlign = 'center'
    panel.font = 'bold 90px sans-serif'
    panel.fillStyle = '#ffb347'
    panel.fillText(text, 512, 86, 790)
    panel.font = 'bold 63px sans-serif'
    panel.fillStyle = '#ffefd1'
    panel.fillText('09    ·    ' + name.toUpperCase(), 512, 164, 779)
    destination.map.needsUpdate = true
  }
  glass.map.wrapT = T.RepeatWrapping
  const halos = new T.MeshBasicMaterial({
    map: texture(64, 64, (c) => {
      const g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
      g.addColorStop(0, 'rgba(255, 191, 113, .15)')
      g.addColorStop(0.55, 'rgba(255, 175, 91, .055)')
      g.addColorStop(1, 'rgba(251, 156, 67, 0)')
      c.fillStyle = g
      c.fillRect(0, 0, 64, 64)
    }),
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
  })
  const handles = []
  const fans = []
  const grip = hoop(m)

  function carriage(root, from, to) {
    const fixed = group(root)
    const panes = group(root)
    const decals = group(root)
    const holds = [],
      seats = []
    const mid = (from + to) / 2
    const length = to - from
    part(fixed, m.floor, 0, -0.073, mid, 3.82, 0.146, length)
    part(fixed, m.roof, 0, 2.736, mid, 2.73, 0.15, length)
    for (let z = from + 0.4; z < to - 0.15; z += 1.97) {
      part(fixed, m.trim, 0, 2.654, z, 2.85, 0.032, 0.059)
      part(fixed, m.steel, 0, 2.636, z + 0.023, 2.79, 0.009, 0.018)
    }
    for (const side of sides) {
      const x = side * 1.87
      const cap = part(
        fixed,
        m.roof,
        side * 1.58,
        2.61,
        mid,
        0.66,
        0.103,
        length,
      )
      cap.rotation.z = -side * 0.34
      part(fixed, m.enamel, x, 0.469, mid, 0.1, 0.94, length)
      part(fixed, m.rubber, side * 1.816, 0.11, mid, 0.045, 0.22, length)
      part(fixed, m.plum, side * 1.932, 0.603, mid, 0.035, 0.48, length)
      part(fixed, m.cream, x, 2.203, mid, 0.11, 0.64, length)
      part(fixed, m.trim, side * 1.82, 0.94, mid, 0.105, 0.058, length)
      for (const [railX, y, diameter] of [
        [0.77, 2.47, 0.042],
        [1.52, 2.31, 0.036],
        [1.29, 2.31, 0.031],
        [1.73, 2.31, 0.026],
      ]) {
        rod(
          fixed,
          m.steel,
          [side * railX, y, from],
          [side * railX, y, to],
          diameter,
        )
      }
      for (let i = from; i < to - 0.1; i += 2) {
        const span = Math.min(2, to - i)
        const z = i + span / 2
        part(fixed, m.enamel, x, 1.48, i + 0.075, 0.15, 1.22, 0.15)
        part(fixed, m.trim, side * 1.837, 1.98, z, 0.115, 0.079, span - 0.1)
        part(fixed, m.rubber, side * 1.874, 1.46, i + 0.17, 0.08, 1.0, 0.046)
        for (let j = 0; j < 4; j++) {
          const y = 1.05 + j * 0.235
          rod(
            fixed,
            m.steel,
            [side * 1.79, y, i + 0.15],
            [side * 1.79, y, i + span - 0.04],
            0.026,
          )
        }
        part(
          panes,
          glass,
          side * 1.895,
          1.465,
          z + 0.05,
          span - 0.19,
          0.96,
          1,
          sheet,
        ).rotation.y = side * axisZ
        part(fixed, m.enamel, side * 1.58, 0.25, z, 0.49, 0.39, span - 0.24)
        seats.push([side, z, span])

        rod(
          fixed,
          m.piping,
          [side * 1.181, 0.505, i + 0.16],
          [side * 1.181, 0.505, i + span - 0.16],
          0.016,
        )
        for (let j = 1; j < 4; j++) {
          const cut = i + (j * span) / 4
          part(
            fixed,
            m.piping,
            side * 1.688,
            0.745,
            cut,
            0.01,
            0.336,
            0.008,
          ).rotation.z = -side * 0.09
        }
        rod(
          fixed,
          m.trim,
          [side * 1.21, 0.03, i + 0.25],
          [side * 1.21, 0.46, i + 0.25],
          0.032,
        )
        const post = i + 0.13
        rod(
          fixed,
          m.steel,
          [side * 1.1, 0.015, post],
          [side * 1.1, 2.7, post],
          0.038,
        )
        rod(
          fixed,
          m.steel,
          [side * 1.1, 0.83, post],
          [side * 1.78, 0.92, post],
          0.037,
        )
        part(fixed, m.trim, side * 1.1, 0.024, post, 0.096, 0.05, 0.092, tube)
        rod(
          fixed,
          m.trim,
          [side * 1.72, 2.31, post],
          [side * 1.32, 2.31, post],
          0.027,
        )
        for (let j = 0; j < 3; j++)
          if (i + 0.34 + j * 0.59 < to - 0.1)
            holds.push([side, i + 0.34 + j * 0.59])
        rounded(
          fixed,
          m.trim,
          side * 1.07,
          2.648,
          z,
          0.197,
          0.087,
          span - 0.32,
          0.017,
        )
        rounded(
          fixed,
          lamp,
          side * 1.07,
          2.598,
          z,
          0.134,
          0.026,
          span - 0.43,
          0.01,
        )
        const spill = part(
          decals,
          halos,
          side * 1.07,
          2.568,
          z,
          0.82,
          span - 0.05,
          1,
          sheet,
        )
        spill.rotation.x = -axisZ
        if ((Math.round((i - from) / 2) + (side + 1) / 2) % 2 === 0) {
          const notice = part(
            fixed,
            signs.notice,
            side * 1.809,
            2.19,
            z,
            0.61,
            0.202,
            1,
            sheet,
          )
          notice.rotation.y = -side * axisZ
        }
      }
      part(
        decals,
        contact,
        side * 1.48,
        0.004,
        mid,
        1.46,
        length + 1.0,
        1,
        sheet,
      ).rotation.x = -axisZ
    }
    const cushion = rounded(
      group(null),
      m.blue,
      0,
      0,
      0,
      0.685,
      0.116,
      1.84,
      0.055,
    )
    const rows = new T.InstancedMesh(cushion.geometry, m.blue, seats.length * 2)
    seats.forEach(([side, z, span], i) => {
      cushion.position.set(side * 1.492, 0.491, z)
      cushion.rotation.set(0, 0, 0)
      cushion.scale.set(1, 1, (span - 0.16) / 1.84)
      cushion.updateMatrix()
      rows.setMatrixAt(i * 2, cushion.matrix)
      cushion.position.set(side * 1.743, 0.733, z)
      cushion.rotation.z = Math.PI / 2 - side * 0.09
      cushion.scale.set(0.67, 1.11, (span - 0.145) / 1.84)
      cushion.updateMatrix()
      rows.setMatrixAt(i * 2 + 1, cushion.matrix)
    })
    root.add(rows)
    handles.push(handholds(root, grip, holds))
    for (let z = from + (root === front ? 2.7 : 1.22); z < to; z += 4)
      fans.push(fan(root, fixed, m, z))
    batch(decals)
    batch(panes)
    return batch(fixed)
  }

  const express = createExpress(front.parent, carriage, m, destination)
  carriage(front, gateZ, 3.5)
  carriage(rear, -16, gateZ)
  const ends = group(rear)
  part(ends, m.enamel, 0, 1.34, -15.91, 3.73, 2.68, 0.15)
  part(ends, m.plum, 0, 0.49, -15.825, 3.7, 0.79, 0.028)
  rounded(ends, m.trim, 0, 1.36, -15.82, 0.87, 2.62, 0.12)
  part(ends, m.roof, 0, 1.5, -15.73, 0.73, 1.81, 0.06)
  part(ends, signs.station, 1.06, 2.3, -15.815, 0.77, 0.194, 1, sheet)
  part(ends, signs.coach, -1.02, 2.3, -15.815, 0.65, 0.24, 1, sheet)
  for (const side of sides) {
    const x = side * 1.17
    const shield = rounded(
      ends,
      m.trim,
      x,
      1.47,
      -15.8,
      0.62,
      0.81,
      0.11,
      0.065,
    )
    shield.rotation.z = side * 0.015
    part(ends, m.plum, x, 1.47, -15.73, 0.51, 0.69, 0.04)
  }
  batch(ends)

  const target = group(rear, plate.x, plate.y, plate.z)
  target.userData.kind = 'plate'
  const paint = m.yellow.clone()
  paint.onBeforeCompile = m.yellow.onBeforeCompile
  paint.customProgramCacheKey = m.yellow.customProgramCacheKey
  paint.emissive.setHex(0xffa020)
  paint.emissiveIntensity = 0.19
  rounded(target, paint, 0, 0, 0, 1.08, 0.445, 0.069, 0.036)
  for (const radius of [0.077, 0.155])
    part(target, m.rubber, 0, 0, 0.041, radius, radius, 0.114, rim)
  for (const x of [-0.448, 0.448]) {
    for (const y of [-0.148, 0.148])
      part(target, m.trim, x, y, 0.045, 0.038, 0.018, 0.038, tube).rotation.x =
        axisZ
  }
  batch(target)
  const hanging = group(rear)
  for (const side of sides)
    rod(
      hanging,
      m.trim,
      [side * 0.41, 2.485, plate.z],
      [side * 0.5, 2.719, plate.z - 0.2],
      0.019,
    )
  batch(hanging)

  const gate = group(rear, 0, 0, gateZ)
  const vestibule = group(front, 0, 0, gateZ - 0.17)
  for (const side of sides) {
    rounded(
      vestibule,
      m.trim,
      side * 1.81,
      1.265,
      0.076,
      0.31,
      2.51,
      0.173,
      0.034,
    )
    part(vestibule, m.enamel, side * 1.42, 1.33, 0.066, 0.74, 2.54, 0.093)
    part(vestibule, m.plum, side * 1.42, 0.61, 0.014, 0.74, 0.43, 0.018)
    part(vestibule, m.trim, side * 1.05, 1.262, 0.055, 0.095, 2.5, 0.124)
    rounded(
      vestibule,
      lit(0xb85336),
      side * 1.647,
      2.12,
      0.005,
      0.083,
      0.105,
      0.025,
      0.011,
    )
  }
  part(vestibule, m.roof, 0, 2.657, 0.072, 3.55, 0.167, 0.14)
  part(vestibule, m.trim, 0, -0.033, 0.094, 2.85, 0.086, 0.2)
  rounded(vestibule, m.rubber, 0, -0.281, -0.1, 0.43, 0.214, 0.46, 0.048)
  batch(vestibule)
  const frame = group(gate)
  for (const side of sides) {
    const x = side * 1.4
    part(frame, m.enamel, x, 1.31, -0.05, 0.99, 2.62, 0.25)
    part(frame, m.plum, x, 0.54, 0.1, 0.98, 0.58, 0.06)
    rounded(frame, m.trim, side * 1.024, 1.29, 0.114, 0.125, 2.58, 0.175, 0.02)
    rounded(frame, m.steel, side * 0.966, 1.29, 0.184, 0.035, 2.56, 0.07, 0.01)
    for (const y of [0.28, 0.65, 1.09, 1.55, 1.95, 2.3]) {
      part(
        frame,
        m.steel,
        side * 1.075,
        y,
        0.228,
        0.044,
        0.018,
        0.044,
        tube,
      ).rotation.x = axisZ
    }
    const notice = part(
      frame,
      side === -1 ? signs.station : signs.notice,
      x,
      1.96,
      0.106,
      0.65,
      side === -1 ? 0.163 : 0.217,
      1,
      sheet,
    )
    notice.rotation.z = side * 0.012
  }
  part(frame, destination, 0, 2.48, 0.177, 1.91, 0.341, 1, sheet)
  rounded(frame, m.trim, 0, 2.619, 0.025, 1.99, 0.164, 0.286)
  part(frame, m.steel, 0, 0.014, 0.026, 1.91, 0.028, 0.29)
  part(frame, signs.sill, 0, 0.03, 0.018, 1.88, 0.235, 1, sheet).rotation.x =
    -axisZ
  const signalPaint = lit(0xff592b)
  const signal = rounded(
    frame,
    signalPaint,
    1.19,
    2.531,
    0.203,
    0.146,
    0.093,
    0.074,
    0.036,
  )
  for (const x of [1.142, 1.19, 1.238])
    rod(frame, m.trim, [x, 2.478, 0.252], [x, 2.585, 0.252], 0.012)
  const latch = group(gate, 1.085, 1.385, 0.267)
  rounded(frame, m.trim, 1.093, 1.265, 0.242, 0.136, 0.34, 0.078)
  const latchPaint = m.yellow
  rod(latch, latchPaint, [0, 0.078, 0.016], [-0.033, -0.185, 0.075], 0.062)
  rounded(latch, latchPaint, -0.017, -0.185, 0.073, 0.105, 0.055, 0.1)
  part(latch, m.trim, 0, 0.079, 0.047, 0.06, 0.022, 0.06, tube).rotation.x =
    axisZ
  batch(latch)
  batch(frame)

  const door = group(gate, 0.958, 0, 0.092)
  for (let i = 0; i <= 10; i++) {
    const x = -i * 0.189
    part(door, m.trim, x, 1.298, 0, i === 10 ? 0.064 : 0.025, 2.55, 0.037)
    if (i === 10) continue
    for (let j = 0; j < 6; j++) {
      const y = 0.16 + j * 0.419
      rod(
        door,
        m.steel,
        [x, y, 0.031],
        [x - 0.189, y + 0.385, 0.031],
        0.019,
        box,
      )
      rod(
        door,
        m.trim,
        [x, y + 0.385, 0.037],
        [x - 0.189, y, 0.037],
        0.017,
        box,
      )
      part(
        door,
        m.steel,
        x - 0.0945,
        y + 0.192,
        0.052,
        0.021,
        0.014,
        0.021,
        tube,
      ).rotation.x = axisZ
    }
  }
  for (const y of [0.081, 2.54])
    part(door, m.steel, -0.943, y, 0.013, 1.9, 0.055, 0.055)
  batch(door)
  const gateLight = new T.PointLight(0xff4427, 1.1, 3.7)
  gateLight.position.set(1.19, 2.48, 0.34)
  gate.add(gateLight)

  const bogies = group(rear)
  for (const z of [-13.95, -7.15]) {
    part(bogies, m.trim, 0, -0.34, z, 2.22, 0.47, 1.52)
    for (const axle of [z - 0.58, z + 0.58]) {
      rod(bogies, m.trim, [-1.06, -0.72, axle], [1.06, -0.72, axle], 0.155)
      for (const side of sides)
        part(
          bogies,
          m.rubber,
          side * 0.761,
          -0.72,
          axle,
          0.76,
          0.169,
          0.76,
          tube,
        ).rotation.z = axisZ
    }
  }
  part(bogies, m.trim, 0, -0.36, gateZ + 0.2, 0.33, 0.18, 0.57)
  rounded(bogies, m.rubber, 0, -0.28, gateZ + 0.47, 0.42, 0.22, 0.13)
  batch(bogies)

  const litter = group(front)
  const paper = new T.MeshStandardMaterial({
    color: 0x967e61,
    side: T.DoubleSide,
  })
  for (let i = 0; i < 9; i++) {
    const ticket = part(
      litter,
      paper,
      Math.sin(i * 9) * 0.82,
      0.009 + i * 0.001,
      -0.85 - i * 0.41,
      0.089,
      0.16,
      1,
      sheet,
    )
    ticket.rotation.set(-axisZ, 0, i * 0.89)
  }
  batch(litter)
  const bag = group(rear)
  bag.userData.kind = 'bag'
  const canvas = new T.MeshStandardMaterial({
    color: 0x59372e,
    roughness: 0.95,
  })
  rounded(bag, canvas, 0, 0, 0, 0.635, 0.52, 0.399, 0.075)
  rounded(bag, canvas, 0, 0.014, 0.197, 0.48, 0.31, 0.079, 0.049)
  for (const x of [-0.205, 0.205]) {
    rounded(bag, m.rubber, x, 0, 0.031, 0.031, 0.532, 0.401, 0.012)
    part(bag, m.trim, x, 0.075, 0.245, 0.054, 0.058, 0.018)
  }
  rod(bag, m.rubber, [-0.104, 0.266, 0.025], [0.104, 0.266, 0.025], 0.042)
  batch(bag)

  return {
    express,
    draw(s, clock, motion) {
      updateSign(s.profile)
      bogies.visible = s.separation > 0
      glass.map.offset.y = motion * ((clock * 0.043) % 1)
      const outage = s.chapter === 1 && s.signal < 3
      lamp.color
        .setHex(
          s.coach === 2
            ? 0xff7341
            : s.chapter === 6 || s.coach === 1
              ? 0x81cfff
              : 0xffd39a,
        )
        .multiplyScalar(
          (outage
            ? 0.018 + motion * (s.lightning || 0) * 6
            : s.opening
              ? 1.4 + 1.1 * motion * Math.sin(clock * 21)
              : 2.7) *
            (1 -
              motion *
                0.31 *
                Math.pow(Math.max(0, Math.sin(clock * 8.35)), 16)),
        )
      door.position.z =
        0.092 +
        (s.opening
          ? motion *
            0.066 *
            Math.sin(clock * 23) *
            Math.min(1, (s.blast || 0) * 7)
          : 0)
      door.userData.targetable = !s.opening
      door.scale.x = 0.042 + 0.958 * s.gate
      latch.rotation.z = -0.57 * s.gate
      paint.emissiveIntensity =
        s.lure > 0
          ? 0.45
          : s.phase === 'rescue'
            ? 1.4 + motion * 0.6 * Math.sin(clock * 6)
            : 0.19
      signal.material.color.setHex(s.safe && s.gate >= 1 ? 0x90b4a3 : 0xff592b)
      gateLight.color.copy(signal.material.color)
      gateLight.intensity = s.safe
        ? 1.35
        : 1.8 + motion * 0.35 * Math.sin(clock * 5.2)
      if (s.shock > 0) {
        const slide = 1 - s.shock / 0.65
        litter.position.z = -5.5 * slide * (2 - slide)
        litter.position.y = motion * Math.sin(slide * Math.PI) * 0.21
      } else if (!s.brake) litter.position.set(0, 0, 0)
      bag.position.copy(s.bag.translation())
      bag.quaternion.copy(s.bag.rotation())
      for (const sway of handles) sway(clock, s.sway, motion)
      for (const [i, rotor] of fans.entries())
        rotor.rotation.y = i + clock * 8.5 * motion
    },
  }
}
