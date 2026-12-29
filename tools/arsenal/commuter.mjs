// Build from the CC0 MakeHuman base OBJ, default skeleton and weights.
// node tools/arsenal/commuter.mjs base.obj default.mhskel default_weights.mhw
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { draco } from '@gltf-transform/functions'
import draco3d from 'draco3dgltf'

const read = (i) => readFileSync(process.argv[i], 'utf8')
const rig = JSON.parse(read(3)),
  weights = JSON.parse(read(4))
if (rig.license !== 'CC0' || weights.license !== 'CC0')
  throw Error('Unexpected rig')
const vertices = [],
  faces = []
let group
for (const line of read(2).split('\n')) {
  const [key, ...f] = line.trim().split(/\s+/)
  if (key === 'g') group = f[0]
  if (key === 'v') vertices.push(new T.Vector3(...f.map(Number)))
  if (
    key === 'f' &&
    [
      'body',
      'helper-tights',
      'helper-l-eye',
      'helper-r-eye',
      'helper-upper-teeth',
      'helper-lower-teeth',
    ].includes(group)
  ) {
    const ids = f.map((x) => parseInt(x) - 1)
    if (
      group === 'body' &&
      !ids.some((i) => vertices[i].y > 5.75 || Math.abs(vertices[i].x) > 4.05)
    )
      continue
    faces.push({ ids, group })
  }
}
const scene = new T.Scene()
const names = ['root', 'spine03', 'spine01', 'neck01', 'head', 'jaw']
for (const side of ['L', 'R'])
  for (const name of [
    'upperleg01',
    'lowerleg01',
    'foot',
    'upperarm01',
    'lowerarm01',
    'wrist',
  ])
    names.push(name + '.' + side)
const id = (name) => name.replace('.', '_')
function kept(n) {
  while (n && !names.includes(n)) n = rig.bones[n].parent
  return n
}
function metres(v) {
  return v
    .clone()
    .add(new T.Vector3(0, 8.22, 0))
    .multiplyScalar(0.106)
}
const pivots = names.map((n) => {
  const pts = rig.joints[rig.bones[n].head]
  return metres(
    pts
      .reduce((a, i) => a.add(vertices[i]), new T.Vector3())
      .divideScalar(pts.length),
  )
})
const bones = names.map((n) => {
  const b = new T.Bone()
  b.name = id(n)
  return b
})
names.forEach((n, i) => {
  const parent = names.indexOf(kept(rig.bones[n].parent))
  bones[i].position.copy(pivots[i])
  if (parent >= 0) {
    bones[i].position.sub(pivots[parent])
    bones[parent].add(bones[i])
  }
})
const skin = vertices.map(() => new Map())
for (const [name, rows] of Object.entries(weights.weights)) {
  const j = names.indexOf(kept(name))
  if (j < 0) continue
  for (const [i, v] of rows) skin[i].set(j, v + (skin[i].get(j) || 0))
}
const geo = new T.BufferGeometry()
const xyz = [],
  colors = [],
  uv = [],
  joints = [],
  influences = [],
  triangles = [],
  indices = new Map()
