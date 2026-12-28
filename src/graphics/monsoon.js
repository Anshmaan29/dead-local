import { createLocalTrain } from './localTrain.js'
import * as T from 'three'
import {
  group,
  repeatAlongTrack,
  emitter,
  part,
  rod,
  rounded,
  batch,
  lit,
  matte,
  texture,
  random,
  box,
} from './geometry.js'

// A wet metallic deck with streaked reflections from the sky and emergency lights.
function deckSurface(sky) {
  return new T.ShaderMaterial({
    uniforms: { sky: { value: sky }, time: { value: 0 } },
    vertexShader: `
    varying vec3 pos;
    void main(){
      vec4 world=modelMatrix*vec4(position,1.);
      pos=world.xyz;
      gl_Position=projectionMatrix*viewMatrix*world;
    }`,
    fragmentShader: `
    varying vec3 pos;
    uniform sampler2D sky;
    uniform float time;
    float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    float n(vec2 p){
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    void main(){
      vec2 uv=pos.xz;
      vec3 ray=normalize(pos-cameraPosition);
      float wet=n(uv*vec2(2.,1.2))+.23*n(uv*23.);
      float grit=hash(floor(uv*620.));
      float ripples=n(uv*vec2(30.,104.)+time*1.6)-.5;
      vec3 r=reflect(ray,vec3(0.,1.,0.));
      vec3 env=texture2D(sky,clamp(vec2(.5+.38*r.x,.46+.46*r.y)+vec2(.06,.17)*ripples,.0,1.)).rgb;
      vec3 color=mix(vec3(.036,.053,.074),env*.73,(.16+smoothstep(.18,.8,wet)*.78)*(1.-abs(ray.y)*.8));
      float edge=abs(pos.x);
      color+=vec3(1.,.125,.024)*exp(-abs(edge-1.62+ripples*.3)*6.)*(.4+.42*sin(uv.y*1.57)+.18*ripples);
      if(abs(edge-1.27)<.043&&wet+grit*.23>.29)color=mix(color,vec3(.8,.38,.04),.64);
      if(abs(edge-1.15)<.008)color*=.3;
      color*=.75+.32*grit;
      color=mix(color,vec3(.14,.18,.23),smoothstep(9.,65.,-pos.z));
      gl_FragColor=vec4(color,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  })
}
export function haloMap() {
  return texture(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [r, a] of [
      [0, 1],
      [0.05, 0.84],
      [0.19, 0.32],
      [0.5, 0.09],
      [1, 0],
    ])
      g.addColorStop(r, 'rgba(255,255,255,' + a + ')')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
}
export function createMonsoon(scene) {
  const root = group(scene),
    deck = group(root),
    bridge = group(root)
  const rng = random(73)
  const sky = new T.TextureLoader().load(
    import.meta.env.BASE_URL + 'harbour.jpg',
  )
  sky.colorSpace = T.SRGBColorSpace
  const background = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: {
        sky: { value: sky },
        shift: { value: new T.Vector2() },
        ratio: { value: 1 },
        storm: { value: 0 },
        dark: { value: 1 },
      },
      depthWrite: false,
      depthTest: false,
      vertexShader:
        'varying vec2 u; void main(){u=uv; gl_Position=vec4(position.xy,1.,1.);}',
      fragmentShader: `uniform sampler2D sky; uniform vec2 shift;uniform float ratio,storm,dark; varying vec2 u;
    void main(){
      vec2 t=(u-.5)*vec2(min(.98,ratio*.51),1.)+vec2(.5,.485)+shift;
      vec3 c=texture2D(sky,clamp(t,0.,1.)).rgb;
      gl_FragColor=vec4(c*(dark+storm)+vec3(.12,.22,.34)*storm,1.);
      #include <colorspace_fragment>
    }`,
    }),
  )
  background.frustumCulled = false
  background.renderOrder = -100
  root.add(background)
  const deckMat = deckSurface(sky)
  part(root, deckMat, 0, -0.1, -28, 3.84, 0.2, 72)
  const iron = matte(0x26353f, 0.37, 0.64),
    silver = matte(0x798892, 0.32, 0.63),
    rubber = matte(0x11171d)
  const amber = lit(0xff6424),
    white = lit(0xffeba0),
    red = lit(0xff3515)
  const map = haloMap()
  const local = createLocalTrain(scene, map)
  const weather = new T.TextureLoader().load(
    import.meta.env.BASE_URL + 'materials/rusty_metal_02_diff_1k.jpg',
  )
  weather.colorSpace = T.SRGBColorSpace
  iron.map = weather
  iron.color.setHex(0x809baa)
  const bulb = new T.SpriteMaterial({
    map,
    color: 0xff4620,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  function glow(parent, x, y, z, scale, mat = bulb) {
    const sprite = new T.Sprite(mat)
    sprite.position.set(x, y, z)
    sprite.scale.setScalar(scale)
    parent.add(sprite)
  }
  for (let i = -1; i < 14; i++) {
    const z = -4 * i
    part(deck, rubber, 0, 0.003, z, 3.8, 0.006, 0.024)
    for (const side of [-1, 1]) {
      const x = side * 1.78
      part(deck, iron, x, 0.034, z, 0.18, 0.07, 3.97)
      part(deck, silver, x, 0.074, z, 0.08, 0.014, 3.97)
      part(deck, rubber, x, 0.09, z, 0.22, 0.13, 0.59)
      part(deck, amber, x, 0.15, z, 0.14, 0.034, 0.31)
      for (let j = 0; j < 4; j++)
        part(deck, silver, side * 1.56, 0.007, z - j, 0.042, 0.014, 0.042)
      if (i < 6) glow(root, x, 0.18, z, 1.15)
      if (i % 3 === 0) {
        rounded(deck, iron, side * 1.63, 0.22, z + 1, 0.51, 0.43, 1.22, 0.06)
        for (let k = 0; k < 9; k++)
          part(
            deck,
            rubber,
            side * 1.63,
            0.44,
            z + 0.55 + k * 0.11,
            0.42,
            0.024,
            0.052,
          )
        part(deck, red, side * 1.62, 0.33, z + 1.62, 0.24, 0.053, 0.024)
      }
    }
  }
  batch(deck)
  const blue = matte(0x384853, 0.56, 0.5)
  const arch = group(bridge)
  for (const side of [-1, 1]) {
    const x = side * 6.4
    part(arch, blue, x, 7, 0, 1.26, 34, 1.32)
    part(arch, iron, x, 8, 0.7, 0.64, 31, 0.08)
    for (let i = 0; i < 11; i++) {
      for (const sign of [-1, 1])
        rod(
          arch,
          silver,
          [x, 22 - i * 0.34, 0],
          [x, -2, sign * (9 + 2.9 * i)],
          0.083,
        )
      part(arch, amber, x, 22 - i * 2, 0.76, 0.21, 0.14, 0.06)
    }
    for (let j = -40; j < 40; j += 8) {
      part(arch, iron, x * 0.944, 0.31, j, 0.12, 5.6, 0.12)
      part(arch, white, x * 0.944, 3.1, j, 0.16, 0.12, 0.7)
      part(arch, iron, x * 0.944, -1, j, 0.19, 0.2, 8)
      part(arch, iron, x * 0.944, -1.75, j, 0.22, 0.44, 8)
      part(arch, red, x * 0.944, 0.49, j, 0.2, 0.16, 0.15)
    }
    for (let z = -40; z < 40; z += 4) {
      part(arch, blue, x * 0.947, -3.09, z, 0.2, 2.54, 0.19)
      rod(
        arch,
        blue,
        [x * 0.947, -4.25, z],
        [x * 0.947, -1.8, z + 4],
        0.15,
        box,
      )
    }
    part(arch, iron, x * 0.64, -4.98, 0, 4.5, 1.2, 80)
    rod(arch, iron, [side * 6.4, 8, 0], [0, 15, 0], 0.62, box)
  }
  part(arch, blue, 0, 8, 0, 12, 1.2, 1.2)
  part(arch, blue, 0, 22, 0, 13, 1.2, 1.2)
  batch(arch)
  repeatAlongTrack(arch, 3, 80)
  const bar = group(root)
  part(bar, iron, 0, 2.1, 0, 11, 0.98, 0.4)
  for (let j = -10; j <= 10; j++)
    part(
      bar,
      j % 2 ? amber : rubber,
      j * 0.42,
      2.1,
      0.22,
      0.43,
      0.94,
      0.04,
    ).rotation.z = -0.35
  part(bar, red, 0, 1.57, 0.1, 9, 0.09, 0.26)
  batch(bar)
  const beamGlow = group(bar)
  for (let i = -3; i <= 3; i++) glow(beamGlow, i, 1.66, 0.28, 2)
  const geometry = new T.BufferGeometry()
  geometry.setIndex([0, 1, 2, 2, 1, 3])
  geometry.setAttribute(
    'position',
    new T.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0], 3),
  )
  const drops = new T.InstancedMesh(
    geometry,
    new T.ShaderMaterial({
      uniforms: { clock: { value: 0 } },
      transparent: true,
      depthWrite: false,
      vertexShader: `uniform float clock;  varying float a;
    void main(){
      vec3 p=instanceMatrix[3].xyz;
      vec3 tip=position.y*vec3(.046,.24,-.16)+vec3(position.x*.008,0.,0.);
      p=mod(p+vec3(-clock*3.,-clock*15.,clock*9.),vec3(20.,9.,23.))+vec3(-10.,-1.,-20.)+tip;
      vec4 eye=modelViewMatrix*vec4(p,1.);
      a=.077*smoothstep(.2,2.,-eye.z)*(1.-smoothstep(10.,20.,-eye.z));
      gl_Position=projectionMatrix*eye;
    }`,
      fragmentShader:
        'varying float a;void main(){gl_FragColor=vec4(.72,.85,1.,a);}',
    }),
    2400,
  )
  const placement = new T.Matrix4()
  for (let i = 0; i < drops.count; i++)
    drops.setMatrixAt(
      i,
      placement.makeTranslation(rng() * 20 - 10, rng() * 9, rng() * 23),
    )
  drops.frustumCulled = false
  root.add(drops)
  const hatch = group(root, 0, 0.023, -9.36)
  rounded(hatch, iron, 0, 0, 0, 1.58, 0.055, 1.7)
  const guide = emitter(0x46ffd6, 1.6)
  for (const side of [-1, 1]) {
    part(hatch, guide, side * 0.76, 0.034, 0, 0.04, 0.015, 1.62)
    for (let i = 0; i < 3; i++)
      part(
        hatch,
        guide,
        side * 0.18,
        0.034,
        0.5 - i * 0.45,
        0.065,
        0.018,
        0.48,
      ).rotation.y = side * 0.87
  }
  batch(hatch)
  const kit = group(root)
  const tape = emitter(0x47ffba, 1.5)
  rounded(kit, iron, 0, 0.165, 0, 0.56, 0.33, 0.356, 0.034)
  for (const x of [-0.2, 0.2]) part(kit, rubber, x, 0.17, 0, 0.05, 0.35, 0.373)
  part(kit, tape, 0, 0.17, 0.181, 0.185, 0.05, 0.01)
  part(kit, tape, 0, 0.17, 0.181, 0.05, 0.185, 0.01)
  part(kit, tape, 0, 0.33, 0, 0.15, 0.015, 0.12)
  batch(kit)
  const rim = new T.DirectionalLight(0xff9352, 3.3)
  rim.position.set(5, 3, -10)
  root.add(rim)
  const wash = new T.PointLight(0xff4816, 8, 7)
  root.add(wash)
  return {
    root,
    local,
    draw(s, camera, t, motion) {
      const clock = t * motion

      hatch.visible = !!s.hatch
      guide.color.setRGB(0.08, 1.2 + 0.4 * motion * Math.sin(clock * 7), 0.84)
      kit.visible = !!s.kit && !s.preview
      if (kit.visible) {
        kit.position.set(s.kit.x, 0, s.kit.z)
        tape.color.setRGB(0.11, 1.4 + 0.5 * Math.sin(clock * 4), 0.65)
      }
      drops.count = s.quality === 'low' ? 950 : 2400
      drops.position.z = Math.min(0, s.player.z)
      const flash = Math.pow(
        Math.max(0, Math.sin(clock * 0.72) * Math.cos(clock * 3.6)),
        25,
      )
      const stormFlash = flash + motion * (s.lightning || 0) * 4
      rim.intensity = (s.boss?.rage ? 0.6 : 3.8) + stormFlash * 6
      wash.intensity = s.boss?.rage ? 0.4 : 8
      drops.count += s.passing > 0 ? 500 : 0
      drops.count = Math.min(drops.count, drops.instanceMatrix.count)
      rim.color.setHex(
        s.chapter === 4 ? 0xff3419 : s.chapter === 5 ? 0x93d4ff : 0xff9352,
      )
      wash.position.set(-2, 1.2, ((clock * 8) % 15) - 12)
      background.material.uniforms.dark.value = s.boss?.rage ? 0.065 : 1
      background.material.uniforms.ratio.value = camera.aspect
      background.material.uniforms.shift.value.set(
        camera.rotation.y * -0.2,
        camera.rotation.x * 0.53,
      )
      background.material.uniforms.storm.value = stormFlash
      deckMat.uniforms.time.value = clock
      bridge.position.z = ((clock * 16 + 57) % 80) - 40
      bar.visible = s.beam > 0
      bar.position.z = s.player.z - s.beam * 13
      drops.material.uniforms.clock.value = clock
    },
  }
}
