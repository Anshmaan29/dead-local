import * as T from 'three'
import {
  ball,
  batch,
  clamp,
  group,
  lit,
  matte,
  mix,
  part,
  rod,
  rounded,
  smooth,
  texture,
} from './geometry.js'

// Low-detail emergency rig and editable source for the offline viewmodel bake.
export function buildRig(rig, detail = false) {
  const carbon = matte(0x25292a, 0.53, 0.31)
  const blued = matte(0x383b3b, 0.34, 0.66)
  const edge = matte(0x74716a, 0.37, 0.53)
  const rubber = matte(0x211e1d, 0.83)
  const wood = matte(0x644535, 0.58)
  const stitching = matte(0x627477, 0.76)
  const cuff = matte(0x293b45, 0.88)
  const handTone = matte(0x996447, 0.66)
  const knuckle = matte(0xb47c5a, 0.7)
  const nail = matte(0xa77b67, 0.67)
  const dot = lit(0xd9c5a0)
  function hand(root, x, y, z, direction) {
    const hand = group(root, x, y, z)
    const sleeve = group(hand)
    const forearmEnd = [0.077 * direction, -0.22, 0.42]
    rod(
      sleeve,
      cuff,
      [0.07 * direction, -0.213, 0.392],
      [0.112 * direction, -0.4, 0.66],
      0.156,
    )
    for (let i = 0; i < 6; i++) {
      const t = 0.21 + i * 0.035
      rod(
        sleeve,
        i % 2 ? cuff : carbon,
        [t * 0.18 * direction, -0.045 - 0.42 * t, t],
        [t * 0.18 * direction, -0.052 - 0.42 * t, t + 0.014],
        0.131 + i * 0.004,
      )
    }
    rod(sleeve, cuff, [0, -0.068, 0.05], forearmEnd, 0.125)
    rod(
      sleeve,
      carbon,
      [-0.006 * direction, -0.07, 0.076],
      [0.003 * direction, -0.085, 0.111],
      0.134,
    )
    rod(
      sleeve,
      stitching,
      [0.047 * direction, -0.089, 0.122],
      [0.095 * direction, -0.183, 0.29],
      0.012,
    )
    for (let i = 0; i < 4; i++)
      rounded(
        sleeve,
        i % 2 ? cuff : stitching,
        (i - 1.5) * 0.024,
        -0.058 - i * 0.007,
        0.132 + i * 0.014,
        0.018,
        0.021,
        0.045,
        0.009,
      )
    batch(sleeve)
    const skin = group(hand)
    part(
      skin,
      handTone,
      0,
      -0.034,
      0.038,
      0.103,
      0.096,
      0.151,
      ball,
    ).rotation.x = -0.68
    part(
      skin,
      handTone,
      direction * 0.01,
      0.002,
      0,
      0.095,
      0.132,
      0.082,
      ball,
    ).rotation.z = direction * -0.2
    for (let i = 0; i < 4; i++) {
      const dy = 0.042 - i * 0.025
      const off = i * 0.004
      const a = [direction * 0.039, dy, -0.01 + off]
      const b = [direction * 0.044, dy - 0.009, -0.062 + off]
      const c = [-direction * 0.015, dy - 0.016, -0.076 + off]
      rod(skin, handTone, a, b, 0.023 - i * 0.0014)
      part(skin, knuckle, ...b, 0.027, 0.023, 0.027, ball)
      rod(skin, handTone, b, c, 0.021 - i * 0.0012)
      const tip = part(
        skin,
        nail,
        direction * -0.015,
        c[1] + 0.009,
        c[2],
        0.013,
        0.004,
        0.013,
        ball,
      )
      tip.rotation.z = direction * 0.23
    }
    rod(
      skin,
      handTone,
      [direction * -0.039, -0.03, 0.024],
      [direction * -0.058, 0.022, -0.029],
      0.033,
    )
    part(
      skin,
      knuckle,
      direction * -0.058,
      0.026,
      -0.033,
      0.028,
      0.035,
      0.035,
      ball,
    )
    if (detail) {
      // Raised padding and double-stitched finger guards on the operator's glove.
      handTone.color.setHex(0x352d27)
      knuckle.color.setHex(0x53463b)
      nail.color.setHex(0x1d1b19)
      for (let i = 0; i < 4; i++) {
        const y = 0.044 - i * 0.025
        rounded(
          skin,
          carbon,
          direction * 0.048,
          y,
          -0.008,
          0.023,
          0.021,
          0.043,
          0.009,
        )
        for (let j = 0; j < 6; j++)
          part(
            skin,
            stitching,
            direction * 0.058,
            y - 0.008,
            -0.022 + j * 0.005,
            0.002,
            0.002,
            0.003,
          )
      }
      rounded(
        skin,
        rubber,
        direction * 0.037,
        -0.014,
        0.047,
        0.017,
        0.078,
        0.064,
        0.007,
      ).rotation.x = -0.45
      rod(skin, carbon, [0, -0.039, 0.062], [0, -0.072, 0.092], 0.125)
      for (let i = 0; i < 14; i++)
        part(
          skin,
          stitching,
          Math.cos(i * 0.45) * 0.063,
          -0.058 + 0.02 * Math.sin(i * 0.45),
          0.076 + Math.sin(i * 0.45) * 0.048,
          0.005,
          0.006,
          0.006,
        )
    }
    batch(skin)
    return hand
  }

  function sights(root, length, y) {
    rounded(root, carbon, 0, y + 0.004, -0.044, 0.077, 0.012, 0.039, 0.004)
    for (const x of [-0.03, 0.03]) {
      rounded(root, blued, x, y + 0.015, -0.043, 0.014, 0.016, 0.024, 0.004)
      part(root, dot, x, y + 0.016, -0.03, 0.005, 0.005, 0.003, ball)
    }
    rounded(
      root,
      carbon,
      0,
      y + 0.012,
      -length + 0.035,
      0.016,
      0.023,
      0.037,
      0.004,
    )
    part(root, dot, 0, y + 0.017, -length + 0.057, 0.006, 0.006, 0.005, ball)
  }
  const pistol = group(rig)
  const pistolBase = group(pistol)
  rounded(pistolBase, carbon, 0, -0.014, -0.155, 0.096, 0.066, 0.314, 0.012)
  const grip = rounded(
    pistolBase,
    rubber,
    0,
    -0.112,
    -0.034,
    0.078,
    0.159,
    0.1,
    0.018,
  )
  grip.rotation.x = 0.23
  rod(
    pistolBase,
    carbon,
    [-0.025, -0.037, -0.198],
    [-0.025, -0.102, -0.165],
    0.017,
  )
  rod(
    pistolBase,
    carbon,
    [-0.025, -0.102, -0.165],
    [-0.025, -0.104, -0.067],
    0.016,
  )
  for (const side of [-1, 1]) {
    part(
      pistolBase,
      edge,
      side * 0.05,
      -0.024,
      -0.085,
      0.008,
      0.025,
      0.028,
      ball,
    )
    part(
      pistolBase,
      edge,
      side * 0.046,
      -0.038,
      -0.12,
      0.01,
      0.018,
      0.018,
      ball,
    )
    rounded(
      pistolBase,
      carbon,
      side * 0.043,
      -0.103,
      -0.021,
      0.009,
      0.086,
      0.067,
      0.004,
    )
  }
  batch(pistolBase)
  const slide = group(pistol)
  rounded(slide, blued, 0, 0.033, -0.157, 0.093, 0.072, 0.32, 0.012)
  rounded(slide, edge, 0, 0.058, -0.157, 0.068, 0.019, 0.313, 0.008)
  rounded(slide, rubber, 0.024, 0.065, -0.138, 0.036, 0.009, 0.051, 0.004)
  for (const side of [-1, 1])
    for (let i = 0; i < 8; i++) {
      const notch = part(
        slide,
        carbon,
        side * 0.046,
        0.033,
        -0.036 - i * 0.01,
        0.005,
        0.056,
        0.004,
      )
      notch.rotation.x = -0.22
    }
  rounded(slide, carbon, 0, 0.03, -0.324, 0.082, 0.061, 0.026, 0.01)
  rod(slide, edge, [0, 0.038, -0.326], [0, 0.038, -0.344], 0.052)
  rod(slide, rubber, [0, 0.038, -0.344], [0, 0.038, -0.345], 0.035)
  sights(slide, 0.3, 0.073)
  batch(slide)
  const magazine = group(pistol, 0, -0.186, -0.02)
  rounded(magazine, carbon, 0, 0.021, 0, 0.056, 0.115, 0.069, 0.008)
  rounded(magazine, rubber, 0, -0.025, 0.01, 0.078, 0.018, 0.087, 0.007)
  batch(magazine)
  hand(pistol, 0.027, -0.086, -0.023, 1)
  const pistolSupport = hand(pistol, -0.061, -0.099, -0.072, -1)
  pistolSupport.rotation.set(-0.15, -0.18, -0.44)

  const shotgun = group(rig)
  const long = group(shotgun)
  rounded(long, blued, 0, 0.023, -0.186, 0.11, 0.099, 0.291, 0.013)
  rounded(long, edge, 0, 0.075, -0.186, 0.082, 0.019, 0.27, 0.008)
  rounded(long, rubber, 0.056, 0.024, -0.22, 0.012, 0.062, 0.106, 0.006)
  rounded(long, edge, 0.064, 0.018, -0.196, 0.016, 0.019, 0.052, 0.004)
  for (const x of [-0.048, 0.048])
    rounded(long, carbon, x, 0.011, -0.123, 0.023, 0.064, 0.112, 0.009)
  rod(long, blued, [0, 0.037, -0.28], [0, 0.037, -0.927], 0.05)
  rod(long, carbon, [0, -0.024, -0.3], [0, -0.024, -0.83], 0.041)
  rod(long, edge, [0, 0.037, -0.898], [0, 0.037, -0.932], 0.055)
  rod(long, rubber, [0, 0.037, -0.932], [0, 0.037, -0.933], 0.036)
  rounded(long, wood, 0, -0.04, 0.018, 0.099, 0.133, 0.223, 0.028).rotation.x =
    0.29
  rounded(long, rubber, 0, -0.069, 0.117, 0.107, 0.123, 0.025, 0.012)
  sights(long, 0.86, 0.074)
  batch(long)
  const pump = group(shotgun)
  rounded(pump, wood, 0, -0.02, -0.52, 0.096, 0.071, 0.24, 0.018)
  for (let i = 0; i < 11; i++)
    rounded(
      pump,
      i % 2 ? rubber : carbon,
      0,
      -0.033,
      -0.621 + i * 0.02,
      0.097,
      0.053,
      0.008,
      0.004,
    )
  batch(pump)
  hand(shotgun, 0.023, -0.069, -0.067, 1)
  const longSupport = hand(pump, -0.025, -0.083, -0.496, -1)
  longSupport.rotation.set(-0.4, -0.27, -0.52)

  const carbine = group(rig)
  const hardware = group(carbine)
  rounded(hardware, blued, 0, 0.014, -0.2, 0.115, 0.127, 0.41, 0.009)
  rounded(hardware, rubber, 0, -0.054, 0.079, 0.102, 0.145, 0.19, 0.021)
  rounded(hardware, carbon, 0, 0.024, -0.535, 0.091, 0.109, 0.33, 0.013)
  rounded(hardware, edge, -0.059, 0.012, -0.135, 0.012, 0.034, 0.155, 0.004)
  rounded(hardware, rubber, 0.064, 0.006, -0.18, 0.016, 0.053, 0.124, 0.004)
  const rifleMag = group(carbine)
  rounded(
    rifleMag,
    blued,
    0,
    -0.138,
    -0.251,
    0.076,
    0.215,
    0.106,
    0.014,
  ).rotation.x = 0.15
  for (let i = 0; i < 28; i++)
    part(hardware, carbon, 0, 0.09, -0.054 - i * 0.022, 0.088, 0.018, 0.014)
  for (let i = 0; i < 10; i++)
    for (const side of [-1, 1]) {
      part(
        hardware,
        rubber,
        side * 0.046,
        0.043,
        -0.39 - i * 0.029,
        0.008,
        0.038,
        0.018,
      ).rotation.x = 0.25
      part(
        hardware,
        edge,
        side * 0.046,
        -0.013,
        -0.39 - i * 0.029,
        0.006,
        0.009,
        0.015,
      )
    }
  rod(hardware, blued, [0, 0.026, -0.67], [0, 0.026, -0.89], 0.041)
  rod(hardware, carbon, [0, 0.026, -0.8], [0, 0.026, -0.91], 0.061)
  for (const side of [-1, 1]) {
    rounded(
      hardware,
      carbon,
      side * 0.056,
      0.161,
      -0.235,
      0.017,
      0.135,
      0.085,
      0.008,
    )
    for (let i = 0; i < 4; i++)
      part(
        hardware,
        edge,
        side * 0.049,
        0.038,
        -0.11 - i * 0.053,
        0.025,
        0.013,
        0.017,
        ball,
      )
  }
  rounded(hardware, carbon, 0, 0.223, -0.235, 0.122, 0.018, 0.084, 0.007)
  rounded(hardware, edge, 0, 0.11, -0.235, 0.117, 0.024, 0.08, 0.006)
  part(hardware, lit(0xff4416), 0, 0.166, -0.201, 0.007, 0.007, 0.006, ball)
  for (let i = 0; i < 3; i++)
    part(
      hardware,
      lit(0xff9e28),
      -0.058,
      -0.014,
      -0.265 + i * 0.015,
      0.004,
      0.028,
      0.006,
    ).rotation.x = 0.4
  // Rivets, a hooded optic, a charging handle and a ribbed shoulder pad.
  for (const side of [-1, 1]) {
    rounded(
      hardware,
      blued,
      side * 0.052,
      -0.008,
      0.007,
      0.046,
      0.026,
      0.09,
      0.007,
    )
    rounded(
      hardware,
      edge,
      side * 0.064,
      0.123,
      -0.235,
      0.008,
      0.04,
      0.048,
      0.004,
    )
    for (let j = 0; j < 9; j++)
      part(
        hardware,
        carbon,
        side * 0.05,
        -0.063,
        0.026 + j * 0.015,
        0.011,
        0.063,
        0.006,
      )
    for (let j = 0; j < 4; j++)
      rod(
        hardware,
        edge,
        [side * 0.055, 0.19, -0.225 - j * 0.012],
        [side * 0.066, 0.19, -0.225 - j * 0.012],
        0.008,
      )
    rod(
      hardware,
      blued,
      [side * 0.056, 0.166, -0.247],
      [side * 0.079, 0.166, -0.247],
      0.045,
    )
  }
  rounded(hardware, carbon, 0, 0.003, 0.095, 0.111, 0.05, 0.18, 0.009)
  for (let j = 0; j < 8; j++)
    part(hardware, blued, 0, 0.03, 0.02 + j * 0.02, 0.085, 0.006, 0.011)
  const bolt = group(carbine)
  if (detail) {
    // Art-only receiver details, recessed grip ribs and variable-size optic dials.
    for (let side of [-1, 1]) {
      rounded(
        hardware,
        carbon,
        side * 0.058,
        0.016,
        -0.135,
        0.017,
        0.051,
        0.185,
        0.007,
      )
      rounded(
        hardware,
        rubber,
        side * 0.067,
        0.018,
        -0.13,
        0.008,
        0.031,
        0.148,
        0.003,
      )
      rounded(
        bolt,
        edge,
        side * 0.073,
        0.018,
        -0.13,
        0.007,
        0.022,
        0.075,
        0.003,
      )
      for (let j = 0; j < 12; j++)
        rounded(
          hardware,
          edge,
          side * 0.058,
          -0.023,
          -0.236 + j * 0.013,
          0.008,
          0.009,
          0.006,
          0.002,
        )
      for (let j = 0; j < 5; j++)
        rounded(
          rifleMag,
          carbon,
          side * 0.039,
          -0.146,
          -0.293 + j * 0.02,
          0.006,
          0.159,
          0.008,
          0.003,
        ).rotation.x = 0.15
      for (let j = 0; j < 24; j++) {
        let a = (j * Math.PI) / 12
        part(
          hardware,
          j % 3 ? rubber : blued,
          side * 0.075,
          0.166 + Math.cos(a) * 0.025,
          -0.247 + Math.sin(a) * 0.025,
          0.018,
          0.006,
          0.005,
        ).rotation.x = a
      }
      for (let j = 0; j < 3; j++) {
        let z = -0.05 - j * 0.11
        rod(
          hardware,
          edge,
          [side * 0.062, 0.056, z],
          [side * 0.068, 0.056, z],
          0.013,
        )
        rod(
          hardware,
          rubber,
          [side * 0.068, 0.056, z],
          [side * 0.069, 0.056, z],
          0.007,
        )
      }
    }
    rounded(rifleMag, rubber, 0, -0.24, -0.268, 0.084, 0.022, 0.115, 0.006)
    for (let j = 0; j < 8; j++)
      part(hardware, rubber, 0, 0.23, -0.202 - j * 0.009, 0.108, 0.011, 0.005)
    for (let j = 0; j < 4; j++)
      part(
        hardware,
        j === 2 ? dot : edge,
        -0.034 + j * 0.012,
        0.119,
        -0.191,
        0.007,
        0.002,
        0.002,
      )
    batch(rifleMag)
    batch(bolt)
  }
  batch(hardware)
  const glass = part(
    carbine,
    new T.MeshPhysicalMaterial({
      color: 0x267184,
      transparent: true,
      opacity: 0.22,
      roughness: 0.14,
    }),
    0,
    0.165,
    -0.239,
    0.092,
    0.092,
    0.003,
  )
  glass.material.depthWrite = false
  hand(carbine, 0.02, -0.082, -0.068, 1)
  const support = hand(carbine, -0.034, -0.066, -0.483, -1)
  support.rotation.set(-0.27, -0.41, -0.36)

  const nodes = {
    pistol,
    shotgun,
    carbine,
    slide,
    magazine,
    pistolSupport,
    pump,
    longSupport,
    support,
    rifleMag,
    bolt,
  }
  for (const [name, node] of Object.entries(nodes)) node.name = name
  for (const [name, mat] of Object.entries({
    carbon,
    blued,
    edge,
    rubber,
    wood,
    stitching,
    cuff,
    handTone,
    knuckle,
    nail,
    dot,
  }))
    mat.name = name
  return nodes
}