function point(i, part) {
  if (indices.has(i)) return indices.get(i)
  const index = xyz.length / 3
  indices.set(i, index)
  const v = vertices[i].clone(),
    { x, y, z } = v,
    a = Math.abs(x)
  const grain =
    0.75 +
    0.18 * Math.sin(x * 75 + z * 9) * Math.cos(y * 88) +
    0.09 * Math.sin(y * 21 + x)
  const eye = part.endsWith('-eye')
  let tone = 0x99694e,
    zone = 0
  if (part === 'helper-tights') {
    const coat = y > 1.04
    const boot = y < -6.5
    const sleeve = a > 1.72
    const cuff = sleeve && a > 3.91
    const belt = !sleeve && Math.abs(y - 1.04) < 0.17
    const tape =
      coat &&
      !sleeve &&
      (Math.abs(y - 2.25) < 0.19 || (Math.abs(a - 0.89) < 0.125 && y > 2.4))
    zone = tape ? 2 : coat && !cuff ? 1 : 3
    tone = tape
      ? 0xd8d6b8
      : cuff || belt
        ? 0x171c20
        : coat
          ? 0x978976
          : boot
            ? 0x191b1d
            : 0x3f4954
    // Give the uniform room around the body, cinch at cuffs and belt.
    const ease =
      (belt || cuff ? 0.025 : boot ? 0.105 : 0.17) +
      0.065 * Math.sin(14 * y + z * 3 + x * 5)
    const centre = coat
      ? sleeve
        ? 1.68 + (5.25 - y) * 0.86
        : 0
      : 1.19 - y * 0.14
    v.x += Math.sign(x) * (a - centre) * ease
    v.z += (z - (sleeve && coat ? Math.max(0, a - 3) * 1.22 : 0.07)) * ease
    if (coat && !sleeve && z > 0.35)
      v.z = Math.max(v.z, 0.87 - Math.abs(y - 3.8) * 0.058)
  } else if (eye) {
    zone = 4
    tone = 0xd9ccae
  } else if (part.includes('teeth')) tone = 0x928167
  else if (y > 5.75) {
    const hair =
      y > 7.69 + 0.22 * Math.sin(x * 3) ** 2 - 0.63 * (z < 0.48 ? 1 : 0)
    const sockets = z > 0.95 && Math.hypot((a - 0.32) * 0.78, y - 7.3) < 0.153
    const mouth = z > 1.29 && Math.abs(y - 6.74) < 0.078 && a < 0.31
    tone = hair ? 0x171416 : sockets ? 0x362628 : mouth ? 0x48282a : 0xa4785b
    if (hair) v.y += 0.056 + 0.036 * Math.sin(x * 39 + y * 11)
    if (!hair) zone = sockets ? 6 : mouth ? 7 : 5
  }
  const c = new T.Color(tone).multiplyScalar(grain)
  colors.push(c.r, c.g, c.b)
  uv.push(zone / 8, grain)
  xyz.push(...metres(v).toArray())
  const row = Array.from(skin[i])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
  if (!row.length) throw Error('Missing weights for ' + i)
  const total = row.reduce((a, b) => a + b[1], 0)
  for (let j = 0; j < 4; j++) {
    joints.push(row[j]?.[0] || 0)
    influences.push((row[j]?.[1] || 0) / total)
  }
  return index
}
for (const f of faces) {
  const ids = f.ids.map((i) => point(i, f.group))
  for (let j = 2; j < ids.length; j++)
    triangles.push(ids[0], ids[j - 1], ids[j])
}
geo.setIndex(triangles)
for (const [name, data, n] of [
  ['position', xyz, 3],
  ['color', colors, 3],
  ['uv', uv, 2],
  ['skinWeight', influences, 4],
])
  geo.setAttribute(name, new T.Float32BufferAttribute(data, n))
geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(joints, 4))
geo.computeVertexNormals()
const mesh = new T.SkinnedMesh(
  geo,
  new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.74 }),
)
mesh.name = 'Commuter'
scene.add(mesh)
mesh.add(bones[0])
mesh.updateMatrixWorld(true)
mesh.bind(new T.Skeleton(bones))
const clips = []
for (const [name, duration] of Object.entries({
  Idle: 2,
  Sprint: 0.62,
  Stagger: 0.43,
  Lunge: 0.57,
  Death: 0.88,
  Crawl: 0.87,
  Walk: 1.03,
  Kneel: 1,
})) {
  const tracks = [],
    times = [],
    positions = []
  const keys = bones.map(() => [])
  for (let k = 0; k <= 16; k++) {
    const t = k / 16,
      a = t * Math.PI * 2
    const run = name === 'Sprint',
      walk = name === 'Walk',
      crawl = name === 'Crawl',
      down = name === 'Kneel'
    const stride = run ? 1 : walk ? 0.54 : crawl ? 0.46 : 0
    const swing = Math.sin(a) * stride
    const hit = name === 'Stagger' ? Math.sin(Math.PI * t) * (1 - t) * 1.75 : 0
    const lunge = name === 'Lunge' ? Math.sin(Math.PI * t) ** 2 : 0
    const dead = name === 'Death' ? Math.min(1, t * 1.6) : 0
    const reach = run ? 0.67 : crawl ? 1.27 : walk ? 0.12 : 0.04
    const lean =
      (run ? 0.32 : walk ? 0.11 : crawl ? 1.01 : 0.035) +
      0.36 * lunge -
      0.58 * hit
    const rot = (n, x = 0, y = 0, z = 0) =>
      keys[names.indexOf(n)].push(
        ...new T.Quaternion()
          .setFromEuler(new T.Euler(x, y, z, 'ZXY'))
          .toArray(),
      )
    times.push(t * duration)
    const p = pivots[0].clone()
    p.y +=
      0.009 * Math.sin(a) +
      stride * (0.061 * Math.sin(a * 2 - 0.7) - 0.045) -
      0.14 * lunge -
      (crawl ? 0.49 : down ? 0.36 : 0)
    positions.push(...p.toArray())
    rot('root', 0.12 * lean, 0.12 * swing, 0.04 * swing)
    rot('spine03', lean * 0.61, -0.29 * swing, 0.2 * hit + 0.19 * dead)
    rot(
      'spine01',
      lean * 0.39 + 0.13 * dead,
      -0.2 * swing,
      0.08 * Math.sin(a) * stride,
    )
    rot('neck01', -0.47 * lean, 0.08 * Math.sin(a), -0.12 * hit)
    rot(
      'head',
      -0.42 * lean - 0.25 * hit + 0.19 * dead,
      0.09 * Math.sin(a),
      0.035 * Math.sin(2 * a),
    )
    rot('jaw', 0.08 + reach * 0.22 + lunge * 0.25)
    for (const sign of [1, -1]) {
      const suffix = sign === 1 ? '.L' : '.R'
      const phase = swing * sign,
        fold = Math.max(0, Math.cos(a) * sign) * stride
      rot(
        'upperleg01' + suffix,
        -0.83 * phase - 0.62 * fold - 0.37 * dead - (down || crawl ? 1.23 : 0),
        0,
        -sign * 0.104,
      )
      rot(
        'lowerleg01' + suffix,
        0.15 + 1.56 * fold + 0.27 * dead + (down || crawl ? 1.41 : 0),
        0,
        -sign * 0.032,
      )
      rot('foot' + suffix, 0.31 * phase - 0.51 * fold)
      rot(
        'upperarm01' + suffix,
        -reach + 0.66 * phase - 0.94 * lunge - 0.33 * dead,
        sign * 0.14,
        -sign * (0.58 - 0.24 * hit - 0.51 * dead),
      )
      rot(
        'lowerarm01' + suffix,
        0.31 - 0.53 * reach - 0.41 * fold - 0.16 * lunge + 0.3 * dead,
        sign * 0.31,
        -sign * 0.04,
      )
      rot('wrist' + suffix, 0.2 + 0.18 * phase, -sign * 0.11)
    }
  }
  keys.forEach((q, i) =>
    tracks.push(
      new T.QuaternionKeyframeTrack(bones[i].name + '.quaternion', times, q),
    ),
  )
  tracks.push(new T.VectorKeyframeTrack('root.position', times, positions))
  clips.push(new T.AnimationClip(name, duration, tracks))
}
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend()
  }
}
const raw = await new GLTFExporter().parseAsync(scene, {
  binary: true,
  trs: true,
  animations: clips,
})
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    'draco3d.encoder': await draco3d.createEncoderModule({}),
  })
const doc = await io.readBinary(new Uint8Array(raw))
await doc.transform(draco({ quantizePosition: 14, quantizeGeneric: 12 }))
await io.write('public/models/commuter.glb', doc)
console.log(
  xyz.length / 3,
  'vertices',
  triangles.length / 3,
  'triangles',
  names.length,
  'bones',
  clips.length,
  'clips',
)
