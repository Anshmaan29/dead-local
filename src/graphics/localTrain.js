import * as T from 'three'
import {
  repeatAlongTrack,
  emitter,
  batch,
  part,
  group,
  lit,
  matte,
  rod,
  rounded,
  texture,
  ball,
} from './geometry.js'

// Western Railway-inspired local on the adjacent track. The leading cab faces +Z.
export function createLocalTrain(root, halo) {
  const train = group(root, 4.12, -0.86, 0)
  const ivory = matte(0xb8b8a9, 0.4, 0.38),
    maroon = matte(0x832542, 0.4, 0.46)
  const frame = matte(0x23303b, 0.38, 0.7),
    seal = matte(0x090f13)
  const chrome = matte(0x7c9098, 0.35, 0.8),
    saffron = matte(0xe6a72e, 0.38, 0.45)
  const glass = matte(0x0a1920, 0.17, 0.4),
    cool = lit(0x59788a),
    warm = lit(0xeab478)
  const white = emitter(0xffecc1, 4),
    red = emitter(0xff3311, 2)

  const board = new T.MeshBasicMaterial({
    map: texture(1024, 172, (c, w, h) => {
      c.fillStyle = '#100d07'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#ffab36'
      c.shadowBlur = 16
      c.shadowColor = '#fb671d'
      c.font = 'bold 105px sans-serif'
      c.textAlign = 'center'
      c.fillText('दादर   DADAR   09', w / 2, 121)
      c.fillStyle = '#05040088'
      for (let i = 0; i < h; i += 6) c.fillRect(0, i, w, 1)
      for (let i = 0; i < w; i += 6) c.fillRect(i, 0, 1, h)
    }),
  })
  const coach = group(train)
  rounded(coach, ivory, 0, -0.69, -7.72, 3.22, 3.36, 15.4, 0.2)
  rounded(coach, chrome, 0, 1.0, -7.72, 3.23, 0.41, 15.34, 0.19)
  part(coach, maroon, 0, -1.54, -7.72, 3.241, 0.69, 15.28)
  part(coach, frame, 0, -2.35, -7.72, 3.13, 0.42, 15.24)
  for (let k = 0; k < 3; k++) {
    const z = -2.3 - k * 5.1
    rounded(coach, frame, 0, 1.32, z, 1.45, 0.32, 2.44, 0.09)
    for (let j = 0; j < 14; j++)
      part(coach, chrome, 0, 1.5, z + 0.98 - 0.15 * j, 1.32, 0.032, 0.048)
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j < 12; j++) {
      const z = -1.03 - j * 1.21
      const door = j === 2 || j === 9
      if (door) {
        part(coach, seal, side * 1.63, -0.86, z, 0.04, 2.57, 1.24)
        for (let i of [-1, 1])
          part(
            coach,
            chrome,
            side * 1.66,
            -0.87,
            z + i * 0.3,
            0.04,
            2.52,
            0.564,
          )
      }
      part(coach, seal, side * 1.685, -0.25, z, 0.032, 1.12, 1.032)
      part(
        coach,
        j % 5 === 0 ? warm : j % 4 === 0 ? glass : cool,
        side * 1.706,
        -0.25,
        z,
        0.022,
        0.98,
        0.914,
      )
      for (let k = 0; k < 5; k++)
        part(
          coach,
          frame,
          side * 1.732,
          -0.68 + k * 0.147,
          z,
          0.018,
          0.028,
          0.98,
        )
      part(coach, chrome, side * 1.73, -0.25, z, 0.028, 1.1, 0.034)
    }
    for (let z of [-1.7, -3, -12.4, -13.7])
      rod(coach, seal, [side * 0.84, -2.73, z], [side * 1.37, -2.73, z], 0.95)
  }
  const flank = group(root)
  const sleepers = group(root)
  const ballast = matte(0x141921, 0.93, 0.12)
  const windowGlass = matte(0x162531, 0.21, 0.49)
  const panel = matte(0x545458, 0.46, 0.32)
  part(flank, ballast, 4.12, -4.44, -52, 4.43, 0.3, 123)
  for (const x of [-0.84, 0.84])
    part(flank, chrome, 4.12 + x, -4.07, -52, 0.15, 0.16, 123)
  for (let j = 0; j < 95; j++)
    part(sleepers, frame, 4.12, -4.2, 9 - j * 0.93, 2.82, 0.15, 0.26)
  batch(sleepers)
  // Continuation of the player coach below the rain deck.
  part(flank, panel, 0, -1.75, -26, 3.76, 3.19, 71)
  part(flank, maroon, 0, -2.38, -26, 3.8, 0.64, 71)
  for (let z = -30; z < 9; z += 1.52) {
    part(flank, frame, 1.89, -1.12, z, 0.06, 1.2, 1.27)
    const i = Math.round((z + 30) / 1.52)
    part(
      flank,
      i % 7 === 0 ? warm : i % 4 === 0 ? cool : windowGlass,
      1.925,
      -1.12,
      z,
      0.03,
      1.05,
      1.14,
    )
    for (let j = 0; j < 5; j++)
      part(flank, frame, 1.95, -1.5 + 0.16 * j, z, 0.027, 0.023, 1.15)
    part(flank, chrome, 1.949, -1.12, z, 0.029, 1.11, 0.038)
    if (i % 5 === 2) {
      part(flank, seal, 1.913, -1.78, z, 0.055, 2.96, 1.45)
      for (const offset of [-0.37, 0.37])
        part(flank, panel, 1.958, -1.79, z + offset, 0.035, 2.88, 0.686)
      for (const offset of [-0.37, 0.37])
        part(flank, windowGlass, 1.99, -1.38, z + offset, 0.036, 1.15, 0.53)
    }
    part(flank, frame, 1.89, -3.24, z, 0.12, 0.2, 1.52)
    for (let j = 0; j < 3; j++)
      part(flank, chrome, 1.902, -2.92 + 0.086 * j, z, 0.024, 0.019, 1.516)
    if (i % 3 === 0) part(flank, red, 1.918, -0.43, z, 0.04, 0.049, 0.12)
  }

  batch(flank)
  batch(coach)
  repeatAlongTrack(coach, 4, 15.69)
  const cab = group(train)
  rounded(cab, saffron, 0, -0.64, 0.04, 3.22, 3.4, 0.34, 0.16)
  rounded(cab, seal, 0, 0.12, 0.206, 3.03, 1.72, 0.11, 0.052)
  part(cab, board, 0, 0.69, 0.282, 2.48, 0.41, 0.03)
  part(cab, maroon, 0, -1.79, 0.227, 3.1, 0.42, 0.065)
  for (let i = -7; i <= 7; i++)
    part(cab, frame, i * 0.154, -2.323, 0.29, 0.076, 0.69, 0.12)
  const glow = new T.SpriteMaterial({
    map: halo,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    color: 0xffc070,
  })
  for (const side of [-1, 1]) {
    const x = side * 0.734
    rounded(cab, glass, x, -0.115, 0.274, 1.366, 1.096, 0.076, 0.036)
    rod(cab, chrome, [x - 0.38, -0.6, 0.331], [x + 0.16, 0.225, 0.331], 0.022)
    rod(cab, seal, [x - 0.15, -0.31, 0.34], [x + 0.42, 0.33, 0.34], 0.04)
    for (let i = 0; i < 5; i++)
      part(cab, frame, x, -0.52 + i * 0.18, 0.346, 1.36, 0.015, 0.024)
    const lx = side * 1.117
    rounded(cab, seal, lx, -1.29, 0.257, 0.704, 0.423, 0.17, 0.06)
    for (let j = 0; j < 2; j++) {
      part(
        cab,
        chrome,
        lx + side * (j - 0.5) * 0.304,
        -1.29,
        0.343,
        0.298,
        0.298,
        0.13,
        ball,
      )
      part(
        cab,
        j ? red : white,
        lx + side * (j - 0.5) * 0.304,
        -1.29,
        0.39,
        0.222,
        0.222,
        0.084,
        ball,
      )
    }
    const flare = new T.Sprite(glow)
    flare.position.set(lx - side * 0.152, -1.29, 0.5)
    flare.scale.setScalar(3.3)
    train.add(flare)
    rod(cab, frame, [0.54 * side, 1.2, -5], [0.54 * side, 1.83, -4], 0.055)
    rod(cab, frame, [0.54 * side, 1.83, -4], [0.54 * side, 2.46, -5.24], 0.055)
  }
  part(cab, chrome, 0, 2.46, -5.24, 2.14, 0.077, 0.13)
  part(cab, seal, 0, -2, 0.4, 0.54, 0.54, 0.74)
  for (let i = 0; i < 6; i++)
    part(cab, frame, 0, -0.97 - i * 0.09, 0.234, 1.12, 0.051, 0.073)
  batch(cab)
  const arm = group(root)
  for (let i = 0; i < 10; i++)
    part(
      arm,
      i % 2 ? seal : saffron,
      -1.51 + i * 0.34,
      1.29,
      0,
      0.35,
      2.6,
      0.31,
    )
  for (let i = 0; i < 5; i++)
    part(arm, red, -1.46 + i * 0.72, 1.32, 0.18, 0.2, 0.2, 0.1, ball)
  batch(arm)
  let previous
  return function update(s, t, motion) {
    if (s.profile?.station && previous !== s.profile.station) {
      previous = s.profile.station
      const c = board.map.image.getContext('2d')
      c.fillStyle = '#100d07'
      c.fillRect(0, 0, 1024, 172)
      c.fillStyle = '#ffab36'
      c.fillText(
        (previous === 'Dadar' ? 'दादर   ' : '') +
          previous.toUpperCase() +
          '   09',
        512,
        121,
        992,
      )
      board.map.needsUpdate = true
    }
    const intro = s.introTime
    sleepers.position.z = (t * 16) % 0.93
    flank.visible = sleepers.visible = intro != null && intro < 5.8
    train.position.z =
      intro != null && intro < 5.8
        ? -27 + intro * 4.45
        : s.preview
          ? -12 + Math.sin(t * 0.39) * 2
          : s.passing > 0
            ? (3.7 - s.passing) * 44 - 54
            : -210
    if (s.run) train.position.z += s.player.z
    train.position.y = s.roof ? -0.86 : 2.35
    train.position.x = 3.88
    train.visible = (!!motion && s.passing > 0) || !!s.preview || intro != null
    arm.visible = s.arm > 0
    if (arm.visible)
      arm.position.set(-s.safeLane * 1.42, 0, s.player.z - s.arm * 12)
  }
}
