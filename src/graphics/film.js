import * as T from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js'
// A small trilinear 3D display LUT. Keep midtones neutral and teal in deep shadows.
function nightLut() {
  const n = 16,
    data = new Uint8Array(n * n * n * 4)
  let i = 0
  for (let b = 0; b < n; b++)
    for (let g = 0; g < n; g++)
      for (let r = 0; r < n; r++) {
        const y = (0.21 * r + 0.72 * g + 0.07 * b) / 15
        const shade = 4 * y * (1 - y)
        data[i++] = Math.max(0, Math.min(255, r * 17 + shade * (14 * y - 7)))
        data[i++] = Math.min(255, g * 17 + shade * 2)
        data[i++] = Math.max(0, Math.min(255, b * 17 + shade * (9 - 16 * y)))
        data[i++] = 255
      }
  const lut = new T.Data3DTexture(data, n, n, n)
  lut.minFilter = lut.magFilter = T.LinearFilter
  lut.needsUpdate = true
  return lut
}

// Render the lit train into a linear buffer, then expose and grade once.
export function createFilm(renderer, scene, key, handheld) {
  const floating = renderer.extensions.has('EXT_color_buffer_float')
  const size = new T.Vector2()
  const frame = new T.WebGLRenderTarget(1, 1, {
    type: floating ? T.HalfFloatType : T.UnsignedByteType,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
  })
  const smaa = new SMAAPass()
  const smoothFrame = new T.WebGLRenderTarget(1, 1, {
    type: frame.texture.type,
    depthBuffer: false,
  })
  const indoor = scene.environment
  let exterior
  new HDRLoader().load(
    import.meta.env.BASE_URL + 'materials/shanghai.hdr',
    (map) => {
      map.mapping = T.EquirectangularReflectionMapping
      const pmrem = new T.PMREMGenerator(renderer)
      exterior = pmrem.fromEquirectangular(map).texture
      pmrem.dispose()
      map.dispose()
    },
    undefined,
    () => {
      exterior = indoor
    },
  )

  renderer.shadowMap.enabled = true
  // Three r188 combines PCF and PCFSoft into the radius-filtered PCF path.
  renderer.shadowMap.type = T.PCFShadowMap
  key.castShadow = true
  key.target.position.set(0, 0, -6)
  scene.add(key.target)
  const pixels = handheld ? 512 : 1024
  key.shadow.mapSize.set(pixels, pixels)
  key.shadow.radius = 3.5
  key.shadow.bias = -0.00028
  key.shadow.normalBias = 0.016
  Object.assign(key.shadow.camera, {
    left: -8,
    right: 8,
    bottom: -9,
    top: 9,
    near: 0.1,
    far: 32,
  })
  key.shadow.camera.updateProjectionMatrix()
  const shadows = new T.Mesh(
    new T.PlaneGeometry(3.8, 21),
    new T.ShadowMaterial({ opacity: 0.66 }),
  )
  shadows.material.depthWrite = false
  shadows.receiveShadow = true
  shadows.rotation.x = -Math.PI / 2
  shadows.position.set(0, 0.004, -7)
  shadows.renderOrder = 3
  scene.add(shadows)

  // A mirrored camera with an oblique clip plane captures moving geometry.
  const mirror = floating
    ? new Reflector(new T.PlaneGeometry(3.76, 28), {
        textureWidth: handheld ? 256 : 512,
        textureHeight: handheld ? 192 : 320,
        clipBias: 0.001,
        multisample: 0,
      })
    : null
  if (mirror) {
    mirror.position.set(0, 0.002, -10)
    mirror.rotation.x = -Math.PI / 2
    mirror.material.transparent = true
    mirror.material.depthWrite = false
    mirror.material.uniforms.strength = { value: 0.3 }
    mirror.material.uniforms.tick = { value: 0 }
    mirror.material.fragmentShader = `
      uniform sampler2D tDiffuse;
      uniform float strength,tick;
      varying vec4 vUv;
      void main(){
        vec2 p=vUv.xy/vUv.w;
        float ripple=sin(p.y*710.+4.*sin(p.x*69.+tick)+tick*2.)*.002;
        vec2 d=vec2(.0006,ripple);
        vec3 c=texture2D(tDiffuse,p+d).rgb*.48+
          .26*(texture2D(tDiffuse,p+d*3.).rgb+texture2D(tDiffuse,p-d*2.).rgb);
        gl_FragColor=vec4(c*vec3(.84,.94,1.),strength);
      }`
    // The viewmodel belongs to the main camera only.
    const reflect = mirror.onBeforeRender
    mirror.onBeforeRender = function (renderer, scene, camera, ...rest) {
      this.getReflectionCamera(camera).layers.set(0)
      camera.visible = false
      try {
        reflect.call(this, renderer, scene, camera, ...rest)
      } finally {
        camera.visible = true
      }
    }
    scene.add(mirror)
  }
  const grade = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      lut: { value: nightLut() },
      high: { value: true },
      depth: { value: frame.depthTexture },
      invVP: { value: new T.Matrix4() },
      frame: { value: frame.texture },
      texel: { value: new T.Vector2() },
      fade: { value: 1 },
      time: { value: 0 },
      exposure: { value: 1 },
    },
    vertexShader:
      'varying vec2 uv0; void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `
    varying vec2 uv0;
    uniform vec2 texel;
    uniform sampler2D frame,depth;
    uniform highp sampler3D lut;
    uniform mat4 invVP;
    uniform bool high;
    float rangeAt(vec2 p){return .035*178./(178.-texture2D(depth,p).r*(178.-.035));}
    float occlusion(float z){
      if(z>25.||z<.6)return 1.;
      float sum=0.;
      for(int i=0;i<8;i++){
        float a=float(i)*2.4;
        vec2 d=vec2(cos(a),sin(a))*texel*clamp(42./z,3.,14.)*(.45+float(i)*.08);
        float diff=z-rangeAt(uv0+d);
        sum+=smoothstep(.015,.12,diff)*(1.-smoothstep(.2,.74,diff));
      }
      return 1.-sum*.052;
    }

    uniform float time,fade,exposure;
    vec3 bright(vec2 d){vec4 p=texture2D(frame,uv0+texel*d);return (1.-smoothstep(.4,.93,p.a))*max(p.rgb-.85,vec3(0.));}
    void main(){
      vec3 light=texture2D(frame,uv0).rgb;
      vec3 bloom=bright(vec2(3.,1.))+bright(vec2(-3.,-1.))+bright(vec2(-1.,3.))+bright(vec2(1.,-3.));
      float z=rangeAt(uv0);
      if(high)light*=occlusion(z);
      vec4 world=invVP*vec4(uv0*2.-1.,texture2D(depth,uv0).r*2.-1.,1.);
      float mist=(1.-exp(-.007*min(45.,z)*exp(-.7*max(world.y/world.w,0.))))*step(z,90.);
      light=mix(light,vec3(.054,.09,.13),mist);
      light=(light+.076*bloom)*exposure;
      float value=dot(light,vec3(.2126,.7152,.0722));
      vec3 balance=mix(vec3(.83,.996,1.14),vec3(1.08,1.01,.927),smoothstep(.035,.65,value));
      light=mix(vec3(value),light,.91)*balance;
      vec2 edge=uv0-.5;
      light*=1.-.78*dot(edge,edge);
      gl_FragColor=vec4(light,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb=texture(lut,clamp(gl_FragColor.rgb,0.,1.)*.9375+.03125).rgb;
      float grain=fract(sin(dot(gl_FragCoord.xy+floor(time*18.),vec2(12.9898,78.233)))*43758.5453);
      gl_FragColor.rgb=(gl_FragColor.rgb+(grain-.5)*.017)*fade;
    }`,
  })
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), grade)
  quad.frustumCulled = false
  const screen = new T.Scene(),
    lens = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  screen.add(quad)
  return function render(camera, s, clock, resolution, motion, low) {
    const high = !low && floating && resolution > 0.75
    renderer.shadowMap.enabled = !low
    shadows.visible = !low && !s.separation
    grade.uniforms.high.value = high
    const outside = s.roof
    scene.environment = outside && exterior ? exterior : indoor
    key.position.set(outside ? -4 : -1.5, 7, outside ? -11 : -2)

    const offset = s.run ? -22 * s.coach : 0
    key.position.z += offset
    key.target.position.z = -6 + offset
    shadows.position.z = -7 + offset
    if (mirror) {
      mirror.position.z = -10 + offset
      mirror.visible = !s.separation && high && camera.position.y > 0
      mirror.material.uniforms.tick.value = clock * motion
      mirror.material.uniforms.strength.value = outside ? 0.32 : 0.13
    }
    renderer.getDrawingBufferSize(size)
    if (frame.width !== size.x || frame.height !== size.y) {
      frame.setSize(size.x, size.y)
      smoothFrame.setSize(size.x, size.y)
      smaa.setSize(size.x, size.y)
    }
    grade.uniforms.texel.value.set(1 / size.x, 1 / size.y)
    grade.uniforms.time.value = clock * motion
    grade.uniforms.fade.value = s.fade ?? 1
    grade.uniforms.exposure.value = s.exposure ?? (outside ? 0.9 : 1.03)
    renderer.setRenderTarget(frame)
    renderer.render(scene, camera)
    grade.uniforms.invVP.value.multiplyMatrices(
      camera.matrixWorld,
      camera.projectionMatrixInverse,
    )
    if (high) smaa.render(renderer, smoothFrame, frame)
    grade.uniforms.frame.value = high ? smoothFrame.texture : frame.texture
    renderer.setRenderTarget(null)
    renderer.render(screen, lens)
  }
}
