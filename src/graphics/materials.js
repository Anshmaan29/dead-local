import * as T from 'three'
import { matte, random, texture } from './geometry.js'

export function coachMaterials() {
  const grain = texture(
    256,
    256,
    (c, w, h) => {
      const rng = random(298)
      const pixels = c.createImageData(w, h)
      for (let i = 0; i < pixels.data.length; i += 4) {
        const x = (i / 4) % w
        const y = Math.floor(i / 4 / w)
        const mottled =
          Math.sin(x * 0.12 + Math.cos(y * 0.1) * 2) * Math.sin(y * 0.08)
        const grit = 164 + mottled * 19 + rng() * 55
        const stud = (x % 24 < 3 && y % 24 < 13) || (y % 24 > 16 && x % 24 > 10)
        pixels.data.set(
          [grit, 130 + rng() * 110, stud ? 220 : 105 + rng() * 65, 255],
          i,
        )
      }
      c.putImageData(pixels, 0, 0)
      c.globalAlpha = 0.24
      for (let i = 0; i < 150; i++) {
        c.fillStyle = i % 2 ? '#8cc88c' : '#284c48'
        c.fillRect(rng() * w, rng() * h, 1 + rng() * 20, 0.5 + rng() * 1.2)
      }
    },
    T.NoColorSpace,
  )
  grain.wrapS = grain.wrapT = T.RepeatWrapping
  grain.anisotropy = 4

  function worn(color, roughness, metalness, type = 0) {
    const material =
      type === 2 || metalness > 0.54
        ? new T.MeshPhysicalMaterial({
            color,
            roughness,
            metalness,
            clearcoat: type === 2 ? 0.64 : 0.14,
            clearcoatRoughness: 0.24,
            anisotropy: metalness > 0.54 ? 0.43 : 0,
          })
        : matte(color, roughness, metalness)
    material.customProgramCacheKey = () => 'coach-surface-' + type
    material.onBeforeCompile = (shader) => {
      shader.uniforms.wearMap = { value: grain }
      shader.vertexShader =
        'varying vec3 coachPoint; varying vec3 coachNormal;\n' +
        shader.vertexShader.replace(
          '#include <worldpos_vertex>',
          `
          #include <worldpos_vertex>
          vec4 coachLocal = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            coachLocal = instanceMatrix * coachLocal;
          #endif
          coachPoint = (modelMatrix * coachLocal).xyz;
          coachNormal = inverseTransformDirection(transformedNormal, viewMatrix);
        `,
        )
      shader.fragmentShader =
        `varying vec3 coachPoint; varying vec3 coachNormal;
        uniform sampler2D wearMap;\n` +
        shader.fragmentShader
          .replace(
            '#include <color_fragment>',
            `
          #include <color_fragment>
          vec3 axis = abs(normalize(coachNormal));
          vec2 grainUV = axis.y > .6 ? coachPoint.xz :
            (axis.x > .6 ? coachPoint.zy : coachPoint.xy);
          vec3 finish = texture2D(wearMap, grainUV * ${type === 2 ? '1.75' : '1.05'}).rgb;
          float patches = texture2D(wearMap, grainUV * vec2(.29, .44) + vec2(.173, .378)).r;
          float grime = mix(.53, 1.16, finish.r) * mix(.72, 1.16, patches);
          ${type === 0 ? 'grime *= mix(.62, 1.01, smoothstep(.13, 1.07, coachPoint.y));' : ''}
          ${type === 2 ? 'grime *= mix(.77, 1.15, finish.b);' : ''}
          diffuseColor.rgb *= grime;
        `,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `
          #include <roughnessmap_fragment>
          roughnessFactor = clamp(roughnessFactor * mix(.73, 1.26, finish.g), .12, 1.);
        `,
          )
      if (type === 2)
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        // Approximate the view-dependent reflection of the overhead fittings on wet flooring.
        vec3 viewRay = normalize(coachPoint - cameraPosition);
        vec2 reflected = coachPoint.xz + viewRay.xz * (2.62 / max(.065, -viewRay.y));
        float along = abs(fract((reflected.y + 1.0) * .5) - .5);
        float width = abs(abs(reflected.x) - 1.07 + .14 * (patches - .7)) + .13 * (finish.r - .5);
        float strip = exp2(-width * 11.) * (1. - smoothstep(.30, .49, along));
        float window = exp2(-abs(abs(reflected.x) - 1.78) * 7.);
        float signal = exp2(-abs(reflected.x) * 7. - abs(reflected.y + 5.) * 2.8);
        float puddle = smoothstep(.34, .88, finish.g) * smoothstep(.38, .78, patches) * (.24 + .91 * finish.b);
        float edge = (1. - smoothstep(.88, 1.75, abs(coachPoint.x)));
        float falloff = 1. / (1. + length(reflected - coachPoint.xz) * .135);
        outgoingLight *= mix(.52, 1.0, edge);
        outgoingLight += (vec3(1.05, .53, .20) * strip + vec3(.13, .35, .63) * window
          + vec3(.9, .10, .03) * signal) * puddle * falloff * 1.23;
        #include <opaque_fragment>
      `,
        )
    }
    return material
  }
  return {
    enamel: worn(0x7b7567, 0.66, 0.18),
    cream: worn(0x938578, 0.7, 0.11),
    plum: worn(0x572638, 0.55, 0.2),
    roof: worn(0x565450, 0.69, 0.2, 1),
    floor: worn(0x424345, 0.46, 0.28, 2),
    steel: worn(0x92928a, 0.36, 0.56, 1),
    trim: worn(0x454f52, 0.48, 0.52, 1),
    blue: worn(0x264c65, 0.48, 0.08, 1),
    piping: worn(0x526f77, 0.58, 0.07, 1),
    rubber: worn(0x242526, 0.88, 0.02, 1),
    handle: worn(0x947557, 0.53, 0.22, 1),
    yellow: worn(0xe8a92e, 0.56, 0.16, 1),
  }
}

export function contactMaterial() {
  const map = texture(64, 64, (c) => {
    const fade = c.createRadialGradient(32, 32, 3, 32, 32, 31)
    fade.addColorStop(0, 'rgba(5, 6, 8, .85)')
    fade.addColorStop(0.45, 'rgba(6, 7, 9, .63)')
    fade.addColorStop(1, 'rgba(6, 7, 9, 0)')
    c.fillStyle = fade
    c.fillRect(0, 0, 64, 64)
  })
  return new T.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  })
}

export function coachEnvironment() {
  const images = Array.from(
    { length: 6 },
    (_, side) =>
      texture(64, 64, (c, w, h) => {
        const g = c.createLinearGradient(0, 0, 0, h)
        g.addColorStop(0, '#5a5249')
        g.addColorStop(0.58, '#262d32')
        g.addColorStop(1, '#10141b')
        c.fillStyle = g
        c.fillRect(0, 0, w, h)
        if (side === 2) {
          c.fillStyle = '#ffd093'
          c.fillRect(14, 0, 4, 64)
          c.fillRect(45, 0, 4, 64)
        } else if (side < 2) {
          c.fillStyle = '#5c8dae'
          c.fillRect(1, 24, 62, 15)
        }
      }).image,
  )
  const env = new T.CubeTexture(images)
  env.colorSpace = T.SRGBColorSpace
  env.needsUpdate = true
  return env
}
