import {place as placeRow,finish as finishRows} from './tc_instance_rows.js';
import * as THREE from '../vendor/three/build/three.module.js';

// GLBs for large buildings carry their own mounting coordinates, in local metres.
// The overview shares small meshes. Finer geometry is fetched only when visible.
const levels = ['far', 'medium', 'close'];
const shapeHeight = { urn: .59, tortoise: .66, pillar: .80 };
const tempObject = new THREE.Object3D();
const bounds = new THREE.Sphere();
const view = new THREE.Frustum();
const clip = new THREE.Matrix4();

function materialFor(id, source, level, quality) {
  if (quality === 'baked' && !(TC.rich && level===2)) {
    let color = source.color ? source.color.clone() : new THREE.Color(0xffffff);
    let side = (id === 'tree' || id === 'trunk') ? THREE.DoubleSide : (source.side || THREE.FrontSide);
    const map = source.map || null;
    let metal = (source.metalness || 0) > 0.3 || ['lion','urn','incense','crane','tortoise','chiwen'].includes(id);
    if (id === 'lion') { color.setHex(0xb6c9bb); metal = true; }
    else if (id === 'pillar') { color.setHex(0xf4f7ff).multiplyScalar(1.22); metal = false; }
    else if (id === 'urn' || id === 'incense') { color.setHex(0xffe5b2).multiplyScalar(id === 'urn' ? 1.42 : 1.14); metal = true; }
    else if (id === 'crane' || id === 'tortoise') { color.multiplyScalar(id === 'crane' ? 1.93 : 1.25); metal = true; }
    else if (id === 'tree') { color.setHex(0xbddebe); metal = false; side = THREE.DoubleSide; }
    else if (id === 'trunk') { color.setHex(0x8b986f); metal = false; }
    if (map) map.anisotropy = 4;
    const o = { map, color, side, alphaTest: source.alphaTest || 0, transparent: !!source.transparent, opacity: source.opacity !== undefined ? source.opacity : 1, vertexColors: !!source.vertexColors };
    if (metal) return new THREE.MeshPhongMaterial({ ...o, specular: new THREE.Color(0x4a3a1e), shininess: 26 });
    return new THREE.MeshLambertMaterial(o);
  }
  const m = source.clone();
  if (m.map) m.map.anisotropy = 4;
  m.envMapIntensity = .83;
  if (id === 'lion') {
    // The source is warm grey. Give the sculpture a patinated surface.
    m.color.setHex(0xb6c9bb);
    m.metalnessMap = null;
    m.metalness = .39;
    m.roughnessMap = null;
    m.roughness = .56;
  } else if (id === 'pillar') {
    m.color.setHex(0xf4f7ff).multiplyScalar(1.22);
  } else if (id === 'urn' || id === 'incense') {
    m.color.setHex(0xffe5b2).multiplyScalar(id === 'urn' ? 1.42 : 1.14);
    m.metalnessMap = null;
    m.metalness = .36;
    m.roughness = level === 2 ? .92 : .58;
  } else if (id === 'crane' || id === 'tortoise') {
    m.color.multiplyScalar(id === 'crane' ? 1.93 : 1.25);
    m.metalnessMap = null;
    m.metalness = .24;
  } else if (id === 'tree') {
    m.side = THREE.DoubleSide;
    m.color.setHex(0xbddebe);
    m.metalness = 0;
  } else if (id === 'trunk') {
    m.color.setHex(0x8b986f);
    m.metalness = 0;
  }
  return m;
}

