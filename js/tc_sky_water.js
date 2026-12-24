import {createWaterFilter} from './tc_reflection.js';
import { RGBELoader } from '../vendor/three/jsm/loaders/RGBELoader.js';
import { Water } from '../vendor/three/jsm/objects/Water.js';
import * as THREE from '../vendor/three/build/three.module.js';

export const MOODS = {
  morning: {
    label: '晨曦金辉',
    zenith: 0x356eb2, horizon: 0xf4cfa0, ground: 0x262220, fog: 0xbec5c4, fogDensity: 0.00145,
    sunColor: 0xffd7a4, sunIntensity: 3.15, sunPos: [140, 74, 98],
    hemiSky: 0xb6d8fa, hemiGround: 0x624e3d, hemiIntensity: 1.08,
    fillColor: 0x94bce8, fillIntensity: 0.68,
    emissiveFactor: 0.72, godrayAlpha: 0.11, starAlpha: 0.0, sewerTorchIntensity: 24.0,
    cloudCol: 0xfff0dc, cloudAlpha: 0.34,
  },
  noon: {
    label: '盛世晴昼',
    zenith: 0x124997, horizon: 0x77b1df, ground: 0x282726, fog: 0x88b5d7, fogDensity: 0.0011,
    sunColor: 0xfff6e6, sunIntensity: 2.72, sunPos: [92, 168, 114],
    hemiSky: 0xd8ecff, hemiGround: 0x958171, hemiIntensity: 1.28,
    fillColor: 0xb4d2f4, fillIntensity: 0.75,
    emissiveFactor: 0.30, godrayAlpha: 0.04, starAlpha: 0.0, sewerTorchIntensity: 20.0,
    cloudCol: 0xffffff, cloudAlpha: 0.61,
  },
  sunset: {
    label: '落日史诗',
    zenith: 0x273f7f, horizon: 0xefac7d, ground: 0x1a1514, fog: 0xd79e82, fogDensity: 0.0015,
    sunColor: 0xffc186, sunIntensity: 2.88, sunPos: [-135, 62, 112],
    hemiSky: 0xa7b4e5, hemiGround: 0x786069, hemiIntensity: 1.06,
    fillColor: 0x789ad0, fillIntensity: 0.80,
    emissiveFactor: 1.38, godrayAlpha: 0.14, starAlpha: 0.12, sewerTorchIntensity: 32.0,
    cloudCol: 0xffcda0, cloudAlpha: 0.34,
  },
  night: {
    label: '华灯星夜',
    zenith: 0x060b18, horizon: 0x162442, ground: 0x090b10, fog: 0x10192c, fogDensity: 0.00195,
    sunColor: 0x8fb4f0, sunIntensity: 1.25, sunPos: [-95, 110, -85],
    hemiSky: 0x354f82, hemiGround: 0x1b1a20, hemiIntensity: 1.08,
    fillColor: 0xffa04a, fillIntensity: 0.58,
    emissiveFactor: 2.55, godrayAlpha: 0.0, starAlpha: 0.95, sewerTorchIntensity: 46.0,
    cloudCol: 0x263a60, cloudAlpha: 0.16,
  },
};

