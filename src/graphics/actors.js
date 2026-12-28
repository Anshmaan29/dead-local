import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import {
  random,
  rod,
  ball,
  batch,
  box,
  clamp,
  group,
  matte,
  mix,
  part,
  sheet,
  smooth,
  texture,
} from './geometry.js'

const palettes = [
  [0x645044, 0x373332, 0x9c634a, 1.03, 1.0, 0.94],
  [0x415452, 0x302f32, 0x80513e, 0.93, 1.05, 1.08],
  [0x77736a, 0x424849, 0xad7755, 0.97, 0.98, 1.01],
  [0x53404a, 0x343538, 0x8e5840, 1.1, 0.96, 0.92],
  [0x5c6149, 0x3a3532, 0xa46a4a, 1.04, 1.06, 1.04],
  [0x485a66, 0x363a43, 0x895c47, 0.91, 0.99, 1.01],
  [0x69574a, 0x343132, 0xb67e5a, 1.07, 1.03, 1.07],
  [0x626866, 0x404047, 0x93634a, 0.99, 0.95, 0.99],
]
const legLength = [0.399, 0.386]
const tau = Math.PI * 2
const fade = (rate, dt) => 1 - Math.exp(-rate * dt)

function form(rings, count = 12) {
  const vertices = []
  const uv = []
  const indices = []
  for (const [ring, [x, y, z, width, depth, fold = 0]] of rings.entries()) {
    for (let i = 0; i < count; i++) {
      const a = (i * tau) / count
      const edge = 1 + fold * Math.sin(a * 5 + ring * 2.7)
      vertices.push(
        x + Math.cos(a) * width * edge,
        y,
        z + Math.sin(a) * depth * edge,
      )
      uv.push(i / count, y * 3)
      if (!ring) continue
      const lower = (ring - 1) * count + i
      const next = (ring - 1) * count + ((i + 1) % count)
      indices.push(
        lower,
        lower + count,
        next,
        next,
        lower + count,
        next + count,
      )
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

export function createActors(rear, scene, contact) {
  const clothMap = texture(256, 256, (c, w, h) => {
    const bits = c.createImageData(w, h)
    for (let i = 0; i < w * h; i++) {
      const y = Math.floor(i / w)
      const shade = 236 + (i % 3) * 4 + (y % 3) * 3 - ((i * 109 + y * 37) % 17)
      bits.data.set([shade, shade, shade, 255], i * 4)
    }
    c.putImageData(bits, 0, 0)
    const rng = random(294)
    for (let i = 0; i < 570; i++) {
      const x = rng() * w,
        y = rng() * h
      const r = rng() ** 5 * 21 + 0.7
      const gradient = c.createRadialGradient(x, y, 0, x, y, r)
      gradient.addColorStop(0, i % 3 ? '#161119ba' : '#761e15d0')
      gradient.addColorStop(1, '#15121400')
      c.fillStyle = gradient
      c.fillRect(x - r, y - r, r * 2, r * 2)
      if (i % 5 === 0) {
        c.fillStyle = '#2a0c1180'
        c.fillRect(x, y - r * 2, r * 0.15, r * 2)
      }
    }
  })
  clothMap.wrapS = clothMap.wrapT = T.RepeatWrapping
  const fabric = new T.MeshStandardMaterial({
    vertexColors: true,
    map: clothMap,
    roughness: 0.61,
    bumpMap: clothMap,
    bumpScale: 0.006,
  })
  const painted = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.64,
  })
  const eye = matte(0xbca992, 0.49)
  const iris = matte(0x33221b, 0.41)
  const pupil = matte(0x171313, 0.39)
  const glint = matte(0xd8c5a7, 0.28)
  const hair = matte(0x241f1b, 0.87)
  const hairSheen = matte(0x40342a, 0.67)
  const lips = matte(0x6c4a3e, 0.84)

  function commuter(parent, id, friend) {
    const [shirt, trousers, baseSkin, width, height, faceLength] = friend
      ? [0x8b7d68, 0x373b3d, 0xa36b50, 1.04, 1.02, 1.0]
      : palettes[id]
    const complexion = friend
      ? baseSkin
      : [0x716957, 0x635852, 0x756052, 0x514947][id % 4]
    const shape = group(parent)
    const body = group(shape)
    shape.userData = friend ? { kind: 'friend' } : { kind: 'enemy', id }
    shape.scale.set(width, height, mix(0.94, 1.06, (id % 3) / 2))
    const contactPatch = part(shape, contact, 0, 0.005, 0, 0.72, 0.63, 1, sheet)
    contactPatch.rotation.x = -Math.PI / 2
    contactPatch.raycast = () => {}
    const bones = []
    const pieces = []
    const tmp = new T.Matrix4()
    const tone = new T.Color()
    function bone(parentBone, x, y, z = 0) {
      const joint = new T.Bone()
      joint.position.set(x, y, z)
      parentBone.add(joint)
      joint.userData.index = bones.push(joint) - 1
      return joint
    }
    function add(geo, color, primary, adjust, secondary) {
      const pos = geo.attributes.position
      const weights = []
      const indices = []
      const colors = []
      tone.setHex(color)
      for (let i = 0; i < pos.count; i++) {
        const blend = adjust?.(pos.getY(i)) ?? 0
        const shade =
          0.93 +
          0.06 *
            Math.sin(pos.getY(i) * 29 + pos.getX(i) * 91) *
            Math.cos(pos.getZ(i) * 36)
        indices.push(
          primary.userData.index,
          secondary?.userData.index ?? 0,
          0,
          0,
        )
        weights.push(1 - blend, blend, 0, 0)
        colors.push(tone.r * shade, tone.g * shade, tone.b * shade)
      }
      if (!geo.index)
        geo.setIndex(Array.from({ length: pos.count }, (_, index) => index))
      geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(indices, 4))
      geo.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4))
      geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
      pieces.push(geo)
    }
    function patch(color, joint, x, y, z, w, h, d, shape = box, angle = 0) {
      tmp.makeRotationZ(angle)
      tmp.scale(new T.Vector3(w, h, d)).setPosition(x, y, z)
      add(shape.clone().applyMatrix4(tmp), color, joint)
    }
    const hips = bone(body, 0, 0.88)
    const spine = bone(hips, 0, 0.16, 0.018)
    const head = bone(spine, 0, 0.535, 0.018)
    add(
      form([
        [0, 0.735, 0.002, 0.109, 0.071],
        [0, 0.807, -0.005, 0.161, 0.11, 0.032],
        [0, 0.89, -0.015, 0.169, 0.114, 0.023],
        [0, 0.986, -0.013, 0.148, 0.105],
        [0, 1.035, -0.009, 0.132, 0.095],
        [0, 1.039, -0.009, 0.002, 0.002],
      ]),
      trousers,
      hips,
    )
    add(
      form(
        [
          [0, 0.916, 0, 0.147, 0.107, 0.041],
          [0, 0.972, 0, 0.16, 0.118, 0.035],
          [0, 1.071, 0.001, 0.155, 0.123, 0.045],
          [0, 1.199, 0.001, 0.172, 0.112, 0.034],
          [0, 1.334, 0.006, 0.196, 0.113, 0.032],
          [0, 1.401, 0.008, 0.205, 0.102, 0.037],
          [0, 1.448, 0.012, 0.133, 0.08],
          [0, 1.466, 0.015, 0.07, 0.063],
          [0, 1.484, 0.016, 0.003, 0.003],
        ],
        16,
      ),
      shirt,
      spine,
      (y) => 1 - smooth(0.977, 1.09, y),
      hips,
    )
    patch(complexion, head, 0, 1.465, 0.043, 0.139, 0.204, 0.134, ball)
    patch(
      friend ? 0x51493f : 0x383632,
      spine,
      0,
      1.179,
      0.119,
      0.015,
      0.463,
      0.009,
    )
    for (let i = 0; i < 6; i++)
      patch(0x9b8b76, spine, 0, 0.99 + i * 0.074, 0.128, 0.009, 0.012, 0.006)
    if (friend) {
      const vest = 0xd0b52f
      const stripe = 0xded7b9
      for (const side of [-1, 1]) {
        patch(
          vest,
          spine,
          side * 0.102,
          1.205,
          0.091,
          0.127,
          0.456,
          0.068,
          box,
          side * -0.08,
        )
        patch(
          vest,
          spine,
          side * 0.09,
          1.217,
          -0.082,
          0.16,
          0.49,
          0.05,
          box,
          side * -0.08,
        )
        for (const z of [-0.115, 0.129])
          patch(
            stripe,
            spine,
            side * 0.108,
            1.262,
            z,
            0.033,
            0.343,
            0.012,
            box,
            side * -0.095,
          )
        patch(stripe, spine, side * 0.098, 1.059, 0.125, 0.133, 0.034, 0.012)
      }
      patch(0x4e4a35, spine, 0.113, 1.208, 0.139, 0.05, 0.067, 0.007, box, 0.14)
      patch(0xd0cdb1, spine, 0.113, 1.209, 0.144, 0.039, 0.05, 0.004, box, 0.14)
    } else {
      const darkShirt = new T.Color(shirt).multiplyScalar(0.71).getHex()
      patch(
        darkShirt,
        spine,
        id % 2 ? -0.095 : 0.094,
        1.255,
        0.108,
        0.095,
        0.105,
        0.018,
        box,
        0.064,
      )
      for (const side of [-1, 1])
        patch(
          darkShirt,
          spine,
          side * 0.057,
          1.426,
          0.082,
          0.069,
          0.092,
          0.046,
          box,
          side * -0.52,
        )
    }
    const limbs = [-1, 1].map((side) => {
      const x = side * 0.098
      const z = 0.004
      const thigh = bone(hips, x, 0.004, z)
      const knee = bone(thigh, 0, -legLength[0])
      const ankle = bone(knee, 0, -legLength[1])
      add(
        form([
          [x, 0.116, z, 0.043, 0.049],
          [x, 0.164, z, 0.058, 0.056, 0.057],
          [x, 0.235, -0.004, 0.057, 0.061, 0.071],
          [x, 0.35, -0.013, 0.065, 0.068, 0.056],
          [x, 0.451, -0.004, 0.062, 0.067, 0.043],
          [x, 0.482, 0.007, 0.069, 0.071, 0.037],
          [x, 0.515, 0.005, 0.071, 0.075, 0.02],
          [x, 0.578, 0.005, 0.075, 0.077, 0.049],
          [x, 0.692, -0.007, 0.083, 0.09, 0.035],
          [x, 0.82, -0.003, 0.089, 0.102, 0.035],
          [x, 0.872, -0.009, 0.065, 0.075],
          [x, 0.888, 0, 0.002, 0.002],
        ]),
        trousers,
        thigh,
        (y) => 1 - smooth(0.415, 0.555, y),
        knee,
      )
      const footwear = id % 3 === 2 ? 0x514a3d : 0x2c2929
      add(
        form([
          [x, 0.007, 0.047, 0.052, 0.119],
          [x, 0.031, 0.047, 0.059, 0.125],
          [x, 0.058, 0.046, 0.059, 0.116],
          [x, 0.084, 0.005, 0.052, 0.08],
          [x, 0.127, -0.004, 0.052, 0.062],
          [x, 0.136, -0.005, 0.037, 0.042],
        ]),
        footwear,
        ankle,
      )
      patch(0x514a42, ankle, x, 0.02, 0.055, 0.112, 0.024, 0.232, ball)
      for (let i = 0; i < 3; i++)
        patch(
          0x797064,
          ankle,
          x,
          0.063 + i * 0.01,
          0.113 - i * 0.019,
          0.052,
          0.006,
          0.007,
        )

      const armX = side * 0.204
      const arm = bone(spine, armX, 0.344, 0)
      const elbow = bone(arm, 0, -0.279, 0)
      const wrist = bone(elbow, 0, -0.245, 0)
      const longSleeve = !friend && id % 3 === 1
      const cuff = longSleeve ? 0.922 : 1.175 - (id % 3) * 0.024
      add(
        form([
          [armX, 0.837, 0.0, 0.031, 0.03],
          [armX, 0.924, 0, 0.038, 0.036],
          [armX, 0.982, 0.002, 0.045, 0.048],
          [armX, 1.025, 0.004, 0.049, 0.047],
          [armX, 1.107, 0.004, 0.048, 0.055],
          [armX, 1.184, 0.002, 0.052, 0.057],
          [armX, 1.247, 0.002, 0.049, 0.052],
          [armX, 1.27, 0.002, 0.006, 0.006],
        ]),
        complexion,
        arm,
        (y) => 1 - smooth(1.028, 1.184, y),
        elbow,
      )
      add(
        form(
          [
            [
              armX,
              cuff,
              0.002,
              longSleeve ? 0.042 : 0.059,
              longSleeve ? 0.043 : 0.063,
            ],
            [
              armX,
              cuff + 0.04,
              0.002,
              longSleeve ? 0.049 : 0.064,
              0.065,
              0.048,
            ],
            [armX, 1.16, 0.002, 0.061, 0.063, 0.042],
            [armX, 1.293, 0.003, 0.071, 0.07, 0.066],
            [armX, 1.371, 0.001, 0.079, 0.07, 0.048],
            [armX - side * 0.024, 1.423, 0.003, 0.058, 0.059],
            [armX - side * 0.038, 1.451, 0.018, 0.016, 0.019],
          ].sort((a, b) => a[1] - b[1]),
        ),
        shirt,
        arm,
        (y) => 1 - smooth(1.028, 1.184, y),
        elbow,
      )
      patch(complexion, wrist, armX, 0.827, 0.006, 0.074, 0.126, 0.057, ball)
      for (let i = 0; i < 4; i++)
        patch(
          complexion,
          wrist,
          armX + side * (i - 1.5) * 0.015,
          0.775 + Math.abs(i - 1) * 0.009,
          0.022,
          0.017,
          0.066,
          0.019,
          ball,
          side * -0.1,
        )
      patch(
        complexion,
        wrist,
        armX - side * 0.036,
        0.806,
        0.026,
        0.022,
        0.074,
        0.023,
        ball,
        side * -0.27,
      )
      return { side, thigh, knee, ankle, arm, elbow, wrist }
    })
    const skin = new T.SkinnedMesh(
      mergeGeometries(pieces),
      friend ? new T.MeshStandardMaterial({ vertexColors: true }) : fabric,
    )
    body.add(skin)
    body.updateWorldMatrix(true, true)
    skin.bind(new T.Skeleton(bones))
    skin.frustumCulled = false
    for (const piece of pieces) piece.dispose()

    // Refresh the exact deformed bounds only when the player actually shoots.
    const raycast = skin.raycast.bind(skin)
    skin.raycast = (ray, hits) => {
      if (!shape.visible || !shape.userData.targetable) return
      skin.computeBoundingSphere()
      raycast(ray, hits)
    }

    const face = group(head, 0, 0, 0)
    face.userData.head = true
    face.scale.set(1 - (id % 3) * 0.025, faceLength, 1 + (id % 4) * 0.022)
    const fallback = group(face)
    const skinTone = matte(complexion, 0.69)
    part(fallback, skinTone, 0, 0.031, 0.002, 0.189, 0.26, 0.2, ball)
    part(fallback, skinTone, 0, -0.033, 0.042, 0.123, 0.126, 0.131, ball)
    part(
      fallback,
      skinTone,
      0,
      0.003,
      0.093,
      0.041,
      0.054,
      0.06,
      ball,
    ).rotation.x = -0.25
    part(
      fallback,
      hair,
      0,
      0.091,
      -0.015,
      0.19,
      0.162,
      0.208,
      ball,
    ).rotation.x = 0.27
    part(fallback, lips, 0, -0.036, 0.105, 0.05, 0.008, 0.009, ball)
    for (const side of [-1, 1]) {
      part(
        fallback,
        skinTone,
        side * 0.096,
        0.031,
        0.003,
        0.025,
        0.052,
        0.031,
        ball,
      )
      part(
        fallback,
        hair,
        side * 0.042,
        0.054,
        0.089,
        0.043,
        0.008,
        0.014,
        ball,
      ).rotation.z = side * -0.13
    }
    batch(fallback, painted)
    const details = group(face)
    for (const side of [-1, 1]) {
      part(details, eye, side * 0.035, 0.038, 0.085, 0.025, 0.0105, 0.014, ball)
      part(details, iris, side * 0.035, 0.038, 0.092, 0.0105, 0.01, 0.004, ball)
      part(
        details,
        pupil,
        side * 0.035,
        0.038,
        0.0935,
        0.0047,
        0.005,
        0.002,
        ball,
      )
      part(
        details,
        glint,
        side * 0.035 - 0.002,
        0.04,
        0.094,
        0.0021,
        0.0021,
        0.001,
        ball,
      )
    }
    if (friend || id % 4 !== 1) {
      const hairHeight = friend ? 0.188 : id % 4 === 2 ? 0.181 : 0.175
      const fringe = form(
        [
          [0, 0.095, -0.018, 0.082, 0.098, 0.028],
          [0.002, 0.128, -0.015, 0.079, 0.094, 0.049],
          [
            id % 2 ? -0.005 : 0.006,
            hairHeight - 0.019,
            -0.014,
            0.057,
            0.074,
            0.057,
          ],
          [0.012, hairHeight, -0.022, 0.019, 0.033, 0.05],
          [0.011, hairHeight + 0.003, -0.023, 0.002, 0.002],
        ],
        18,
      )
      const scalp = fringe.attributes.position
      for (let i = 0; i < 18; i++) {
        const forward = smooth(-0.065, 0.075, scalp.getZ(i))
        scalp.setY(
          i,
          scalp.getY(i) + forward * (0.013 + Math.sin(i * 1.6) * 0.01),
        )
      }
      fringe.computeVertexNormals()
      part(details, hair, 0, 0, 0, 1, 1, 1, fringe)
      if (id === 2 || id === 6)
        part(details, hair, 0.001, 0.073, -0.108, 0.079, 0.068, 0.069, ball)
      if (friend)
        for (let i = 0; i < 5; i++) {
          const lock = part(
            details,
            i % 2 ? hair : hairSheen,
            -0.048 + i * 0.022,
            0.133 - Math.abs(i - 2) * 0.006,
            0.065 - Math.abs(i - 2) * 0.004,
            0.027,
            0.071,
            0.048,
            ball,
          )
          lock.rotation.set(-0.6, 0.12, -0.45)
        }
    }
    batch(details, painted)
    const headMat = new T.MeshStandardMaterial({
      vertexColors: true,
      color: new T.Color(complexion).lerp(new T.Color(0xffffff), 0.59),
      roughness: 0.68,
    })

    const throat = group(spine)
    const warning = new T.MeshBasicMaterial({ color: 0xff1203 })
    for (let j = 0; j < 6; j++)
      part(
        throat,
        warning,
        0,
        0.426 - j * 0.033,
        0.114,
        0.123 + j * 0.019,
        0.026,
        0.043,
        ball,
      )
    batch(throat)
    const armor = group(spine)
    const fungus = group(spine)
    const infectedEye = group(face)
    const obsidian = matte(0x25181a, 0.47, 0.13)
    const enamel = matte(0x776454, 0.44)
    const ember = new T.MeshBasicMaterial({ color: 0xff6414 })
    const sick = new T.MeshBasicMaterial({ color: 0xffe882 })
    if (!friend) {
      // Fungal plates break up the silhouette and show the wind-up from across the coach.
      for (let j = 0; j < 16; j++) {
        const side = j % 2 ? 1 : -1
        const thorn = part(
          fungus,
          j % 5 === 0 ? enamel : obsidian,
          side * (0.065 + 0.023 * (j % 6)),
          0.32 + Math.sin(j * 2) * 0.09,
          -0.105,
          0.11,
          0.22 + 0.12 * Math.sin(j * 5),
          0.11,
          new T.ConeGeometry(0.5, 1, 6),
        )
        thorn.rotation.set(
          -0.75 + (j % 3) * 0.27,
          0.1,
          side * (-0.54 - (j % 4) * 0.24),
        )
        part(
          fungus,
          j % 4 === 1 ? ember : obsidian,
          side * (0.04 + 0.033 * (j % 6)),
          0.24 + Math.sin(j * 8) * 0.149,
          0.101,
          0.046,
          0.087,
          0.037,
          ball,
        ).rotation.z = side * 0.55
      }
      for (const side of [-1, 1]) {
        part(
          infectedEye,
          obsidian,
          side * 0.037,
          0.035,
          0.085,
          0.057,
          0.037,
          0.024,
          ball,
        ).rotation.z = side * 0.31
        part(
          infectedEye,
          sick,
          side * 0.036,
          0.031,
          0.098,
          0.019,
          0.012,
          0.009,
          ball,
        ).rotation.z = side * 0.29
        part(
          infectedEye,
          obsidian,
          side * 0.055,
          -0.018,
          0.084,
          0.011,
          0.096,
          0.012,
          ball,
        ).rotation.z = -side * 0.29
        part(armor, obsidian, side * 0.235, 0.356, 0, 0.34, 0.34, 0.38, ball)
        for (let j = 0; j < 3; j++)
          part(
            armor,
            enamel,
            side * 0.245,
            0.31 + j * 0.051,
            0.01,
            0.36,
            0.05,
            0.4,
            ball,
          )
      }
      for (let j = 0; j < 4; j++)
        part(
          armor,
          obsidian,
          0,
          0.06 + j * 0.09,
          0.105,
          0.43 - j * 0.011,
          0.135,
          0.166,
          ball,
        )
      part(armor, ember, 0, 0.275, 0.186, 0.13, 0.13, 0.026, ball)
      const rng = random(729 + id)
      const crust = matte(0x51231c, 0.46)
      const side = id % 2 ? 1 : -1
      // Irregular growth spreads from one temple across the brow and collar.
      for (let j = 0; j < 48; j++) {
        const t = rng()
        const x = side * (0.015 + 0.069 * t)
        const y = 0.076 + 0.08 * rng() - 0.092 * t
        const z = 0.094 - 0.044 * t * t - 0.16 * Math.max(0, y - 0.09)
        const size = 0.002 + rng() ** 3 * 0.013
        const lump = part(
          infectedEye,
          j % 4 ? obsidian : crust,
          x,
          y,
          z,
          size,
          size * 1.4,
          size,
          ball,
        )
        lump.rotation.z = -side * (0.4 + rng())
        if (j % 3 === 0)
          rod(
            infectedEye,
            crust,
            [x, y, z],
            [x * 0.8, y - 0.03, z + 0.015],
            0.003,
          )
      }
      for (let j = 0; j < 14; j++) {
        const y = 0.12 + rng() * 0.28
        const x = side * (0.03 + rng() * 0.104)
        rod(
          fungus,
          j % 2 ? obsidian : crust,
          [x, y, 0.114],
          [x - 0.06 * side, y - 0.12, 0.12],
          0.005 + rng() * 0.014,
        )
      }
      part(infectedEye, obsidian, 0, -0.053, 0.097, 0.058, 0.039, 0.014, ball)
      for (let i = -2; i <= 2; i++)
        part(
          infectedEye,
          enamel,
          i * 0.011,
          -0.032 + rng() * 0.008,
          0.11,
          0.008,
          0.007 + rng() * 0.009,
          0.006,
        )
      batch(armor)
      batch(fungus)
      batch(infectedEye)
    }
    const shield = group(body, 0, 1.27, 0.32)
    const steel = matte(0x526371, 0.33, 0.78)
    const edge = matte(0x9aa7a9, 0.27, 0.74)
    const warningBand = matte(0xf1a322)
    part(shield, steel, 0, -0.1, 0, 0.63, 1.03, 0.058)
    for (const side of [-1, 1]) {
      part(shield, edge, side * 0.29, 0.02, 0.035, 0.048, 1.29, 0.039)
      part(shield, steel, side * 0.24, 0.49, 0, 0.13, 0.45, 0.065)
    }
    part(shield, edge, 0, 0.68, 0, 0.63, 0.085, 0.085)
    for (let i = -2; i <= 2; i++)
      part(
        shield,
        warningBand,
        i * 0.113,
        -0.48,
        0.035,
        0.054,
        0.14,
        0.02,
      ).rotation.z = -0.41
    for (const y of [-0.3, -0.21, -0.12, 0.24])
      part(shield, edge, 0, y, 0.04, 0.49, 0.021, 0.04)
    batch(
      shield,
      new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.43,
        metalness: 0.58,
      }),
    )
    let sculpt, actor, x, z, clock, gait, speed, heading, glance, lured
    return {
      shape,
      addHead(geo) {
        const mesh = friend ? geo : geo.clone()
        if (!friend) {
          const pos = mesh.attributes.position,
            col = mesh.attributes.color
          for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i),
              y = pos.getY(i),
              z = pos.getZ(i)
            const pocket = Math.exp(
              -(((Math.abs(x) - 0.035) ** 2 + (y - 0.035) ** 2) / 0.0006),
            )
            const scar = Math.pow(
              Math.max(0, Math.cos(x * 186 + Math.sin(y * 83 + id) * 2 + id)),
              12,
            )
            const grit =
              0.85 +
              0.15 * Math.sin(x * 517 + y * 482) * Math.sin(z * 328 - y * 387)
            const rot = grit * (1 - 0.68 * pocket) * (1 - 0.45 * scar)
            col.setXYZ(
              i,
              col.getX(i) * rot,
              col.getY(i) * rot * (1 - 0.36 * scar),
              col.getZ(i) * rot,
            )
            pos.setZ(i, z - 0.006 * pocket)
          }
          mesh.computeVertexNormals()
        }
        sculpt = new T.Mesh(mesh, headMat)
        sculpt.castShadow = true
        face.add(sculpt)
        fallback.visible = false
      },
      draw(e, s, dt, reset, motion) {
        shape.visible =
          !!e && e.fall !== 1 && !(e.delay > 0 && s.phase !== 'rescue')
        shape.userData.targetable = shape.visible && (friend || e.hp > 0)
        if (!shape.visible) {
          actor = null
          return
        }
        if (reset || (actor !== e && s.introTime == null) || !actor) {
          actor = e
          x = e.x
          z = e.z
          clock = id * 0.423
          gait = (id * 0.271) % 1
          speed = 0
          heading = 0
          glance = 0
          lured = false
        }
        const distant = s.player.z - e.z > (s.quality === 'low' ? 6.4 : 11.2)
        if (sculpt) {
          sculpt.visible = !distant
          fallback.visible = distant
        }
        details.visible = !distant
        throat.visible = !!e.cry
        if (e.cry)
          warning.color.setRGB(1.4 + Math.sin(clock * 12), 0.025, 0.009)
        const boss = e.kind === 'boss'
        const crawling = e.kind === 'crawler'
        const wraith = e.kind === 'runner'
        const bulk = boss ? 1.43 : e.kind === 'heavy' ? 1.27 : 1
        const scale = e.scale || 1
        shape.scale.set(width * scale * bulk, height * scale, scale * bulk)
        shield.visible = !!e.shield && !e.kneel && !!e.hp
        shield.rotation.z = Math.sin(clock * 3) * 0.05 + (e.flash > 0 ? 0.2 : 0)
        armor.visible = boss || !!e.shield
        fungus.visible = !friend && (boss || (!distant && (crawling || wraith)))
        fungus.scale.setScalar(boss ? 1.28 : wraith ? 1.06 : 0.76)
        infectedEye.visible = !friend && !distant
        if (!friend) {
          sick.color.setHex(wraith ? 0x8fffff : 0xffaf30)
          headMat.color.setHex(e.flash > 0 ? 0xff8f53 : 0x989d8d)
          ember.color.setHex(
            e.windup > 0 ? 0xffffab : wraith ? 0x4399a6 : 0xa53e1f,
          )
        }
        if (!e.frozen) clock += dt
        const dx = e.x - x
        const dz = e.z - z
        x = e.x
        z = e.z
        const retreat = !friend && s.lure > 0 && e.z < -5 && s.gate < 0.95
        if (retreat && !lured) glance = 0.31 + (id % 3) * 0.028
        lured = retreat
        glance = Math.max(0, glance - dt)
        const rate =
          dt > 0 && !(e.stagger > 0) && !e.fall
            ? Math.min(3.8, Math.hypot(dx, dz) / dt)
            : 0
        if (dt > 0) speed = mix(speed, rate, fade(rate > speed ? 14 : 21, dt))
        const run = smooth(1.27, 2.35, speed)
        const stride = mix(0.59, 1.17, run)
        const locomotion = smooth(0.07, 0.58, speed)
        if (dt > 0 && !e.fall) gait = (gait + (speed * dt) / stride) % 1
        const fixing = friend && s.chapter === 3
        let target = fixing ? -1.4 : 0
        if (rate > 0.17 && Math.abs(dz) > 0.002)
          target = Math.atan2(dx * 0.46, dz)
        else if (retreat) target = Math.PI
        else if (friend && s.safe)
          target = Math.atan2(
            s.player.x - e.x,
            Math.max(0.08, s.player.z - e.z),
          )
        const turn = Math.atan2(
          Math.sin(target - heading),
          Math.cos(target - heading),
        )
        heading += turn * fade(glance > 0.14 ? 2.5 : 10, dt)
        shape.position.set(
          e.x,
          (e.pose ? 0 : e.lift || 0) - (e.climb || 0) * 1.32,
          e.z,
        )
        shape.rotation.y = heading
        const falling = smooth(0, 1, e.fall ?? 0)
        const hit =
          e.stagger > 0
            ? smooth(0, 0.15, e.stagger) * smooth(0, 0.12, 0.62 - e.stagger)
            : 0
        const staggerLean = hit * (0.25 + motion * Math.sin(clock * 15) * 0.13)
        const breath = Math.sin(clock * 2.8) * 0.008 * motion
        const roll =
          Math.sin(tau * gait) * locomotion * (friend ? 0.033 : 0.073)
        contactPatch.visible = falling < 0.78
        const claw = Math.min(1, (e.swing || 0) * 2.2)
        const swipe = smooth(0.34, 0.91, claw) - Math.sin(claw * Math.PI) * 0.28
        const flinch = friend
          ? 0
          : Math.sin(clock * 18 + id) *
            Math.pow(Math.max(0, Math.sin(clock * 2.87 + id)), 8)
        const vault = Math.sin(Math.PI * (e.climb || 0))
        const pounce = wraith
          ? (1 - smooth(2.75, 3.3, s.player.z - e.z)) *
            Math.sin(Math.PI * clamp((s.player.z - e.z - 1.15) / 1.65, 0, 1))
          : 0
        const lurch = friend
          ? 0
          : 0.34 + 0.12 * Math.sin(5 * clock + id) + swipe * 0.32
        const hunched =
          fixing || !!e.windup || crawling || !!e.kneel || !!e.enter
        body.rotation.set(
          falling * -(1.12 + (id % 2) * 0.14),
          0,
          falling * (id % 2 ? 0.54 : -0.56),
        )
        body.position.set(
          falling * (id % 2 ? -0.11 : 0.11),
          falling * 0.26 + 0.19 * vault + 0.23 * pounce,
          -falling * 0.13,
        )
        if (e.pose) {
          // Rotate around the capsule centre, not the soles of the boots.
          shape.rotation.y = 0
          body.quaternion.copy(e.pose.q)
          const pivot = 0.66 + (e.height || 0)
          body.position.set(0, -pivot, 0).applyQuaternion(body.quaternion)
          body.position.y += e.pose.y
        }
        if (e.kneel && !e.pose) body.position.y -= 0.24
        if (e.frozen || e.voltage) headMat.color.setHex(0x80c9f5)
        if (e.enter > 0)
          body.rotation.z +=
            e.side * Math.sin((Math.PI * e.enter) / 0.86) * 0.53
        if (e.evade > 1.4) body.rotation.z -= 0.3 * e.dodge
        const lift =
          locomotion * (0.012 + 0.026 * run) * Math.abs(Math.sin(tau * gait))
        hips.position.y =
          0.869 +
          lift +
          breath -
          hit * 0.036 -
          (hunched ? 0.36 : friend ? 0 : 0.057)
        hips.rotation.set(0.04 * run, roll * 0.94, -roll * 0.57)
        spine.rotation.set(
          (friend ? 0.028 : 0.115 + (id % 3) * 0.032) +
            0.23 * run -
            staggerLean +
            lurch +
            (hunched ? 0.53 : 0),
          -roll * 1.72 +
            swipe * 0.43 * (id % 2 ? 1 : -1) +
            vault * (e.side || 0) * 0.4,
          roll +
            hit * (id % 2 ? 0.22 : -0.17) +
            (friend ? 0 : 0.16 * Math.sin(clock * 2.7 + id)),
        )
        head.rotation.set(
          -lurch -
            (hunched ? 0.43 : 0) -
            0.05 -
            run * 0.08 +
            hit * 0.29 +
            breath * 3.5,
          flinch * 0.34 + clamp(turn * (glance > 0 ? 0.33 : 0.13), -0.91, 0.91),
          (friend ? -0.025 : ((id % 3) - 1) * 0.22) + roll * 0.65,
        )
        for (const { side, thigh, knee, ankle, arm, elbow, wrist } of limbs) {
          const t = (gait + (side === 1 ? 0.5 : 0)) % 1
          const contact = mix(0.68, 0.57, run)
          const swing = Math.max(0, (t - contact) / (1 - contact))
          const footZ =
            (t < contact ? 0.5 - t / contact : smooth(0, 1, swing) - 0.5) *
            stride *
            contact *
            locomotion
          const footY =
            0.114 +
            Math.sin(Math.PI * swing) * locomotion * mix(0.12, 0.28, run)
          const down = hips.position.y + 0.004 - footY
          const distance = clamp(
            Math.hypot(footZ, down),
            0.12,
            legLength[0] + legLength[1] - 0.001,
          )
          const upper = Math.acos(
            clamp(
              (legLength[0] ** 2 + distance ** 2 - legLength[1] ** 2) /
                (2 * legLength[0] * distance),
              -1,
              1,
            ),
          )
          const lower =
            Math.PI -
            Math.acos(
              clamp(
                (legLength[0] ** 2 + legLength[1] ** 2 - distance ** 2) /
                  (2 * legLength[0] * legLength[1]),
                -1,
                1,
              ),
            )
          thigh.rotation.set(
            -Math.atan2(footZ, down) - upper - falling * 0.36,
            0,
            side * 0.032,
          )
          knee.rotation.x = lower + falling * 0.41
          ankle.rotation.x =
            -(thigh.rotation.x + knee.rotation.x) * 0.91 -
            Math.sin(Math.PI * swing) * 0.28
          const reach =
            !friend && !retreat && !crawling
              ? 0.55 * (1 - smooth(1.45, 2.8, s.player.z - e.z))
              : 0
          const leading =
            !friend && !retreat && side === (id % 2 ? -1 : 1) ? 0.31 : 0
          arm.rotation.set(
            (fixing
              ? -1.25 + 0.21 * Math.sin(clock * 8 + side)
              : friend
                ? 0
                : -0.38 - swipe * 0.52) +
              (crawling ? 0.77 : 0) -
              vault * 1.37 -
              pounce * 0.48 +
              flinch * 0.22 * side +
              footZ * (friend ? 2.25 : 1.65) -
              reach -
              leading +
              hit * 0.38 -
              falling * 0.34,
            0,
            side *
              (0.124 +
                Math.sin(claw * Math.PI) * 0.68 +
                hit * 0.34 +
                falling * 0.23),
          )
          elbow.rotation.x =
            -(friend ? 0.68 : 0.31) - run * 0.49 - reach * 0.47 + falling * 0.25
          wrist.rotation.x = (friend ? 0.08 : -0.11) + breath * 2
        }
      },
    }
  }

  const infected = palettes.map((_, id) => commuter(rear, id, false))
  const runner = commuter(scene, 0, true)
  const actors = [...infected, runner]
  // Characters are fully aimable while the shared head downloads or if loading fails.
  new GLTFLoader()
    .loadAsync(import.meta.env.BASE_URL + 'models/commuter-head.glb')
    .then((gltf) => {
      const mesh = gltf.scene.children.find((node) => node.isMesh)
      if (mesh) for (const actor of actors) actor.addHead(mesh.geometry)
    })
    .catch(() => {
      // The local head remains in use if the model or decoder cannot load.
    })
  return {
    runner: runner.shape,
    draw(s, dt, reset, motion) {
      infected.forEach((model, i) =>
        model.draw(s.enemies[i], s, dt, reset, motion),
      )
      runner.draw(s.runner, s, dt, reset, motion)
    },
  }
}