// The close scans store roughness in G, but B is near zero even on
// exposed metal. Keep the measured relief and use the scan colour to
// distinguish matte oxidation from worn metal. Smaller LODs lack the map.
function bronzeFinish(id, source, level) {
  const settings = {
    urn:      [1.61, 1.24, .66, .395,.54, .83],
    incense:  [1.22,  .95, .68, .43, .56, .84],
    lion:     [ .84,  .91, .78, .47, .97, .75],
    crane:    [2.18, 1.87, 1.4, .39, .42, .78],
    tortoise: [1.26, 1.13, .86, .43, .71, .81],
  }[id];
  if (!settings) return null;
  const [r,g,b,rough,median,metal] = settings;
  const m = source.clone();
  m.color.multiply(new THREE.Color(r,g,b));
  m.envMapIntensity = 1.85;
  m.metalness = metal;
  m.roughness = rough;
  if (level === 0) return m;
  m.onBeforeCompile = shader => {
    shader.uniforms.scanRoughness = {value:median};
    shader.fragmentShader = 'uniform float scanRoughness;\n' + shader.fragmentShader
      .replace('#include <metalnessmap_fragment>', `
        #include <metalnessmap_fragment>
        // sampledDiffuseColor is linear, before material and instance tint.
        vec3 scan = sampledDiffuseColor.rgb;
        float lightness = dot(scan,vec3(.30,.56,.14));
        float cool = (scan.g-scan.r)/(scan.g+scan.r+.012);
        float cavity = 1.-smoothstep(.009,.134,lightness);
        float oxide = smoothstep(.016,.19,cool)*.70 + cavity*.19;
        float tooth = 0.;
        #ifdef USE_ROUGHNESSMAP
          tooth = texelRoughness.g-scanRoughness;
        #endif
        metalnessFactor = clamp(metalness-.74*oxide+.13*metalnessFactor,.12,.98);
        roughnessFactor = clamp(roughness+.46*tooth+.26*oxide+.048*cavity,.285,.82);
        // Scans include some baked shadow. Lift the midtones more than
        // the highlights so directional lighting does not darken them twice.
        diffuseColor.rgb *= 1.+.56*(1.-smoothstep(.02,.38,lightness));
        diffuseColor.rgb *= mix(vec3(1.),vec3(.56,1.08,1.14),oxide);
      `);
  };
  return m;
}

