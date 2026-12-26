// Run from the project root after npm ci --prefix tools/arsenal.
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, KHRTextureBasisu } from '@gltf-transform/extensions'
import { draco, dedup, weld } from '@gltf-transform/functions'
import draco3d from 'draco3dgltf'
import { encodeToKTX2 } from 'ktx2-encoder'
import sharp from 'sharp'
import { pathToFileURL } from 'node:url'
const root = pathToFileURL(process.cwd() + '/').href
const { buildRig } = await import(root + 'src/graphics/weaponFallback.js')
const T = await import(root + 'node_modules/three/build/three.module.js')
const { GLTFExporter } = await import(
  root + 'node_modules/three/examples/jsm/exporters/GLTFExporter.js'
)
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend()
  }
}
const model = new T.Scene()
buildRig(model, true)
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    'draco3d.encoder': await draco3d.createEncoderModule({}),
  })
const raw = await new GLTFExporter().parseAsync(model, {
  binary: true,
  trs: true,
})
const doc = await io.readBinary(new Uint8Array(raw))
doc.createExtension(KHRTextureBasisu).setRequired(true)
const imageDecoder = async (buffer) => {
  const { data, info } = await sharp(buffer)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  return { data: new Uint8Array(data), width: info.width, height: info.height }
}
async function map(src, name, isNormalMap = false) {
  const png = await sharp(src).resize(512, 512).png().toBuffer()
  const bytes = await encodeToKTX2(new Uint8Array(png), {
    imageDecoder,
    isUASTC: true,
    isNormalMap,
    isSetKTX2SRGBTransferFunc: false,
    isInputSRGB: false,
    enableDebug: false,
    generateMipmap: true,
  })
  return doc.createTexture(name).setMimeType('image/ktx2').setImage(bytes)
}
const normal = await map(
  'tools/arsenal/metal_plate_nor_gl_1k.jpg',
  'Steel surface',
  true,
)
const arm = await map(
  'tools/arsenal/plate-arm.jpg',
  'Steel occlusion roughness metal',
)
for (const m of doc.getRoot().listMaterials()) {
  if (['blued', 'edge', 'carbon'].includes(m.getName())) {
    m.setNormalTexture(normal)
      .setNormalScale(0.23)
      .setMetallicRoughnessTexture(arm)
      .setOcclusionTexture(arm)
      .setOcclusionStrength(0.65)
    m.setRoughnessFactor(0.79).setMetallicFactor(
      m.getName() === 'carbon' ? 0.44 : 0.89,
    )
  }
}
await doc.transform(
  dedup(),
  weld(),
  draco({
    quantizePosition: 14,
    quantizeNormal: 10,
    encodeSpeed: 4,
    decodeSpeed: 5,
  }),
)
await io.write('public/models/arsenal.glb', doc)
console.log(
  doc.getRoot().listMeshes().length,
  'meshes',
  doc.getRoot().listTextures().length,
  'KTX2 maps',
)