export function createCinemaSkyAndEnvironment(renderer, scene, bjGroup, rmGroup, tier = 'ultra') {
  const envGroup = new THREE.Group();
  envGroup.name = 'CinemaSkyAndStage';
  scene.add(envGroup);

  // 1. Procedural Rayleigh/Mie Sky Dome with Soft Cumulus Clouds (shared w/ PMREM!)
  const skyUniforms = {
    uZenith:     { value: new THREE.Color(MOODS.sunset.zenith) },
    uHorizon:    { value: new THREE.Color(MOODS.sunset.horizon) },
    uGround:     { value: new THREE.Color(MOODS.sunset.ground) },
    uSunDir:     { value: new THREE.Vector3(-0.7, 0.28, 0.55).normalize() },
    uSunCol:     { value: new THREE.Color(MOODS.sunset.sunColor) },
    uCloudCol:   { value: new THREE.Color(MOODS.sunset.cloudCol) },
    uCloudAlpha: { value: MOODS.sunset.cloudAlpha },
    uStarAlpha:  { value: 0.12 },
    uTime:       { value: 0.0 },
    uPanorama: { value:null },
    uDaylight: { value:0 },
    uProbe: { value:0 },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(wp.xyz - cameraPosition);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith, uHorizon, uGround, uSunDir, uSunCol, uCloudCol;
      uniform float uCloudAlpha, uStarAlpha, uTime, uDaylight, uProbe;
      uniform sampler2D uPanorama;
      varying vec3 vWorldDir;
      float hash(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x),
                   mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      float cfbm(vec2 p) {
        float v = 0.0, a = 0.5;
        mat2 r = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) { v += a * vnoise(p); p = r * p * 2.05 + vec2(3.1, 1.7); a *= 0.5; }
        return v;
      }
      void main() {
        vec3 d = normalize(vWorldDir);
        float h = d.y;
        vec3 col = mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.54));
        col = mix(col, uGround, 1.0-smoothstep(-0.21, 0.,h));
        // Soft sunlit cumulus clouds drifting above horizon
        if (h > 0.03 && uCloudAlpha > 0.01) {
          vec2 cuv = (d.xz / (h + 0.22)) * 0.92 + vec2(uTime * 0.004, uTime * 0.002);
          float cl = smoothstep(.47,.69,.73*cfbm(cuv*2.37)+.27*cfbm(cuv*12.21));
          float fade = smoothstep(.02,.16,h)*(1.-smoothstep(.75,1.,h));
          col = mix(col, uCloudCol, cl * fade * uCloudAlpha);
        }
        float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunCol * (pow(sunDot, 12.0) * 0.32 + pow(sunDot, 220.0) * 1.45);
        if (uDaylight > .5 && h>0.) {
          // Align the photographed sun with the direction that casts shadows.
          float u=.59497+(atan(d.z,d.x)-atan(uSunDir.z,uSunDir.x))*.159154943;
          float v=.5+asin(clamp(h,0.,1.))*.318309886;
          vec3 hd=texture2D(uPanorama,vec2(fract(u),v)).rgb;
          // Retain highlight range for reflections without blowing out the visible sky.
          vec3 radiance=uProbe>.5 ? hd/(1.+hd*.025) : min(hd,vec3(3.2));
          vec3 light=radiance*vec3(.73,.92,1.11);
          col=mix(uHorizon,light,smoothstep(.0,.095,h));
        }
        if (uProbe>.5) {
          // Approximate the sky occluded by eaves at the horizon and the
          // diffuse return from the sunlit stone below the eye.
          vec3 noonBounce=vec3(.49,.442,.388);
          vec3 moodBounce=mix(uSunCol*vec3(.46,.37,.27),noonBounce,uDaylight);
          vec3 courtyard=moodBounce*(.75+.25*sunDot);
          vec3 bounce=mix(courtyard,vec3(.092,.067,.054),smoothstep(-.32,-.04,h));
          col=mix(bounce,col,smoothstep(.045,.22,h));
        }
        if (uStarAlpha > 0.02 && h > 0.05) {
          vec2 uv = d.xz / (0.25 + h) * 155.0;
          float s = hash2(floor(uv));
          float star = 1.0 - smoothstep(0.015, 0.19, length(fract(uv) - .5));
          col += vec3(.92,.96,1.0) * star * step(.978, s) * uStarAlpha * smoothstep(.05,.35,h);
        }
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(5300, 48, 28), skyMat);
  dome.renderOrder = -10;
  envGroup.add(dome);

  // Real HDR Sky PMREM Environment Map (Bronze, gilded copper vats, gold finials, brass door studs all gleam!)
  const pmrem = (tier==='fast'||TC.mobile||TC.hdLite)?null:new THREE.PMREMGenerator(renderer);
  pmrem?.compileEquirectangularShader();
  const pmremScene = new THREE.Scene();
  pmremScene.add(new THREE.Mesh(new THREE.SphereGeometry(40, 20, 14), skyMat));
  pmremScene.add(new THREE.HemisphereLight(0xfff0de, 0x524030, 1.35));
  let currentEnvRT = null;

  let probeKey = '';
  function rebuildEnvMap(detail) {if(!pmrem)return;
    const key = current.label + '/' + skyUniforms.uDaylight.value + '/' + detail;
    if (key === probeKey) return;
    const previous = currentEnvRT;
    skyUniforms.uProbe.value = detail ? 1 : 0;
    try {
      currentEnvRT = pmrem.fromScene(pmremScene, detail ? .008 : .03);
      scene.environment = currentEnvRT.texture;
      previous?.dispose();
      probeKey = key;
    } finally {
      skyUniforms.uProbe.value = 0;
    }
  }

  let photoSky=null;
  // 手机端一律跳过 HDR 天空：20.7MB 文件解码成 Float32 约 134MB，再转 HalfFloat 常驻 64MB，
  // 是加载期与常驻里最容易被去掉的一大块；改用与 baked-hd lite 相同的程序化天空，观感一致。
  const daylightReady=(TC.hdLite||TC.mobile||!TC.files.sky) ? Promise.resolve() : TC.register(TC.files.sky).then(()=>
    new RGBELoader().loadAsync('assets/textures/kloofendal_48d.hdr').then(tex=>{
      tex.wrapS=THREE.RepeatWrapping;
      photoSky=tex;
      skyUniforms.uPanorama.value=tex;
      lastRig='';
    })).catch(err=>console.warn('沿用程序天空',err));

  // 2. Museum Exhibition Slate Stage Floor (Y = -10.5m)
  const floorGeo = new THREE.PlaneGeometry(980, 980);
  floorGeo.rotateX(-Math.PI * 0.5);
  const floorMat = new THREE.ShaderMaterial({
    uniforms: {
      uFogColor:    { value: new THREE.Color(MOODS.sunset.fog) },
      uCompareLine: { value: 0.0 },
    },
    vertexShader: `varying vec3 vW; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `
      uniform vec3 uFogColor; uniform float uCompareLine; varying vec3 vW;
      void main() {
        float dist = length(vW.xz);
        vec3 base = vec3(0.062, 0.068, 0.084);
        vec2 g = abs(fract(vW.xz * 0.05 - 0.5) - 0.5) / max(fwidth(vW.xz * 0.05), 0.002);
        float line = 1.0 - min(min(g.x, g.y), 1.0);
        float cLine = uCompareLine * exp(-abs(vW.x) * 1.6) * smoothstep(95.0, 28.0, abs(vW.z));
        vec3 gold = vec3(0.88, 0.68, 0.30);
        vec3 col = base + gold * (line * 0.042 * smoothstep(220.0, 30.0, dist) + cLine * 0.42);
        col = mix(col, uFogColor * 0.50, smoothstep(130.0, 380.0, dist));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.y = -10.5;
  envGroup.add(floorMesh);

  // 3. Soft Feathered GLSL Volumetric Sunbeams
  // Roman channels use the smaller flowing-water material.
  const waterUniformsList = [];
  function createWaterMat(opts) {
    const u = {
      uTime:       { value: 0 },
      uDeep:       { value: new THREE.Color(opts.deep) },
      uShallow:    { value: new THREE.Color(opts.shallow) },
      uBounce:     { value: new THREE.Color(opts.bounce || 0x5c5840) },
      uZenith:     { value: new THREE.Color(MOODS.sunset.zenith) },
      uHorizon:    { value: new THREE.Color(MOODS.sunset.horizon) },
      uCloudCol:   { value: new THREE.Color(MOODS.sunset.cloudCol) },
      uCloudAlpha: { value: MOODS.sunset.cloudAlpha },
      uSunCol:     { value: new THREE.Color(MOODS.sunset.sunColor) },
      uSunDir:     { value: new THREE.Vector3(-0.7, 0.28, 0.55).normalize() },
      uFlowDir:    { value: new THREE.Vector2(opts.flowX || 0.25, opts.flowY || 0.0) },
      uScale:      { value: opts.scale || 1.0 },
      uRippleAmp:  { value: opts.rippleAmp !== undefined ? opts.rippleAmp : 0.24 },
      uBankAO:     { value: opts.bankAO !== undefined ? opts.bankAO : 1.0 },
      uAlpha:      { value: opts.alpha || 0.88 },
    };
    waterUniformsList.push(u);
    return new THREE.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false,
      vertexShader: `
        varying vec3 vWPos;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime, uScale, uRippleAmp, uBankAO, uAlpha, uCloudAlpha;
        uniform vec3 uDeep, uShallow, uBounce, uZenith, uHorizon, uCloudCol, uSunCol, uSunDir;
        uniform vec2 uFlowDir;
        varying vec3 vWPos;
        varying vec2 vUv;

        float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float vnoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x),
                     mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x), u.y);
        }
        float fbm(vec2 p) {
          float v = 0.0, amp = 0.5;
          mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
          for (int i = 0; i < ${tier === 'fast' ? 2 : 3}; i++) {
            v += amp * vnoise(p);
            p = rot * p * 2.12 + vec2(1.7, 9.2);
            amp *= 0.5;
          }
          return v;
        }
        // Sample exact live sky dome + clouds + sun reflection along R!
        vec3 sampleSkyReflection(vec3 R) {
          float ry = max(R.y, 0.01);
          vec3 sky = mix(uHorizon, uZenith, pow(clamp(ry, 0.0, 1.0), 0.56));
          // Soft cloud reflection bands on glassy canal water
          vec2 cuv = (R.xz / (ry + 0.24)) * 0.88 + vec2(uTime * 0.004, uTime * 0.002);
          float cl = smoothstep(0.46, 0.78, fbm(cuv));
          sky = mix(sky, uCloudCol, cl * smoothstep(0.02, 0.28, ry) * uCloudAlpha * 0.9);
          float sdot = max(dot(normalize(R), normalize(uSunDir)), 0.0);
          sky += uSunCol * (pow(sdot, 18.0) * 0.28 + pow(sdot, 240.0) * 1.90);
          return sky;
        }
        void main() {
          // Ultra-fine calm wind-capillary ripples (glassy calm mirror surface, NOT choppy noise!)
          vec2 uv1 = vWPos.xz * 0.42 * uScale - uFlowDir * uTime * 0.36;
          vec2 uv2 = vWPos.xz * 0.96 * uScale + vec2(uFlowDir.y, -uFlowDir.x) * uTime * 0.22;
          float h0 = fbm(uv1) * 0.65 + fbm(uv2) * 0.35;
          float eps = 0.16;
          float hx = fbm(uv1 + vec2(eps, 0.0)) * 0.65 + fbm(uv2 + vec2(eps, 0.0)) * 0.35;
          float hz = fbm(uv1 + vec2(0.0, eps)) * 0.65 + fbm(uv2 + vec2(0.0, eps)) * 0.35;
          vec3 N = normalize(vec3((h0 - hx) * uRippleAmp, 1.0, (h0 - hz) * uRippleAmp));

          vec3 V = normalize(cameraPosition - vWPos);
          vec3 R = reflect(-V, N);
          vec3 L = normalize(uSunDir);
          vec3 H = normalize(L + V);

          // Real Schlick Fresnel for clear water (F0 = 0.04, crisp mirror sheen at grazing angles!)
          float ndv = clamp(dot(N, V), 0.0, 1.0);
          float fresnel = 0.16 + 0.80 * pow(1.0 - ndv, 3.2);

          // Subtle canal bank shadow & translucent stone-edge reflection (darkens cleanly along embankments!)
          float bankDist = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
          float bankShadow = mix(1.0, smoothstep(0.0, 0.20, bankDist) * 0.46 + 0.54, uBankAO);

          // Deep Jade-Olive Transmitted Water Body + Reflected Live Sky/Clouds + Subtle Stone/Palace Reflection Tint
          vec3 bodyCol = mix(uDeep, uShallow, smoothstep(0.24, 0.78, h0)) * bankShadow;
          vec3 skyRefl = sampleSkyReflection(R);
          // Warm marble/palace silhouette reflection band right near canal edges (just like photo #9!)
          float edgeRefl = (1.0 - smoothstep(0.0, 0.34, bankDist)) * uBankAO;
          vec3 envRefl = mix(skyRefl, mix(skyRefl, uBounce, 0.52), edgeRefl);

          vec3 col = mix(bodyCol, envRefl, clamp(fresnel, 0.22, 0.86));

          // Crisp narrow sun glint ribbon across calm micro-ripples
          float spec = pow(max(dot(N, H), 0.0), 260.0);
          float sheen = pow(max(dot(N, H), 0.0), 36.0);
          col += uSunCol * (spec * 2.1 + sheen * 0.14);

          // Slightly more transparent right along the stone embankment so water feels physically wet & deep!
          float outAlpha = clamp(uAlpha * (0.86 + 0.14 * bankShadow), 0.72, 0.96);
          gl_FragColor = vec4(col, outAlpha);
        }
      `,
    });
  }

  function addRectWater(parent, w, d, pos, opts) {
    const geo = new THREE.PlaneGeometry(w, d);
    geo.rotateX(-Math.PI * 0.5);
    const mesh = new THREE.Mesh(geo, createWaterMat(opts));
    mesh.position.set(...pos);
    parent.add(mesh);
    return mesh;
  }

  // --- BEIJING FORBIDDEN CITY REAL GLASSY JADE-OLIVE MIRROR WATERS (Matching Photo #9!) ---
  // A single horizontal surface spans the moat and both rivers under the cut-out ground.
  const normals = new THREE.TextureLoader().load('assets/textures/waternormals.jpg');
  normals.wrapS = normals.wrapT = THREE.RepeatWrapping;
  const size = TC.mobile ? (TC.texCap && TC.texCap <= 512 ? 256 : 320) : (TC.hdLite ? 512 : (tier === 'ultra' || TC.rich ? 1024 : (tier === 'fast' ? 320 : 512)));
  const waterGeometry = new THREE.PlaneGeometry(900, 1680);
  const canal = new Water(waterGeometry, {
    textureWidth: size, textureHeight: size, waterNormals: normals,
    sunDirection: new THREE.Vector3(), waterColor: 0x1c3d34,
    distortionScale: .19, fog: true,
  });
  canal.material.uniforms.size.value = 6.2;
  // Keep the dark reflections of the wall and bridge, with a cooler tint at glancing angles.
  canal.material.fragmentShader = canal.material.fragmentShader
    .replace('vec3( 0.1 ) + reflectionSample * 0.9', 'vec3(.007,.016,.026) + reflectionSample * vec3(.78,.89,.94)')
    .replace('sunColor * diffuseLight * 0.3', 'sunColor * diffuseLight * 0.085');
  // The planar capture contains the dark undersides of all five bridges.
  // Keep their reflection but add shallow-water scatter and break up its
  // hard edges with a second, slower ripple field locked to world space.
  if (tier !== 'fast' && !TC.mobile) {
    canal.material.uniforms.palaceWater = {value:0};
    canal.material.fragmentShader = 'uniform float palaceWater;\n' + canal.material.fragmentShader
      .replace('vec3 outgoingLight = albedo;', `
        if (palaceWater > .5) {
          float river = 1.-smoothstep(29.,62.,abs(worldPosition.z-404.));
          vec2 flow = getNoise(worldPosition.xz*1.76+vec2(.13*time,0.)).xy;
          vec2 crossFlow = getNoise(worldPosition.xz*vec2(.92,2.35)-vec2(.07*time,.11*time)).xy;
          vec2 uv = mirrorCoord.xy/mirrorCoord.w+distortion;
          uv += river*(crossFlow*.0048+vec2(flow.y,-flow.x)*.0026);
          vec2 spread = (surfaceNormal.xz+flow*.64+crossFlow*.45*river)*vec2(.0034,.0125)*(.28+.72*river);
          vec2 ortho = vec2(-spread.y,spread.x)*.45*river;
          vec3 reflected = .36*reflectionSample
            +.20*texture2D(mirrorSampler,uv+spread).rgb
            +.20*texture2D(mirrorSampler,uv-spread).rgb
            +.12*texture2D(mirrorSampler,uv+ortho).rgb
            +.12*texture2D(mirrorSampler,uv-ortho).rgb;
          float light = .51+.49*getShadowMask();
          float darkArch = 1.-smoothstep(.02,.18,dot(reflected,vec3(.3,.59,.11)));
          vec3 depth = mix(vec3(.024,.052,.046),vec3(.056,.098,.086),river);
          vec3 body = sunColor*depth*(1.+.27*flow.x+.16*crossFlow.y+.13*noise.z)*light;
          float fresnel = .105+.83*pow(1.-clamp(theta,0.,1.),4.6);
          float reflWeight = fresnel*(1.-river*(.24+.22*darkArch));
          albedo = mix(body,reflected*vec3(.76,.90,.86),reflWeight)
                 + reflected*specularLight*.56;
        }
        vec3 outgoingLight = albedo;
      `);
  }
  function createBakedBeijingWater() {
    const u = {
      uTime:{value:0}, uNormals:{value:normals},
      uDeep:{value:new THREE.Color(0x1a4c3d)}, uShallow:{value:new THREE.Color(0x6a9d7f)},
      uBounce:{value:new THREE.Color(0x77694c)},
      uZenith:{value:new THREE.Color(MOODS.noon.zenith)},
      uHorizon:{value:new THREE.Color(MOODS.noon.horizon)},
      uCloudCol:{value:new THREE.Color(MOODS.noon.cloudCol)},
      uCloudAlpha:{value:MOODS.noon.cloudAlpha},
      uSunCol:{value:new THREE.Color(MOODS.noon.sunColor)},
      uSunDir:{value:new THREE.Vector3(92,168,114).normalize()},
      uRippleAmp:{value:0.42},
    };
    waterUniformsList.push(u);
    return new THREE.ShaderMaterial({
      uniforms:u,
      vertexShader:`
        varying vec3 vWPos;
        void main(){
          vec4 wp=modelMatrix*vec4(position,1.0);
          vWPos=wp.xyz;
          gl_Position=projectionMatrix*viewMatrix*wp;
        }`,
      fragmentShader:`
        uniform float uTime,uCloudAlpha,uRippleAmp;
        uniform vec3 uDeep,uShallow,uBounce,uZenith,uHorizon,uCloudCol,uSunCol,uSunDir;
        uniform sampler2D uNormals;
        varying vec3 vWPos;
        float hash2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}
        float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 w=f*f*(3.0-2.0*f);
          return mix(mix(hash2(i),hash2(i+vec2(1.0,0.0)),w.x),mix(hash2(i+vec2(0.0,1.0)),hash2(i+vec2(1.0,1.0)),w.x),w.y);}
        float fbm(vec2 p){float v=0.0,amp=0.5;mat2 rot=mat2(0.80,0.60,-0.60,0.80);
          for(int i=0;i<2;i++){v+=amp*vnoise(p);p=rot*p*2.12+vec2(1.7,9.2);amp*=0.5;}return v;}
        vec3 skyRefl(vec3 R){
          float ry=max(R.y,0.015);
          vec3 sky=mix(uHorizon,uZenith,pow(clamp(ry,0.0,1.0),0.55));
          vec2 cuv=(R.xz/(ry+0.26))*0.82+vec2(uTime*0.003,uTime*0.0015);
          float cl=smoothstep(0.46,0.78,fbm(cuv));
          sky=mix(sky,uCloudCol,cl*smoothstep(0.02,0.30,ry)*uCloudAlpha*0.86);
          float sd=max(dot(normalize(R),normalize(uSunDir)),0.0);
          sky+=uSunCol*(pow(sd,20.0)*0.16+pow(sd,260.0)*1.15);
          return sky;
        }
        void main(){
          vec3 n1=texture2D(uNormals,vWPos.xz*0.052+vec2(uTime*0.011,uTime*0.006)).xyz*2.0-1.0;
          vec3 n2=texture2D(uNormals,vWPos.xz*0.118+vec2(-uTime*0.008,uTime*0.013)).xyz*2.0-1.0;
          vec2 slope=(n1.xy*0.62+n2.xy*0.38)*uRippleAmp;
          float dist=length(cameraPosition-vWPos);
          float fade=1.0/(1.0+dist*dist*0.000018);
          vec3 N=normalize(vec3(slope.x*fade,1.0,slope.y*fade));
          vec3 V=normalize(cameraPosition-vWPos);
          vec3 R=reflect(-V,N);
          vec3 H=normalize(normalize(uSunDir)+V);
          float ndv=clamp(dot(N,V),0.0,1.0);
          float fresnel=0.060+0.95*pow(1.0-ndv,3.0);
          float shallowness=clamp(n1.z*0.5+0.5,0.0,1.0);
          vec3 body=mix(uDeep,uShallow,shallowness*0.55+0.12);
          vec3 sky=skyRefl(R);
          float warm=(1.0-smoothstep(0.0,0.50,R.y))*0.68;
          vec3 env=mix(sky,mix(sky,uBounce,0.55),warm)*vec3(0.92,1.0,0.95);
          vec3 col=mix(body*0.92,env,clamp(fresnel,0.09,0.86));
          col+=sky*vec3(0.04,0.055,0.05);
          float spec=pow(max(dot(N,H),0.0),210.0);
          col+=uSunCol*spec*1.3;
          col=mix(col,uHorizon,smoothstep(420.0,900.0,dist)*0.55);
          gl_FragColor=vec4(col,1.0);
        }`,
    });
  }
  const stillWater = new THREE.Mesh(waterGeometry, tier === 'baked' ? createBakedBeijingWater() : new THREE.MeshStandardMaterial({
    color: 0x335c58, roughness: .31, metalness: .22, envMapIntensity: .8,
  }));
  // Bounding boxes of openings in BOTH decoded fc_base_moat flagstone meshes.
  // Pad beyond the quantisation error and include the cut stair aprons near the south edge.
  const wetBounds=[
    [-445,-392,-547,547],[392,445,-547,547],[-445,445,-547,-495],[-445,445,495,547],
    [-102,102,365,412],[-240,240,1081,1120],[-450,450,1098,1126]
  ].map(([l,r,n,s])=>new THREE.Box3(new THREE.Vector3(l-3,-1.6,n-3),new THREE.Vector3(r+3,.2,s+3)));
  const waterClip=new THREE.Frustum(), vp=new THREE.Matrix4();
  function waterMayShow(camera){
    // At ground level the camera near plane can slice through paving. Fail open.
    if(!tracked || !['ultra','baked'].includes(tier) || bjGroup.scale.y!==1 ||
       camera.position.y<=camera.near*1.6+.3 || !camera.isPerspectiveCamera)return true;
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(bjGroup.matrixWorld);
    waterClip.setFromProjectionMatrix(vp);
    for(const bounds of wetBounds)if(waterClip.intersectsBox(bounds))return true;
    return false;
  }
  const reflection=TC.bj && !TC.mobile && tier==='ultra' ? createWaterFilter(bjGroup,wetBounds,canal) : null;
  const mirror = canal.onBeforeRender;
  canal.onBeforeRender = function(renderer, scene, camera) {
    if(scene.overrideMaterial)return;
    if(!waterMayShow(camera)){TC.renderStats.skip++;return;}
    TC.renderStats.mirror++;
    if(reflection && !reflection.reference)reflection.render(mirror,renderer,scene,camera);
    else mirror.call(this,renderer,scene,camera);
  };
  for (const surface of [canal, stillWater]) {
    surface.rotation.x = -Math.PI / 2;
    surface.position.set(0, -1.42, 286);
    bjGroup.add(surface);
  }

  // --- ANCIENT ROME CRYSTAL MEDITERRANEAN WATERS (Parented to rmGroup!) ---
  addRectWater(rmGroup, 148.6, 1.9, [0.0, 22.35, 12.0], {
    deep: 0x104a6b, shallow: 0x2f8fb8, bounce: 0x9aa4a0, flowX: -1.8, flowY: 0.0, scale: 1.8, rippleAmp: 0.42, bankAO: 0.6, alpha: 0.92,
  });
  addRectWater(rmGroup, 7.6, 6.6, [40.0, 0.62, 48.0], {
    deep: 0x164a5e, shallow: 0x3b8ca8, bounce: 0x8e8676, flowX: 0.12, flowY: 0.12, scale: 2.0, rippleAmp: 0.16, bankAO: 0.9, alpha: 0.88,
  });
  addRectWater(rmGroup, 2.3, 2.5, [9.6, 1.25, 54.0], {
    deep: 0x1a5670, shallow: 0x4ca6c8, bounce: 0x948c7c, flowX: -0.45, flowY: 0.15, scale: 2.5, rippleAmp: 0.26, bankAO: 0.8, alpha: 0.90,
  });
  addRectWater(rmGroup, 3.1, 100.2, [1.0, -7.25, 28.0], {
    deep: 0x0b1614, shallow: 0x1d342c, bounce: 0x58442c, flowX: 0.0, flowY: 1.4, scale: 1.5, rippleAmp: 0.34, bankAO: 0.9, alpha: 0.94,
  });

  // 5. Cinema Lighting Rig
  const sunLight = new THREE.DirectionalLight(MOODS.sunset.sunColor, MOODS.sunset.sunIntensity);
  sunLight.position.set(...MOODS.sunset.sunPos);
  sunLight.castShadow = renderer.shadowMap.enabled;
  if (sunLight.castShadow) {
    // [2026-12-23 全域补丁] ultra 与 贴图模式（高清版，rich）阴影贴图 4096→8192；普通贴图模式 4096 不变；hdLite 2048。
    const sSize = TC.hdLite ? 2048 : (tier === 'ultra' || (tier === 'baked' && TC.rich) ? 8192 : (tier === 'baked' ? 4096 : (tier === 'fast' ? 1024 : 2048)));
    sunLight.shadow.mapSize.set(sSize, sSize);
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 5700;
    sunLight.shadow.bias = -0.000022;
    sunLight.shadow.normalBias = 0.04;
  }
  scene.add(sunLight, sunLight.target);
  const lightDirection = new THREE.Vector3();

  const hemiLight = new THREE.HemisphereLight(MOODS.sunset.hemiSky, MOODS.sunset.hemiGround, MOODS.sunset.hemiIntensity);
  scene.add(hemiLight);

  const fillLight = new THREE.DirectionalLight(MOODS.sunset.fillColor, MOODS.sunset.fillIntensity);
  fillLight.position.set(110, 72, -115);
  scene.add(fillLight);

  // Per-city warm torch/lantern accent lights
  const accentLights = [];
  if (tier !== 'fast' && (tier !== 'baked'||TC.rich) && !TC.mobile) {
    const rmPts = [
      [  1.0, -3.6, 74.0, 0xff842a, 36.0, 26.0],
      [  1.0, -3.6, 58.0, 0xff7820, 26.0, 24.0],
      [ 22.0, -1.5, 83.5, 0xcce4ff, 18.0, 26.0],
      [-24.0,  3.2, 51.0, 0xffb45c, 28.0, 26.0],
      [-24.0, 12.2, 54.0, 0xffa652, 26.0, 26.0],
    ];
    for (const [x, y, z, col, inten, dist] of rmPts) {
      const pl = new THREE.PointLight(col, inten, dist, 1.4);
      pl.position.set(x, y, z);
      rmGroup.add(pl);
      accentLights.push({ light: pl, base: inten, isSewer: y < 0 });
    }
    const bjPts = [
      [-21, 13.6, 114, 0xff9d46, 36, 56],
      [  0, 14.0, 115, 0xffa650, 44, 58],
      [ 21, 13.6, 114, 0xff9d46, 36, 56],
      [  0,  7.4, 148, 0xff9840, 24, 50],
      [-14,  7.4, 320, 0xff9f48, 38, 56],
      [ 14,  7.4, 320, 0xff9f48, 38, 56],
      [  0, 10.0, -206, 0xffa24c, 52, 62],
      [  0,  8.2, -485, 0xffa24c, 56, 64],
      [372, 15.0, -478, 0xffa24c, 46, 62],
    ];
    for (const [x,y,z,col,base,dist] of bjPts) {
      const light = new THREE.PointLight(col, 0, dist, 1.6);
      light.position.set(x,y,z);
      bjGroup.add(light);
      accentLights.push({light, base, palace: true});
    }
  }
  let current = MOODS.sunset;
  function applyMood(moodKey, matBank) {
    const m = MOODS[moodKey] || MOODS.sunset;
    current = m;
    lastRig = '';
    lightDirection.set(...m.sunPos).normalize();
    canal.material.uniforms.sunDirection.value.copy(lightDirection);
    canal.material.uniforms.sunColor.value.setHex(m.sunColor).multiplyScalar(m === MOODS.night ? .13 : .76);
    skyUniforms.uZenith.value.setHex(m.zenith);
    skyUniforms.uHorizon.value.setHex(m.horizon);
    skyUniforms.uGround.value.setHex(m.ground);
    skyUniforms.uSunCol.value.setHex(m.sunColor);
    skyUniforms.uSunDir.value.set(...m.sunPos).normalize();
    skyUniforms.uCloudCol.value.setHex(m.cloudCol);
    skyUniforms.uCloudAlpha.value = m.cloudAlpha;
    skyUniforms.uStarAlpha.value = m.starAlpha;

    floorMat.uniforms.uFogColor.value.setHex(m.fog);
    scene.fog = new THREE.FogExp2(m.fog, m.fogDensity);

    sunLight.color.setHex(m.sunColor);
    sunLight.intensity = m.sunIntensity;
    sunLight.position.set(...m.sunPos);

    hemiLight.color.setHex(m.hemiSky);
    hemiLight.groundColor.setHex(m.hemiGround);
    hemiLight.intensity = m.hemiIntensity;

    fillLight.color.setHex(m.fillColor);
    fillLight.intensity = m.fillIntensity;

        for (const wu of waterUniformsList) {
      wu.uZenith.value.setHex(m.zenith);
      wu.uHorizon.value.setHex(m.horizon);
      wu.uCloudCol.value.setHex(m.cloudCol);
      wu.uCloudAlpha.value = m.cloudAlpha;
      wu.uSunCol.value.setHex(m.sunColor);
      wu.uSunDir.value.set(...m.sunPos).normalize();
    }

    accentLights.forEach((a) => {
      const mul = a.isSewer ? (m.sewerTorchIntensity / 30.0) : m.emissiveFactor * 0.78;
      a.strength = a.base * (a.palace && m !== MOODS.night ? 0 : mul);
      a.light.intensity = a.strength;
      if(a.palace && TC.bj && (tier==='ultra'||TC.rich) && !TC.mobile)a.light.visible=a.strength!==0;
    });
    if (matBank) matBank.setMoodEmissive(m.emissiveFactor);
  }

  function setCompareModeVisual(isCompare) {
    floorMat.uniforms.uCompareLine.value = isCompare ? 1.0 : 0.0;
  }

  let lastRig = '';
  // Keep projection, light transform and normal bias coherent with the cached shadow.
  const tracked=TC.bj&&!TC.mobile&&tier!=='fast';
  const candidate=new THREE.Vector3(), cached=new THREE.Vector3();
  let nextSpan=0, lastSpan=0, lastScale=0;
  function commitShadow(span,center,palace) {
    const sc=sunLight.shadow.camera;
    sunLight.shadow.normalBias=palace?Math.min(.205,.012+.074*span/530):.04;
    sc.left=sc.bottom=-span;sc.right=sc.top=span;sc.far=span*5+250;sc.updateProjectionMatrix();
    sunLight.target.position.copy(center);
    sunLight.position.copy(center).addScaledVector(lightDirection,2.4*span+100);
    cached.copy(center);lastSpan=span;lastScale=bjGroup.scale.y;
  }
  function updateShadow(force,moving){
    if(!nextSpan)return !!force;
    const shift=candidate.distanceToSquared(cached),delta=Math.abs(nextSpan-lastSpan);
    // Hysteresis while moving. Recenter once on release at the exact texel-snapped position.
    const uncovered=shift>(lastSpan*.55)**2 || nextSpan>lastSpan*1.65 || nextSpan<lastSpan*.52;
    if(!(force || lastScale!==bjGroup.scale.y || (moving ? (tier==='ultra'&&uncovered) :
      TC.castersChanged || shift>1e-8 || delta>1e-5)))return false;
    commitShadow(nextSpan,candidate,true);TC.castersChanged=false;return true;
  }
  function update(elapsed, camera, target, mode, palaceDetail = false, modern = false) {
    skyUniforms.uStarAlpha.value=current.starAlpha*(modern ? .13 : 1);
    const palace = mode === 'beijing';
    const rig = mode + current.label + palaceDetail;
    if (lastRig !== rig) {
      lastRig = rig;
      const day = palace && current !== MOODS.night;
      const clear = palace && current === MOODS.noon;
      const dusk = palace && current === MOODS.sunset;
      const night = palace && current === MOODS.night;
      renderer.toneMappingExposure = clear ? 1.045 : (day ? 1.0 : 1.12);
      // Restore base mood tints before palace-detail overrides so switching modes never leaks.
      hemiLight.color.setHex(current.hemiSky);
      hemiLight.groundColor.setHex(current.hemiGround);
      fillLight.color.setHex(current.fillColor);
      // A raking sun keeps the faces of the halls legible against the courtyard.
      scene.environmentIntensity = day ? .56 : 1;
      hemiLight.intensity = current.hemiIntensity * (day ? .88 : 1);
      fillLight.intensity = current.fillIntensity * (day ? .62 : 1);
      sunLight.intensity = clear ? 3.28 : current.sunIntensity;
      sunLight.color.setHex(clear ? 0xfff3df : current.sunColor);
      if (clear) lightDirection.set(91,148,114).normalize();
      else lightDirection.set(...current.sunPos).normalize();
      const needPhoto = clear && photoSky ? 1 : 0;
      // Both desktop tiers now run the post chain, so both need the graded daylight rig.
      // Geometry/material detail still follows palaceDetail; exposure and sun do not.
      if (day && tier !== 'fast') {
        // Leave the named times of day intact. Direct sun shapes the facade,
        // indirect daylight still reads on the shaded side of red columns.
        renderer.toneMappingExposure = clear ? 1.00 : (dusk ? 1.035 : 1.025);
        scene.environmentIntensity = clear ? .42 : (dusk ? .56 : .48);
        hemiLight.intensity = clear ? .64 : (dusk ? .68 : .66);
        fillLight.intensity = clear ? .20 : (dusk ? .20 : .24);
        sunLight.intensity = clear ? 4.86 : (dusk ? 4.35 : current.sunIntensity * 1.24);
        if (clear) lightDirection.set(139,124,88).normalize();
        if (dusk) {
          sunLight.color.setHex(0xffb062);
          hemiLight.color.setHex(0xdcb896);
          hemiLight.groundColor.setHex(0xb48456);
          fillLight.color.setHex(0xb49c88);
        }
        if (tier === 'baked') {
          renderer.toneMappingExposure = clear ? 1.03 : (dusk ? 1.03 : 1.025);
          hemiLight.color.setHex(clear ? 0xd6e6ff : 0xdcb896);
          hemiLight.groundColor.setHex(clear ? 0x858896 : 0xb48456);
          fillLight.color.setHex(clear ? 0xa7c8f2 : 0xb49c88);
          hemiLight.intensity = clear ? .94 : (dusk ? .92 : .86);
          fillLight.intensity = clear ? .32 : (dusk ? .28 : .30);
          sunLight.intensity = clear ? 4.55 : (dusk ? 4.2 : current.sunIntensity * 1.18);
        }
      } else if (night && tier !== 'fast') {
        renderer.toneMappingExposure = 1.06;
        scene.environmentIntensity = .52;
        sunLight.color.setHex(0x9cbef5);
        sunLight.intensity = 1.55;
        hemiLight.color.setHex(0x28406e);
        hemiLight.groundColor.setHex(0x28201a);
        hemiLight.intensity = .82;
        fillLight.color.setHex(0xffa450);
        fillLight.intensity = .16;
      }
      if (tier !== 'fast' && !TC.mobile) {
        canal.material.uniforms.palaceWater.value = 1;
        canal.material.uniforms.distortionScale.value = .39;
      }
      skyUniforms.uDaylight.value=needPhoto;
      skyUniforms.uSunDir.value.copy(lightDirection);
      rebuildEnvMap(day);
      canal.material.uniforms.sunDirection.value.copy(lightDirection);
    }
    const distance = camera.position.distanceTo(target);
    dome.position.copy(camera.position);
    floorMesh.visible = !palace;
    const haze = palaceDetail && current !== MOODS.night
      ? .63 / Math.sqrt(1 + (distance / 650) ** 2)
      : (palace ? Math.min(.64, 208 / Math.max(1, distance)) : 1);
    scene.fog.density = current.fogDensity * haze;
    const nearCanal = Math.abs(target.x) > 300 || Math.abs(target.z) > 365;
    const close = palace && ((tier === 'fast' || TC.mobile) ? (distance < 205 && nearCanal) : distance < 2850);
    canal.visible = close;
    stillWater.visible = !close;
    canal.material.uniforms.time.value = elapsed * .28;
    skyUniforms.uTime.value = elapsed;
    for (const wu of waterUniformsList) wu.uTime.value = elapsed;
    if (sunLight.castShadow) {
      const rawSpan = palace ? THREE.MathUtils.clamp(distance * 1.1, palaceDetail ? 32 : 56, 1580) : 158;
      // [2026-12-23 全域补丁] 阴影盒 span 档位化（ultra / 高清版）：只在跨档时改变投影与 texel 网格，
      // 停走/变焦时不再每步重排阴影（跨度最多比原值大 1.35×）。低配档保持连续 span。
      let span = rawSpan;
      if (palace && tracked && (tier === 'ultra' || TC.rich)) {
        for (const s of [32,44,60,84,116,160,220,300,410,560,760,1040,1400,1580]) if (rawSpan <= s) { span = s; break; }
      }
      const step=2*span/sunLight.shadow.mapSize.x;
      candidate.set(Math.round(target.x/step)*step,palace?Math.round(target.y/step)*step:0,Math.round(target.z/step)*step);
      nextSpan=span;
      if(!tracked)commitShadow(span,candidate,palace);
      else if(!lastSpan)commitShadow(span,candidate,palace);
    }
    accentLights.forEach((a, i) => {
      const scale = mode === 'compare' ? (a.palace ? .051 : .44) : 1;
      a.light.intensity = a.strength * Math.pow(scale, a.light.decay) * (1 + .016 * Math.sin(elapsed * 4.2 + i));
    });
  }

  return { applyMood, setCompareModeVisual, update, daylightReady, updateShadow, reflection,
    reflecting:()=>canal.visible,
    shadowVolume(){
      if(!sunLight.castShadow || !renderer.shadowMap.enabled || !renderer.shadowMap.needsUpdate)return null;
      sunLight.updateMatrixWorld(true);sunLight.target.updateMatrixWorld(true);
      sunLight.shadow.updateMatrices(sunLight);
      return sunLight.shadow.getFrustum();
    },
    async primeLamps(camera){
      // Three collects lights synchronously in compile(). Never expose the night rig to a live frame.
      const lamps=accentLights.filter(a=>a.palace).map(a=>a.light);
      const visible=lamps.map(l=>l.visible);
      try{
        for(const on of [true,false]){
          if(TC.closing)break;
          for(const lamp of lamps)lamp.visible=on;
          await new Promise(done=>setTimeout(done,0));
          await renderer.compileAsync(scene,camera);
          await new Promise(done=>setTimeout(done,0));
        }
      }finally{lamps.forEach((lamp,i)=>lamp.visible=visible[i]);}
    },
    activeLamps:()=>accentLights.filter(a=>a.palace&&a.light.visible).length };
}
