import * as T from 'three'
import {
  repeatAlongTrack,
  batch,
  group,
  lit,
  matte,
  part,
  random,
  rod,
  texture,
} from './geometry.js'

export function createExterior(scene) {
  const rng = random(190027)
  const skyPaint = texture(512, 128, (c, w, h) => {
    const px = c.createImageData(w, h)
    const waves = Array.from({ length: 18 }, () => [
      rng() * 7 + 1,
      rng() * 4 + 1,
      rng() * 6.28,
    ])
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const u = (Math.PI * 2 * x) / w
        const v = y / h
        let noise = 0
        for (const [f, g, a] of waves)
          noise += Math.sin(u * Math.round(f) + v * g * 12 + a) / (f * 7.5)
        const cloud = Math.max(0, noise + 0.16) * 51 * Math.sin(v * Math.PI)
        const horizon = 19 * Math.exp(-((v - 0.6) ** 2) * 32)
        const grain = rng() * 2.5
        px.data.set(
          [
            6 + cloud * 0.48 + horizon * 0.38 + grain,
            13 + cloud * 0.77 + horizon * 0.63 + grain,
            25 + cloud + horizon + grain,
            255,
          ],
          (y * w + x) * 4,
        )
      }
    c.putImageData(px, 0, 0)
  })
  const sky = part(
    scene,
    new T.MeshBasicMaterial({
      map: skyPaint,
      side: T.BackSide,
      fog: false,
      depthWrite: false,
    }),
    0,
    0,
    0,
    170,
    170,
    170,
    new T.SphereGeometry(1, 28, 16),
  )
  sky.renderOrder = -10
  const warm = [lit(0x988164), lit(0xbe8c57), lit(0x88909a), lit(0x647f9e)]
  const far = [lit(0x101e2e), lit(0x15243a), lit(0x1d2937), lit(0x1a3144)]
  const near = [lit(0x223244), lit(0x23364a), lit(0x2e3b42), lit(0x1b2b3a)]
  const dark = lit(0x1b2029)
  const metal = matte(0x5c6770, 0.54, 0.6)
  const lamps = lit(0xd3a875)
  const cloudRows = []
  const width = 56
  for (const layer of [0, 1]) {
    const tile = group(null)
    for (const side of [-1, 1])
      for (let z = 0; z < width; ) {
        const w = layer === 0 ? 1.9 + 2.8 * rng() : 3.5 + 4 * rng()
        const x = side * (layer === 0 ? 7.1 + 9.6 * rng() : 24 + 16 * rng())
        const base = layer === 0 ? -4.0 : -4.5
        const h = layer === 0 ? 1.8 + 7.8 * rng() : 8 + 15 * rng()
        const facade = (layer === 0 ? near : far)[Math.floor(rng() * 4)]
        const depth = 1.8 + rng() * 4
        part(tile, facade, x, base + h / 2, z + w / 2, depth, h, w)
        part(
          tile,
          facade,
          x,
          base + h + 0.15,
          z + w * 0.58,
          depth * 0.72,
          0.3,
          w * 0.55,
        )
        if (rng() < 0.55)
          part(tile, facade, x, base + h + 0.51, z + w * 0.68, 0.48, 0.52, 0.66)
        for (
          let floor = 0.83;
          floor < h - 0.31;
          floor += layer === 0 ? 0.89 : 1.22
        ) {
          if (layer === 0)
            part(
              tile,
              dark,
              x - side * (depth / 2 + 0.08),
              base + floor - 0.22,
              z + w / 2,
              0.18,
              0.07,
              w * 0.96,
            )
          for (let win = 0.35; win < w - 0.32; win += 0.53 + layer * 0.3) {
            if (rng() < 0.71) continue
            const y = base + floor
            const lamp = warm[Math.floor(rng() * warm.length)]
            part(
              tile,
              lamp,
              x - side * (depth / 2 + 0.02),
              y,
              z + win,
              0.024,
              0.21 + layer * 0.12,
              0.2 + layer * 0.12,
            )
            if (layer === 0 && rng() < 0.65)
              part(
                tile,
                dark,
                x - side * (depth / 2 + 0.04),
                y,
                z + win,
                0.026,
                0.25,
                0.021,
              )
          }
        }
        z += w + 0.15 + rng() * 0.91
      }
    batch(tile, new T.MeshBasicMaterial({ vertexColors: true }))
    repeatAlongTrack(tile, 4, width)
    tile.position.z = width
    const span = group(scene)
    span.add(tile)
    cloudRows.push(span)
  }

  const track = group(scene)
  const ties = group(track)
  const gravel = texture(128, 128, (c, w, h) => {
    c.fillStyle = '#474346'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 1200; i++) {
      c.fillStyle = ['#302d2d', '#696263', '#565053', '#3c3c44'][i % 4]
      const x = rng() * w
      const y = rng() * h
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + rng() * 4, y + 2)
      c.lineTo(x + 1, y + rng() * 4)
      c.fill()
    }
  })
  gravel.wrapS = gravel.wrapT = T.RepeatWrapping
  gravel.repeat.set(3, 70)
  const ballast = new T.MeshStandardMaterial({
    color: 0x7a7a83,
    roughness: 0.96,
    map: gravel,
  })
  part(track, ballast, 0.68, -1.4, -32, 9.8, 0.24, 122)
  part(track, dark, 0.68, -1.71, -32, 10.0, 0.43, 121.8)
  const infrastructure = group(track)
  const wood = matte(0x3b3738, 0.89)
  for (let i = -112; i < 21; i++) {
    const z = i * 0.64
    for (const x of [0, 3.5]) {
      part(ties, wood, x, -1.225, z, 2.44, 0.14, 0.229)
      for (const side of [-1, 1])
        part(ties, metal, x + side * 0.77, -1.144, z, 0.21, 0.043, 0.165)
    }
  }
  for (const x of [-0.765, 0.765, 2.735, 4.265]) {
    part(infrastructure, metal, x, -1.118, -29, 0.069, 0.134, 124)
    part(infrastructure, metal, x, -1.058, -29, 0.094, 0.039, 124)
  }
  for (const side of [-1, 1]) {
    const x = side * (side === 1 ? 5.35 : 3.35)
    for (let z = -82; z < 15; z += 8) {
      part(infrastructure, dark, x, -0.15, z, 0.116, 2.23, 0.105)
      part(infrastructure, metal, x, 0.72, z, 0.12, 0.064, 8)
      part(infrastructure, dark, x, 0.31, z, 0.078, 0.065, 8)
      if (side > 0) {
        part(infrastructure, dark, x + 0.44, 2.0, z, 0.16, 6.59, 0.13)
        rod(infrastructure, metal, [x + 0.43, 4.65, z], [0.02, 4.52, z], 0.045)
        rod(infrastructure, metal, [0.02, 4.52, z], [0.02, 4.52, z + 8], 0.022)
        part(infrastructure, lamps, x + 0.33, 3.39, z, 0.056, 0.06, 0.042)
      }
    }
  }
  batch(ties)
  batch(infrastructure)

  const count = 640
  const points = new Float32Array(count * 6)
  const tails = new Float32Array(count * 2)
  for (let i = 0; i < count; i++) {
    const sign = i % 2 ? -1 : 1
    const x = sign * (1.96 + rng() * 5.3)
    const y = rng() * 6
    const z = rng() * 36
    points.set([x, y, z, x, y, z], i * 6)
    tails[i * 2 + 1] = 0.15 + rng() * 0.19
  }
  const drops = new T.BufferGeometry()
  drops.setAttribute('position', new T.BufferAttribute(points, 3))
  drops.setAttribute('tail', new T.BufferAttribute(tails, 1))
  const tick = { value: 0 }
  const amount = { value: 0.25 }
  const rain = new T.LineSegments(
    drops,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { tick, amount },
      vertexShader: `
      uniform float tick;
      attribute float tail;
      varying float brightness;
      void main() {
        vec3 p = position;
        float height = mod(p.y - tick * 7., 6.);
        float distance = mod(p.z + tick * 11., 36.);
        p += vec3(tail * .11, height - 1.2 - tail - p.y, distance - 28. + tail * .62 - p.z);
        vec4 eye = modelViewMatrix * vec4(p,1.);
        brightness = smoothstep(0., .48, height) * (1. - smoothstep(5.5, 6., height))
          * smoothstep(0.2, 2.4, -eye.z) * (1. - smoothstep(5., 27., -eye.z));
        gl_Position = projectionMatrix * eye;
      }`,
      fragmentShader: `
      uniform float amount;
      varying float brightness;
      void main() { gl_FragColor = vec4(.59, .75, .95, amount * brightness); }`,
    }),
  )
  rain.frustumCulled = false
  scene.add(rain)
  return {
    draw(clock, separation, motion) {
      cloudRows[0].position.z = (clock * 10.4 * motion) % width
      cloudRows[1].position.z = (clock * 4.8 * motion) % width
      track.visible = separation > 0
      ties.position.z = (clock * 12 * motion) % 0.64
      tick.value = clock * motion
      amount.value = (motion ? 1 : 0.43) * (separation > 0 ? 0.46 : 0.31)
    },
  }
}
