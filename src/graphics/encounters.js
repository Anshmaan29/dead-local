import * as T from 'three'
import {
  group,
  part,
  batch,
  matte,
  lit,
  rod,
  tube,
  ball,
  rounded,
  texture,
  sheet,
  clamp,
} from './geometry.js'

export function createEncounters(scene, halo) {
  const red = matte(0xcf2616, 0.35, 0.32),
    cap = matte(0x13171d, 0.48, 0.7),
    band = lit(0xffac6e),
    steel = matte(0x627785, 0.37, 0.68)
  red.emissive.setHex(0x690a05)
  const live = lit(0x97edff)
  const root = group(scene)
  const targets = ['fuel', 'fuel', 'frost', 'arc'].map((type, i) => {
    const model = group(root)
    model.userData = { kind: 'trap', id: i % 2 }
    if (type === 'arc') {
      rounded(model, steel, 0, 0, 0, 0.43, 0.44, 0.16)
      part(model, cap, 0, 0, 0.091, 0.38, 0.39, 0.03)
      for (const sign of [-1, 1]) {
        rod(model, cap, [sign * 0.13, 0.15, 0], [sign * 0.23, 0.76, 0], 0.036)
        rod(model, live, [sign * 0.11, 0.13, 0.12], [0, 0, 0.12], 0.026)
        rod(model, live, [0, 0, 0.12], [sign * 0.06, -0.14, 0.12], 0.026)
      }
    } else {
      const wide = type === 'fuel'
      const d = wide ? 0.47 : 0.3
      part(model, red, 0, -0.05, 0, d, 0.65, d, tube)
      part(model, red, 0, 0.26, 0, d, 0.19, d, ball)
      part(model, cap, 0, 0.38, 0, 0.105, 0.14, 0.105, tube)
      part(model, cap, 0.04, 0.43, 0, 0.26, 0.04, 0.075)
      for (const y of [-0.32, 0.21])
        part(model, band, 0, y, 0, d + 0.012, 0.047, d + 0.012, tube)
      const mark = part(model, band, 0, 0, d / 2, 0.155, 0.155, 0.018)
      mark.rotation.z = 0.785
      part(model, cap, 0, 0.02, d / 2 + 0.014, 0.032, 0.09, 0.015)
      if (!wide) {
        rod(model, cap, [-0.08, 0.4, 0], [-0.23, 0.29, 0], 0.04)
        rod(model, cap, [-0.23, 0.29, 0], [-0.2, -0.23, 0], 0.04)
      }
    }
    return batch(model)
  })
  const drops = Array.from({ length: 8 }, () => {
    const node = group(scene)
    for (const x of [-0.054, 0.054]) {
      part(node, red, x, 0.108, 0, 0.085, 0.19, 0.085, tube)
      part(node, band, x, 0.215, 0, 0.09, 0.05, 0.09, tube)
    }
    batch(node)
    const glow = new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        color: 0xff9529,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    )
    glow.scale.setScalar(1.32)
    glow.position.y = 0.14
    node.add(glow)
    return node
  })
  const fracture = texture(256, 128, (c) => {
    c.strokeStyle = '#d1eeffba'
    c.fillStyle = '#040d19dd'
    c.beginPath()
    for (let n = 0; n < 19; n++) {
      const r = 26 + 13 * Math.sin(n * 17)
      c.lineTo(128 + Math.cos(n * 0.33) * r * 1.4, 64 + Math.sin(n * 0.33) * r)
    }
    c.closePath()
    c.fill()
    c.stroke()
    for (let n = 0; n < 21; n++) {
      c.beginPath()
      for (let i = 1; i <= 5; i++) {
        const angle = n * 0.3 + 0.051 * Math.sin(i * n)
        c.lineTo(
          128 + Math.cos(angle) * (21 + i * 15),
          64 + Math.sin(angle) * (17 + i * 8),
        )
      }
      c.stroke()
    }
  })
  const cracks = Array.from({ length: 6 }, () =>
    part(
      scene,
      new T.MeshBasicMaterial({
        map: fracture,
        transparent: true,
        side: T.DoubleSide,
        depthWrite: false,
      }),
      0,
      1.46,
      0,
      1.6,
      0.9,
      1,
      sheet,
    ),
  )
  let cracked = 0
  const marks = texture(128, 128, (c) => {
    c.fillStyle = '#fff'
    for (let n = 0; n < 160; n++) {
      const a = n * 2.4,
        r = Math.random() * 54
      c.beginPath()
      c.arc(
        64 + Math.cos(a) * r,
        64 + Math.sin(a) * r,
        (1 - r / 56) * Math.random() * 12,
        0,
        Math.PI * 2,
      )
      c.fill()
    }
  })
  const stains = Array.from({ length: 10 }, () => {
    const m = part(
      scene,
      new T.MeshBasicMaterial({
        color: 0x140e10,
        map: marks,
        transparent: true,
        depthWrite: false,
      }),
      0,
      0.015,
      0,
      1,
      1,
      1,
      sheet,
    )
    m.rotation.x = -Math.PI / 2
    return m
  })
  // Fixed-size pools keep a chain reaction from allocating new meshes.
  const motes = new T.InstancedMesh(
    new T.OctahedronGeometry(0.5),
    lit(0xffffff),
    192,
  )
  const move = new T.Object3D(),
    color = new T.Color()
  motes.frustumCulled = false
  scene.add(motes)
  const bursts = []
  const steam = Array.from({ length: 12 }, () => {
    const cloud = new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        transparent: true,
        depthWrite: false,
        color: 0xa6d6ff,
      }),
    )
    scene.add(cloud)
    return cloud
  })
  const puddle = part(
    scene,
    new T.MeshBasicMaterial({
      map: halo,
      transparent: true,
      color: 0x53caff,
      depthWrite: false,
    }),
    0,
    0.016,
    -9.2,
    3,
    10,
    1,
    sheet,
  )
  puddle.rotation.x = -Math.PI / 2
  const wire = new T.BufferGeometry()
  const points = new T.Float32BufferAttribute(new Float32Array(1024 * 3), 3)
  wire.setAttribute('position', points)
  const bolts = new T.LineSegments(
    wire,
    new T.LineBasicMaterial({ color: 0x92deff }),
  )
  bolts.frustumCulled = false
  scene.add(bolts)
  const pulse = new T.PointLight(0xff9428, 0, 8)
  scene.add(pulse)
  let lastShot,
    mark = 0
  const seen = new WeakSet()
  function burst(origin, kind, time) {
    bursts.push({ origin, kind, time })
    if (bursts.length > 7) bursts.shift()
    if (kind === 'spore' || kind === 'fuel' || kind === 'steel') {
      const m = stains[mark++ % stains.length]
      m.position.set(origin.x, 0.019, origin.z)
      m.scale.setScalar(kind === 'fuel' ? 2.8 : kind === 'steel' ? 0.38 : 1.07)
      m.rotation.z = mark * 1.8
      m.userData.time = time
    }
  }
  function draw(s, t, reset, motion) {
    if (reset) {
      bursts.length = cracked = 0
      for (const m of cracks) m.visible = false
      lastShot = s.fired
      for (const m of stains) m.userData.time = -20
    }
    if (lastShot !== s.fired && s.impact) burst(s.impact, s.surface, t)
    lastShot = s.fired
    for (const m of stains) {
      const age = t - m.userData.time
      m.visible = age < 7 && !s.separation
      if (m.visible) m.material.opacity = 0.72 * clamp(7 - age, 0, 1)
    }
    targets.forEach((m, i) => {
      const h = s.traps?.[i % 2]
      m.visible = !!h && !h.spent && s.roof === i < 2 && !s.preview
      if (m.visible) m.position.copy(h)
    })
    drops.forEach((m, i) => {
      const d = s.drops?.[i]
      m.visible = !!d
      if (d) m.position.set(d.x, 0.045 + 0.03 * motion * Math.sin(t * 5), d.z)
    })
    pulse.intensity = 0
    let index = 0
    function arc(x, y, z, a, b, c) {
      for (let i = 0; i < 9; i++) {
        const f = (i + 1) / 9,
          wobble = Math.sin((i * Math.PI) / 8) * 0.12
        const dx = x + (a - x) * f + wobble * Math.sin(i * 43 + t * 51)
        const dy = y + (b - y) * f + wobble * Math.cos(i * 17 + t * 64)
        const dz = z + (c - z) * f
        if (i) points.setXYZ(index++, dx, dy, dz)
        if (i < 8) points.setXYZ(index++, dx, dy, dz)
      }
    }
    const box = s.traps?.find((h) => h.type === 'arc')
    puddle.visible = !!box
    if (box) puddle.position.z = box.z
    puddle.material.opacity = box?.time > 0 ? 0.79 : 0.14
    if (box && (!box.spent || box.time)) {
      arc(
        box.x,
        box.y,
        box.z,
        box.x + 0.19,
        box.time ? 0.13 : 1.71,
        box.z + 0.1,
      )
      if (box.time) {
        pulse.position.set(0, 0.4, box.z)
        pulse.color.setHex(0x47aaff)
        pulse.intensity = 16 + motion * Math.sin(t * 36) * 5
        let prev = { x: 0, z: box.z }
        for (const e of s.enemies)
          if (e.voltage > 0) {
            arc(prev.x, 0.25, prev.z, e.x, 1, e.z)
            prev = e
          }
        for (let i = -3; i <= 3; i++)
          arc(0, 0.09, box.z, Math.sin(i + t), 0.1, box.z + i)
      }
    }
    if (s.boss?.rage && s.lightning > 0)
      arc(2, 9, s.boss.z - 1, s.boss.x, 2, s.boss.z)
    points.needsUpdate = index > 0
    wire.setDrawRange(0, index)
    bolts.visible = !!index
    for (const h of s.traps || [])
      if (h.spent && !seen.has(h)) {
        seen.add(h)
        burst(h, h.type, t)
      }
    for (const e of s.enemies) {
      if (e.entry === 'window' && !seen.has(e)) {
        seen.add(e)
        const pane = cracks[cracked++ % cracks.length]
        pane.position.set(1.77 * e.side, 1.46, e.z)
        pane.rotation.y = Math.PI * 0.5
        pane.visible = true
        burst({ x: e.x, y: 1.45, z: e.z }, 'glass', t)
      }
    }
    if (s.separation) for (const m of cracks) m.visible = false
    if (s.boss?.rage && !seen.has(s.boss)) {
      seen.add(s.boss)
      for (const x of [-1.6, 1.6]) burst({ x, y: 3.4, z: s.boss.z }, 'wire', t)
    }
    for (const cloud of steam) cloud.visible = false
    let n = 0
    for (const { origin: o, kind, time } of bursts) {
      const age = t - time,
        hot = kind === 'fuel',
        cold = kind === 'frost'
      if (cold && age < 3) {
        steam.forEach((cloud, i) => {
          cloud.visible = true
          cloud.position.set(
            o.x + 0.6 + Math.sin(i * 42) * age,
            0.8 + Math.sin(i) * 0.5,
            o.z + Math.cos(i * 43) * age * 1.55,
          )
          cloud.scale.setScalar(Math.min(5, 0.75 + age * 5))
          cloud.material.opacity = 0.5 * (1 - age / 3)
        })
      }
      if (age > (hot || kind === 'wire' ? 1 : 0.55)) continue
      if (hot) {
        pulse.position.copy(o)
        pulse.intensity = 86 * (1 - age) ** 3
        pulse.color.setHex(0xff6318)
      }
      const dust = kind === 'spore'
      for (let i = 0; i < (hot ? 64 : 18) && n < 192; i++) {
        const speed = hot ? 8 : dust ? 1.9 : kind === 'wire' ? 2.5 : 4.1
        const size = (dust ? 0.09 : 0.036) * (1 - age)
        move.position.set(
          o.x + age * Math.cos(41 * i) * speed,
          o.y + age * (speed * (0.35 + Math.sin(i)) - 7 * age),
          o.z + age * Math.sin(31 * i) * speed,
        )
        move.scale.set(size, size * (dust ? 1 : 3), size)
        move.rotation.z = age * 14 + i
        move.updateMatrix()
        motes.setMatrixAt(n, move.matrix)
        motes.setColorAt(
          n++,
          color.setHex(
            dust
              ? 0x23171a
              : cold || kind === 'glass' || kind === 'arc'
                ? 0x9cddfe
                : i % 2
                  ? 0xff7c12
                  : 0xffda82,
          ),
        )
      }
    }
    motes.count = n
    motes.visible = n > 0
    if (n) {
      motes.instanceMatrix.needsUpdate = motes.instanceColor.needsUpdate = true
    }
  }
  return { root, targets, draw }
}