export function createFineAssets(group, loader, quality) {
  const root = new THREE.Group();
  root.name = 'Palace furnishings';
  group.add(root);
  const kinds = new Map();
  const meshes = new Map();
  const pending = new Map();
  const failed = new Set();
  const fast = quality === 'fast';
  const lazy = fast || quality === 'baked';
  let started = false, dirty = true, detailActive = false;
  const lastCamera = new THREE.Matrix4();
  let lastHeight = 0, lastAspect = 0, lastScale = 0, lastMode = '';
  const nearTime = new THREE.Clock();
  let stationarySince = 0, pendingDetail = false;
  const extentBox=new THREE.Box3(), worldExtent=new THREE.Box3();
  function add(id, x, y, z, size, yaw, mirror = false, height = size, pitch = 0) {
    if (!kinds.has(id)) kinds.set(id, []);
    const tree = id === 'tree' || id === 'trunk';
    const extent = Math.max(size, height * (shapeHeight[id] || 1));
    extentBox.expandByPoint(new THREE.Vector3(x-extent*3,y-extent*3,z-extent*3));
    extentBox.expandByPoint(new THREE.Vector3(x+extent*3,y+3*extent,z+extent*3));
    kinds.get(id).push({id,x,y,z,size,height,yaw,mirror,pitch,tree,extent,
      midY: y + height * (shapeHeight[id] || 1) * .5});
  }
  function register(gltf) {
    gltf.traverse(node => {
      if (!node.userData.palaceProps) return;
      for (const mount of JSON.parse(node.userData.palaceProps)) add(...mount);
    });
  }
  async function fetchLevel(id,level,silent=false) {
    const key = id + '-' + levels[level];
    if (meshes.has(key) || failed.has(key)) return;
    if (pending.has(key)) return pending.get(key);
    const work = loader.loadAsync('assets/fine/' + key + '.glb').then(({scene}) => {
      // R28：预取期间若已离开/关闭场景，不再挂载模型，避免触碰已释放的渲染器与场景。
      if (silent && TC.closing) return;
      const src = scene.children[0];
      const mat = materialFor(id,src.material,level,quality);
      const batch = new THREE.InstancedMesh(src.geometry,mat,kinds.get(id).length);
      batch.name = key;
      batch.castShadow = quality==='baked' && !TC.rich ? ['chiwen','lion','urn','incense','crane','tortoise'].includes(id) : (!fast || id !== 'tree');
      batch.receiveShadow = true;
      batch.count = 0;
      batch.visible = false;
      batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      // Mirroring the whole batch preserves face winding. No negative
      // determinant is put in an individual instancing matrix.
      let reflected = null;
      if (id === 'lion') {
        reflected = new THREE.InstancedMesh(src.geometry,mat,kinds.get(id).filter(item=>item.mirror).length);
        reflected.name = key + '-west';
        reflected.scale.x = -1;
        reflected.count = 0;
        reflected.visible = false;
        reflected.castShadow = reflected.receiveShadow = true;
        root.add(reflected);
      } else if (id === 'chiwen') {
        // Bake the west-side mirror into geometry; a negative instance/batch
        // scale is unreliable for culling in some engines.
        const mirrored = src.geometry.clone();
        mirrored.applyMatrix4(new THREE.Matrix4().makeScale(-1,1,1));
        const ix = mirrored.index;
        if (ix) {
          for (let i = 0; i < ix.array.length; i += 3) {
            const t = ix.array[i+1]; ix.array[i+1] = ix.array[i+2]; ix.array[i+2] = t;
          }
          ix.needsUpdate = true;
        }
        mirrored.computeBoundingSphere();
        reflected = new THREE.InstancedMesh(mirrored,mat,kinds.get(id).filter(item=>item.mirror).length);
        reflected.name = key + '-west';
        reflected.count = 0;
        reflected.visible = false;
        reflected.castShadow = reflected.receiveShadow = true;
        root.add(reflected);
      }
      const detail = (quality === 'ultra' || TC.rich) ? bronzeFinish(id, src.material, level) : null;
      if (detail && detailActive) {
        batch.material = detail;
        if (reflected) reflected.material = detail;
      }
      meshes.set(key,{batch,reflected,mat,detail,id,level,lastUsed:nearTime.getElapsedTime()});
      root.add(batch);
      dirty = true;
      TC.wake?.(640);if(!silent)TC.markShadowDirty?.();
    }).catch(err => {
      failed.add(key);
      console.warn('保留已加载的陈设精度', key, err);
      if (!level) throw err;
    }).finally(() => pending.delete(key));
    pending.set(key,work);
    return work;
  }
  // 低显存兼容档的按需陈设 LOD：离开机位后，未被当前视角使用的近景等级会在宽限期后释放；
  // 每种陈设的首个常驻等级、以及受保护的 tree/trunk 始终保持加载，回来时按需重载，画质不变。
  // 这里只释放该 GLB 独占的几何/材质/贴图，不触碰全场景共享的树、水面、光照或阴影资源。
  function disposeLevel(key){
    const pair=meshes.get(key);if(!pair)return;
    const geos=new Set(),mats=new Set(),texs=new Set();
    for(const mesh of pair.reflected?[pair.batch,pair.reflected]:[pair.batch]){
      if(!mesh)continue;
      mesh.removeFromParent();
      if(mesh.geometry)geos.add(mesh.geometry);
      if(mesh.material)mats.add(mesh.material);
      if(typeof mesh.dispose==='function')mesh.dispose();
    }
    for(const mat of [pair.mat,pair.detail]){
      if(!mat)continue;
      mats.add(mat);
      for(const k of ['map','normalMap','roughnessMap','metalnessMap','emissiveMap','aoMap','alphaMap','bumpMap','specularMap','lightMap']){
        const t=mat[k];if(t?.isTexture)texs.add(t);
      }
    }
    geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());texs.forEach(t=>t.dispose());
    meshes.delete(key);dirty=true;
    TC.markShadowDirty?.();TC.wake?.(640);
  }
  // The first resident LOD is not necessarily far. Chiwen and jialiang have only close.
  // Preserve tree and trunk levels in both eviction paths.
  function keepResident(pair){
    return pair.level === 0 || pair.id === 'tree' || pair.id === 'trunk' ||
      !TC.files.base['assets/fine/' + pair.id + '-far.glb'];
  }
  function sweepLevels(now,palaceDetail){
    if(!TC.hdLite)return;
    const loaded=new Map();
    for(const [key,pair] of meshes)loaded.set(pair.id,(loaded.get(pair.id)||0)+1);
    for(const [key,pair] of [...meshes]){
      const used=(pair.batch.count>0)||(pair.reflected?.count>0);
      if(used){pair.lastUsed=now;continue;}
      if(keepResident(pair))continue;
      if((loaded.get(pair.id)||0)<=1)continue;
      // 空闲阈值按秒计（nearTime 为秒）；低内存档 450ms 内未再使用的近景批次及时释放，避免连续切景堆积。
      if(now-(pair.lastUsed||now)>0.45)disposeLevel(key);
    }
  }
  async function start() {
    const queue = Array.from(kinds.keys());
    const load = async () => {
      while (queue.length) {
        const id = queue.shift();
        if(!lazy&&!TC.mobile){
          for(const [i,level] of levels.entries())if(TC.files.base['assets/fine/'+id+'-'+level+'.glb'])await fetchLevel(id,i);
          continue;
        }
        // Phones start with one coarse LOD per kind; closer levels are fetched
        // lazily only when the camera settles on a visible object (saves ~28 MB
        // of balanced scans and their textures during first load).
        for (const i of [0,1,2]) {
          if (TC.files.base['assets/fine/'+id+'-'+levels[i]+'.glb']) { await fetchLevel(id,i); break; }
        }
      }
    };
    await Promise.all([load(),load(),load()]);
    started = true;
    dirty = true;
  }
  function update(camera,mode,viewportHeight,viewMoving,palaceDetail = false) {
    if (palaceDetail !== detailActive) {
      detailActive = palaceDetail;
      for (const {batch,reflected,mat,detail} of meshes.values()) {
        if (!detail) continue;
        batch.material = detailActive ? detail : mat;
        if (reflected) reflected.material = batch.material;
      }
    }
    if (!started || !group.visible) return;
    const now = nearTime.getElapsedTime();
    const change = lastCamera.elements.some((v,i) => Math.abs(v-camera.matrixWorld.elements[i]) > .0001) ||
      lastHeight !== viewportHeight ||
      lastAspect !== camera.aspect || lastScale !== group.scale.y || lastMode !== mode;
    if (change) {
      stationarySince = now;
      lastCamera.copy(camera.matrixWorld);
      lastHeight = viewportHeight;
      lastAspect = camera.aspect;
      lastScale = group.scale.y;
      lastMode = mode;
    }
    const settle = !viewMoving && now-stationarySince > .14;
    if (!dirty && !change && !(settle && pendingDetail)) {
      if (TC.hdLite && settle) sweepLevels(now, palaceDetail);
      return;
    }
    dirty = false;
    pendingDetail = false;
    const requested = new Map();
    const scale = group.scale.y;
    const screen = viewportHeight * .5 * camera.projectionMatrix.elements[5];
    let closeTrees = 0, mediumTrees = 0;
    for (const {batch,reflected} of meshes.values()) {
      batch.count = 0;
      if (reflected) reflected.count = 0;
    }
    view.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    root.visible = !extentBox.isEmpty() && view.intersectsBox(worldExtent.copy(extentBox).applyMatrix4(group.matrixWorld));
    if(!root.visible)return;
    for (const [id,arr] of kinds) {
      for (const p of arr) {
        const stretch = p.tree || id === 'pillar' || mode !== 'beijing' ? 1 : 1 / scale;
        bounds.center.set(p.mirror ? -p.x : p.x,p.y+(p.midY-p.y)*stretch,p.z).applyMatrix4(group.matrixWorld);
        bounds.radius = .56 * p.extent * stretch * scale;
        p.distance = bounds.center.distanceTo(camera.position);
        p.onScreen = view.intersectsSphere(bounds);
      }
      if (id === 'tree') arr.sort((a,b) => a.distance - b.distance);
      for (const p of arr) {
        const px = screen * p.extent / Math.max(.1,p.distance);
        const cullPx=fast?4:TC.mobile?4:1.8,cullDist=fast||TC.mobile?160:520;
        // [2026-12-23 全域补丁] 最高画质 / 贴图模式（高清版）：陈设不再按像素大小或距离换档、也不再按 1.8 px 剔除；
        // tree/trunk 只按固定距离取近景且不限名额。手机 / 轻量 / hdLite 低显存档保持原逻辑。
        const lockLevel = !fast && !TC.mobile && !TC.hdLite && (quality === 'ultra' || TC.rich);
        if(!p.onScreen || (!lockLevel && px<cullPx&&p.distance>cullDist))continue;
        let level = 0;
        const rich = quality === 'ultra' || quality === 'baked';
        if (p.onScreen && mode === 'beijing') {
          if (lockLevel) {
            if (id === 'tree') level = p.distance < 39 ? 2 : 1;
            else if (id === 'trunk') level = p.distance < 12 ? 2 : 1;
            else level = 2;
          } else if (id === 'tree') {
            if (rich && p.distance < 39 && closeTrees++ < 2) level = 2;
            else if (p.distance < (fast ? 58 : 138) && mediumTrees++ < 10) level = 1;
          } else if (id === 'trunk') {
            if (p.distance < 12 && rich) level = 2;
            else if (p.distance < 36) level = 1;
          } else {
            if (rich && px >= (quality === 'ultra' ? 100 : 86)) level = 2;
            else if (px >= (fast ? 41 : 22)) level = 1;
          }
        }
        if(fast)level=Math.min(1,level);let key = id + '-' + levels[level];
        if ((lazy || (fast||TC.mobile)) && level && TC.files.base['assets/fine/'+key+'.glb'] && !meshes.has(key) && !pending.has(key) && !failed.has(key))
          requested.set(key,{id,level,score:Math.max(px,requested.get(key)?.score || 0)});
        while (level && !meshes.has(key)) key = id + '-' + levels[--level];
        const pair = meshes.get(key) || meshes.get(id+'-medium') || meshes.get(id+'-close');
        if (!pair) continue;
        const mesh = p.mirror ? pair.reflected : pair.batch;
        // Keep the bronze figures in their authored proportions in both views.
        // Their seats move with the terraces, and tall columns follow the gate.
        const stretch = p.tree || id === 'pillar' || mode !== 'beijing' ? 1 : 1 / scale;
        const slot=placeRow(mesh,p,stretch);
        if(slot<0)continue;
        tempObject.position.set(p.mirror ? -p.x : p.x,p.y,p.z);
        tempObject.scale.set(p.size,p.height*stretch,p.size);
        // YXZ: yaw about world Y first, then pitch about the figure's own X so a ridge
        // beast leans downhill along the hip it was measured against.
        tempObject.rotation.set(p.pitch || 0,p.yaw,0,'YXZ');
        tempObject.updateMatrix();
        if (id==='lion') {
          const gold=p.z<0;
          mesh.setColorAt(slot,gold ? new THREE.Color(3.84,1.93,.60) : new THREE.Color(1,1,1));
        }
        mesh.setMatrixAt(slot,tempObject.matrix);
      }
    }
    for (const {batch,reflected} of meshes.values()) {
      for (const mesh of reflected ? [batch,reflected] : [batch]) {
        finishRows(mesh);
      }
    }
    sweepLevels(now, palaceDetail);
    if (requested.size) {
      // 低显存兼容档逐件拉取陈设近景，避免同帧同时解析/上传多件 GLB 造成瞬时内存尖峰。
      const maxPending = TC.hdLite ? 1 : (quality==='baked'?3:2);
      for (const {id,level} of [...requested.values()].sort((a,b)=>b.score-a.score)) {
        if (!settle || pending.size >= maxPending) { pendingDetail = true; break; }
        fetchLevel(id,level);
      }
    }
  }
  // R28 P0 预热：全部近景/特写 LOD 在加载遮罩内顺序预取，不阻塞首帧后交互；全程静默，不改变几何/贴图。
  // 保存并返回同一个 Promise；发起前、挂载前、挂载后及预热前都检查 TC.closing。
  let prefetchPromise = null;
  function prefetch() {
    if (!started) return Promise.resolve();
    if (prefetchPromise) return prefetchPromise;
    prefetchPromise = (async () => {
      const queue = [];
      for (const id of kinds.keys()) {
        for (const i of [1, 2]) {
          const key = id + '-' + levels[i];
          if (TC.files.base['assets/fine/' + key + '.glb'] && !meshes.has(key) && !pending.has(key) && !failed.has(key)) queue.push([id, i, key]);
        }
      }
      let any = false;
      for (const [id, i, key] of queue) {
        if (TC.closing) return;
        try { await fetchLevel(id, i, true); if (meshes.has(key)) any = true; } catch (_) {}
        if (TC.closing) return;
      }
      if (any && !TC.closing) {
        if (TC.warmFine && !TC.closing && !TC.loadingWarmup) TC.warmFine();
        else { TC.markShadowDirty?.(); TC.wake?.(640); }
      }
    })();
    return prefetchPromise;
  }
  function status() {
    return {ready:started,pending:[...pending.keys()],failed:[...failed],waiting:pendingDetail,loaded:[...meshes.keys()],
      active:Object.fromEntries([...meshes].map(([k,{batch,reflected}])=>[k,batch.count+(reflected?.count||0)]).filter(([,n])=>n))};
  }
  // hdLite 切到现代广场/天安门机位或远景总览时，宫城近景陈设不在画面内：
  // 立即回收所有近景/中景批次及其独占几何、材质、贴图，只留首级常驻 LOD；返回宫城近景时按需重载。
  function trimNonFar(){
    if(!TC.hdLite)return 0;
    let n=0;
    for(const [key,pair] of [...meshes]){
      if(keepResident(pair))continue;
      disposeLevel(key); n++;
    }
    return n;
  }
  return {register,start,update,status,prefetch,trimNonFar};
}
