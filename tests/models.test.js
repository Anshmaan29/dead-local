import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { openingFrame, length } from '../src/graphics/prologue.js'

test('Viewmodel ships compressed meshes, animated joints and embedded PBR textures', () => {
  const file = readFileSync(
    new URL('../public/models/arsenal.glb', import.meta.url),
  )
  assert.equal(file.toString('ascii', 0, 4), 'glTF')
  assert.equal(file.readUInt32LE(8), file.length)
  const model = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)))
  for (const mesh of model.meshes)
    for (const prim of mesh.primitives)
      assert.ok(prim.extensions.KHR_draco_mesh_compression)
  for (const name of [
    'pistol',
    'shotgun',
    'carbine',
    'pump',
    'slide',
    'magazine',
    'rifleMag',
    'support',
    'longSupport',
    'pistolSupport',
    'bolt',
  ])
    assert.ok(
      model.nodes.some((n) => n.name === name),
      name,
    )
  assert.ok(model.images.length >= 2)
  assert.ok(
    model.images.every(
      (i) => i.mimeType === 'image/ktx2' && i.bufferView != null,
    ),
  )
  for (const name of ['blued', 'edge', 'carbon']) {
    const m = model.materials.find((m) => m.name === name)
    assert.ok(
      m.normalTexture &&
        m.pbrMetallicRoughness.metallicRoughnessTexture &&
        m.occlusionTexture,
    )
  }
})

test('The opening camera sequence never advances the live round', () => {
  const s = { elapsed: 0, chapter: 0, roof: true, enemies: [{ x: 0, z: -7 }] }
  const before = structuredClone(s)
  for (let t = 0; t < length; t += 1 / 60) {
    const frame = openingFrame(s, t)
    assert.ok(frame.fade >= 0 && frame.fade <= 1)
    assert.equal(frame.roof, t < 5.8 || t >= 12.5)
  }
  assert.deepEqual(before, s)
})
