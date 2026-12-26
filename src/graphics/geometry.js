import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const box = new T.BoxGeometry()
export const ball = new T.SphereGeometry(0.5, 12, 9)
export const tube = new T.CylinderGeometry(0.5, 0.5, 1, 10)
export const sheet = new T.PlaneGeometry()
export const matte = (color, roughness = 0.78, metalness = 0) =>
  new T.MeshStandardMaterial({ color, roughness, metalness })
export const lit = (color) => new T.MeshBasicMaterial({ color })
// Mark only authored emitters in the offscreen alpha channel for the bloom pass.
export function emitter(color, power) {
  const mat = lit(color)
  mat.color.multiplyScalar(power)
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      '#include <opaque_fragment>\n gl_FragColor.a=.16;',
    )
  }
  return mat
}
export const clamp = T.MathUtils.clamp
export const mix = T.MathUtils.lerp
export const smooth = (min, max, value) =>
  T.MathUtils.smoothstep(value, min, max)

export function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export function group(parent, x = 0, y = 0, z = 0) {
  const node = new T.Group()
  node.position.set(x, y, z)
  parent?.add(node)
  return node
}

export function part(root, material, x, y, z, w, h, d, shape = box) {
  const mesh = new T.Mesh(shape, material)
  mesh.position.set(x, y, z)
  mesh.scale.set(w, h, d)
  root.add(mesh)
  return mesh
}

export function rounded(root, mat, x, y, z, w, h, d, radius = 0.025) {
  const shape = new RoundedBoxGeometry(w, h, d, 1, radius)
  return part(root, mat, x, y, z, 1, 1, 1, shape)
}

const up = new T.Vector3(0, 1, 0)
export function rod(root, mat, start, end, diameter, shape = tube) {
  const direction = new T.Vector3(...end).sub(new T.Vector3(...start))
  const centre = new T.Vector3(...start).addScaledVector(direction, 0.5)
  const mesh = part(
    root,
    mat,
    centre.x,
    centre.y,
    centre.z,
    diameter,
    direction.length(),
    diameter,
    shape,
  )
  mesh.quaternion.setFromUnitVectors(up, direction.normalize())
  return mesh
}

export function batch(root, vertexPaint = null) {
  const batches = new Map()
  for (const mesh of [...root.children]) {
    if (!mesh.isMesh) continue
    mesh.updateMatrix()
    const shape = mesh.geometry.clone().applyMatrix4(mesh.matrix)
    if (!shape.index) {
      shape.setIndex(
        Array.from({ length: shape.attributes.position.count }, (_, i) => i),
      )
    }
    if (vertexPaint) {
      const colors = new Float32Array(shape.attributes.position.count * 3)
      for (let i = 0; i < colors.length; i += 3)
        mesh.material.color.toArray(colors, i)
      shape.setAttribute('color', new T.BufferAttribute(colors, 3))
    }
    const material = vertexPaint ?? mesh.material
    const shapes = batches.get(material) ?? []
    shapes.push(shape)
    batches.set(material, shapes)
    root.remove(mesh)
  }
  for (const [material, shapes] of batches) {
    const geometry = mergeGeometries(shapes)
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
    root.add(new T.Mesh(geometry, material))
    for (const shape of shapes) shape.dispose()
  }
  return root
}

export function texture(w, h, paint, colorSpace = T.SRGBColorSpace) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  paint(canvas.getContext('2d'), w, h)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = colorSpace
  return map
}

// Repeat a batched set of static meshes along the track in one draw per material.
export function repeatAlongTrack(root, count, spacing) {
  const transform = new T.Matrix4()
  for (const mesh of [...root.children]) {
    const copies = new T.InstancedMesh(mesh.geometry, mesh.material, count)
    for (let i = 0; i < count; i++)
      copies.setMatrixAt(i, transform.makeTranslation(0, 0, -i * spacing))
    root.remove(mesh)
    root.add(copies)
  }
}
