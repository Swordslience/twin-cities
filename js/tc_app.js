import {districtStream} from './tc_stream.js';
import { createPalaceCraft, openCraftView } from './tc_palace_craft.js';
import { createWillows } from './tc_willows.js';
// Each city uses its own local coordinates. Comparison fits both extents in the viewport.
import { OutputPass } from '../vendor/three/jsm/postprocessing/OutputPass.js';
import { GTAOPass } from '../vendor/three/jsm/postprocessing/GTAOPass.js';
import { createHorizon } from './tc_horizon.js';
import { mountHardware } from './tc_gate_details.js';
import { installGallery } from './tc_gallery.js';
import { createSquare } from './tc_square.js';
import { createFineAssets } from './tc_fine_assets.js';
import * as THREE from '../vendor/three/build/three.module.js';
import { OrbitControls } from '../vendor/three/jsm/controls/OrbitControls.js';
import { GLTFLoader } from '../vendor/three/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from '../vendor/three/jsm/loaders/DRACOLoader.js';
import { EffectComposer } from '../vendor/three/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/three/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/three/jsm/postprocessing/UnrealBloomPass.js';

import { WORLD_MODES, SHOTS, KAOGONGJI_CLAUSES, AI_ROLES } from '../data/twin_cities_lore.js';
import { TwinCitiesMaterialBank } from './tc_materials.js';
import { createCinemaSkyAndEnvironment, MOODS } from './tc_sky_water.js';
import { createKaogongjiOverlay, createThermalZoningOverlay, LANDMARK_PINS } from './tc_overlays.js';

// ---------- 1. QUALITY TIER ----------
const QUALITY_TIER=TC.quality, BJ=TC.bj, HIGH=QUALITY_TIER==='ultra';
THREE.DefaultLoadingManager.setURLModifier(TC.toURL);
let dirtyUntil=0,ready=false,interactive=false,painted=0,scale=1,lastDraw=0,settle=0;
let asleep=false;
function wake(ms=540){
 dirtyUntil=Math.max(dirtyUntil,performance.now()+ms);
 if(asleep&&!TC.closing){asleep=false;requestAnimationFrame(animate)}
}
TC.wake=wake;
const IS_FAST = QUALITY_TIER === 'fast';
const IS_BAKED = QUALITY_TIER === 'baked';

// ---------- 2. WEBGL2 RENDERER, SCENE, CAMERA & CONTROLS ----------
const canvas = document.getElementById('cinema-canvas');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: !IS_FAST&&!TC.mobile,
  powerPreference: IS_FAST ? 'low-power' : 'high-performance',
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = !TC.mobile&&(HIGH || IS_BAKED || (!IS_FAST&&!TC.weak));
renderer.shadowMap.type = IS_BAKED ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.32, 10500);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.maxPolarAngle = Math.PI * 0.498;
controls.minDistance = 1.6;
controls.maxDistance = 3250;

let composer, occlusion;
// 桌面端（含均衡档）保留完整后处理链；手机端不走离屏浮点多重采样 + Bloom，
// 这也是 R21 手机端的渲染路径，可避免 iOS Safari 因显存/离屏渲染崩溃重载。
if (!TC.mobile && renderer.extensions.has("EXT_color_buffer_float")) {
  const high = QUALITY_TIER === 'ultra';
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType,
    samples: Math.min(renderer.capabilities.maxSamples, high ? 4 : 2),
  });
  composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  if (high) {
    occlusion = new GTAOPass(scene, camera, 1, 1);
    occlusion.updateGtaoMaterial({ radius: 2.22, thickness: .54, samples: 14 });
    occlusion.blendIntensity = 0.64;
    // Opaque geometry contributes to AO. An override material has no access
    // to the cutout foliage atlases, so exclude their rectangular card hulls.
    const beforeAO = occlusion.overrideVisibility.bind(occlusion);
    occlusion.overrideVisibility = function() {
      beforeAO();
      for(const obj of this._visibilityCache.keys()) if(obj.material?.alphaTest>0 || obj.material?.userData?.skipThinAO) obj.visible=false;
    };
    composer.addPass(occlusion);
  }
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), high ? 0.15 : 0.10, 0.45, 1.65));
  composer.addPass(new OutputPass());
}

let mobileMotion=false;
function applyViewportScale() {
  const w = window.innerWidth, h = window.innerHeight;
  const dev = window.devicePixelRatio || 1;
  // Desktop balanced/ultra render at native resolution: no pixel-budget downscale.
  // Only the light tier and phones still get a bounded cap so weak hardware survives.
  const cap = TC.mobile ? (IS_FAST ? (mobileMotion ? 260000 : 365000) : IS_BAKED ? 1080000 : HIGH ? 640000 : 393000) : 0;
  let dpr;
  if (TC.mobile) dpr = Math.min(dev, IS_FAST ? (mobileMotion ? .85 : 1) : IS_BAKED ? 2 : HIGH ? 1.1 : 1, Math.sqrt(cap / (w * h))) * scale;
  else if (HIGH || IS_BAKED) dpr = Math.max(1, dev) * scale;
  else if (IS_FAST) dpr = Math.min(dev, Math.sqrt((TC.weak ? 392000 : 640000) / (w * h))) * scale;
  else dpr = Math.min(dev, 1.35) * scale;
  wake();
  if(TC.mobile)renderer.setDrawingBufferSize(w,h,dpr);
  else{renderer.setPixelRatio(dpr);renderer.setSize(w,h,false)}
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (composer) {
    composer.setPixelRatio(Math.min(dpr, 1.35));
    composer.setSize(w, h);
  }
}
applyViewportScale();
let phoneResize=0,userMoved=false;
let portrait=innerHeight>innerWidth;
window.addEventListener('resize',()=>{
 if(!TC.mobile){applyViewportScale();return}
 cancelAnimationFrame(phoneResize);
 phoneResize=requestAnimationFrame(()=>{
   if(TC.closing||!innerWidth||!innerHeight)return;
   applyViewportScale();
   const now=innerHeight>innerWidth;
   if(now!==portrait&&!userMoved&&currentShotId)selectShot(currentShotId,false,true);
   portrait=now
 })
});

// ---------- 3. TWO INDEPENDENT WORLD GROUPS (BEIJING & ROME!) ----------
const bjGroup = new THREE.Group();
bjGroup.name = 'ForbiddenCityWorld';
if(BJ)scene.add(bjGroup);

const rmGroup = new THREE.Group();
rmGroup.name = 'EternalRomeWorld';
rmGroup.visible = false;
if(!BJ)scene.add(rmGroup);

const matBank = new TwinCitiesMaterialBank(renderer, QUALITY_TIER);
const horizon = BJ?createHorizon(bjGroup,matBank.materials):{};
const skyEnv = createCinemaSkyAndEnvironment(renderer, scene, bjGroup, rmGroup, QUALITY_TIER);
const kaogongji = BJ?createKaogongjiOverlay(bjGroup):{root:{},update(){},setClause(){}};
const thermal = {update(){},setVisible(){}};

let currentMood = 'noon';
skyEnv.applyMood(currentMood, matBank);

// ---------- 4. STREAM ALL 14 EPIC DRACO GLBS INTO THEIR OWN WORLD GROUP ----------
// Large Draco workers keep their peak WebAssembly heap between shots.
// Stop idle workers once the last decode has settled. Retain the decoder
// source so the bundled loader can spawn another one on demand, even offline.
class SceneDecoder extends DRACOLoader {
  outstanding=0;
  releaseIdle(){
    if(this.outstanding||!Array.isArray(this.workerPool))return;
    clearTimeout(this.idleTimer);
    for(const worker of this.workerPool.splice(0))worker.terminate();
  }
  async decodeGeometry(...args){
    clearTimeout(this.idleTimer);
    this.outstanding++;
    try{return await super.decodeGeometry(...args)}
    finally{
      this.outstanding--;
      if(!this.outstanding)this.idleTimer=setTimeout(()=>this.releaseIdle(),1400);
    }
  }
}
const draco = new SceneDecoder();
draco.setWorkerLimit(TC.weak?1:2);

draco.setDecoderPath('vendor/three/jsm/libs/draco/gltf/');
const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(draco);
// On phones, decode embedded GLB images one at a time and cap them at 1024px
// before they become ImageBitmaps. The square monument alone ships 11 4K-5K
// maps (427 MB decoded RGBA); Safari kills the tab if they are decoded together.
if(TC.mobile&&gltfLoader.textureLoader?.isImageBitmapLoader){
  const cap=1024,tl=gltfLoader.textureLoader;
  let chain=Promise.resolve();
  tl.load=function(url,onLoad,onProgress,onError){
    tl.manager?.itemStart?.(url);
    const job=chain.then(async()=>{
      try{
        const res=await fetch(url,{credentials:tl.crossOrigin==='anonymous'?'same-origin':'include',headers:tl.requestHeader});
        if(!res.ok)throw Error('图片载入失败 '+res.status);
        const blob=await res.blob();
        let bmp;
        try{bmp=await createImageBitmap(blob,{premultiplyAlpha:'none',colorSpaceConversion:'none'})}
        catch(_){bmp=await createImageBitmap(blob)}
        if(Math.max(bmp.width,bmp.height)>cap){
          const s=cap/Math.max(bmp.width,bmp.height),w=Math.max(1,Math.round(bmp.width*s)),h=Math.max(1,Math.round(bmp.height*s));
          let small=null;
          try{small=await createImageBitmap(bmp,{resizeWidth:w,resizeHeight:h,resizeQuality:'high',premultiplyAlpha:'none',colorSpaceConversion:'none'})}catch(_){}
          if(!small){const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(bmp,0,0,w,h);small=c}
          bmp.close?.();bmp=small;
        }
        onLoad?.(bmp);
      }catch(e){onError?.(e)}
      finally{tl.manager?.itemEnd?.(url)}
    });
    chain=job.catch(()=>{});
  };
}
const stream=districtStream(gltfLoader,wake);
const palaceCraft = BJ ? createPalaceCraft(bjGroup, matBank, QUALITY_TIER) : {update(){}};
const gallery = installGallery(gltfLoader);
const fineAssets = BJ?createFineAssets(bjGroup, gltfLoader, QUALITY_TIER):{status:()=>({}),update(){},start:async()=>{}};

let insulaFacadeObj = null;
let isCutawayActive = true;
let showPins = true;

const initial=new URLSearchParams(location.search).get('shot');
const play=SHOTS.find(s=>s.id===initial&&s.mode===TC.city)?.id||(BJ?'fc_joint':'rm_panorama');
const romanSet=id=>id==='rm_panorama'?/./:id==='rm_colosseum'?/colosseum|trees/:id==='rm_pantheon_aqueduct'?/forum|aqueduct|trees/:id==='rm_underground'?/underground|aqueduct|insula/:/insula|domus|trees/;
const MODEL_SPECS = [
  // Present-Day Ming-Qing Forbidden City (6 Epic GLBs)
  { file: 'fc_base_moat.glb',          group: bjGroup, cast: false, recv: true },
  { file: 'fc_walls_wumen.glb',        group: bjGroup, cast: true,  recv: true },
  { file: 'fc_outer_court.glb',        group: bjGroup, cast: true,  recv: true },
  { file: 'fc_inner_jingshan.glb',     group: bjGroup, cast: true,  recv: true },
  { file: 'fc_south_zuzhe.glb',        group: bjGroup, cast: true,  recv: true },
  { file: 'fc_trees.glb',              group: bjGroup, cast: !IS_FAST && !IS_BAKED, recv: true },
  // Eternal City of Ancient Rome (8 Epic GLBs)
  { file: 'rm_colosseum_epic.glb',     group: rmGroup, cast: true,  recv: true },
  { file: 'rm_forum_arch_pantheon.glb',group: rmGroup, cast: true,  recv: true },
  { file: 'rm_aqueduct_epic.glb',      group: rmGroup, cast: true,  recv: true },
  { file: 'rm_insula_core_epic.glb',   group: rmGroup, cast: true,  recv: true },
  { file: 'rm_insula_facade_epic.glb', group: rmGroup, cast: true,  recv: true, isFacade: true },
  { file: 'rm_domus_street_epic.glb',  group: rmGroup, cast: true,  recv: true },
  { file: 'rm_underground_epic.glb',   group: rmGroup, cast: !IS_FAST, recv: true },
  { file: 'rm_trees_epic.glb',         group: rmGroup, cast: !IS_FAST, recv: true },
].filter(s=>BJ?s.group===bjGroup:s.group===rmGroup&&romanSet(play).test(s.file));

const loadStatusEl = document.getElementById('loading-status');
const loadBarEl = document.getElementById('loading-bar-fill');
const loadOverlayEl = document.getElementById('loading-overlay');

// Camera-dependent visibility applies to fittings and canopy batches only.
const gates=[], treeSectors=new Map();
function distanceLimit(o,z,reach,y=8,x=0,width=0){
 gates.push({o,x,y,z,reach,width})
}
function gateLOD(root){
 const g=root.getObjectByName('Tiananmen · present day');
 if(!g)return;
 const lowBall=new THREE.SphereGeometry(.5,6,4),lowTube=new THREE.CylinderGeometry(.5,.5,1,6);
 const lantern=new THREE.SphereGeometry(1,24,11,.0,Math.PI*2,.18,Math.PI-.36);
 g.traverse(o=>{
  if(!o.isMesh)return;
  const geo=o.geometry,faces=(geo.index?.count||geo.attributes.position.count)/3;
  if(o.isInstancedMesh&&o.count*faces>8200){
    if(o.count>1700||o.count*faces>45000)distanceLimit(o,1056,HIGH?195:116,10,0,90);
    if(geo.type==='SphereGeometry')o.userData.swap={low:lowBall,high:geo};
    else if(geo.type==='CylinderGeometry')o.userData.swap={low:lowTube,high:geo}
  }else if(geo.type==='SphereGeometry'&&faces>2000){
    o.userData.swap={low:lantern,high:geo}
  }else if(faces>8000)distanceLimit(o,1062,247,16,0,75)
 })
}
let groveMesh;
function grove(root,trees){
 // Replace over a thousand tiny batches with grouped crossed foliage at a distance.
 const leaf=new THREE.MeshBasicMaterial({map:matBank.materials.mat_bj_pine_needle.map,alphaTest:.16,side:THREE.DoubleSide,color:0xa6bc98});
 const pos=[],uv=[];
 for(let j=0;j<3;j++)for(const [x,y] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
  const a=j*2.094;pos.push((x-.5)*Math.cos(a),y,(x-.5)*Math.sin(a));uv.push(x,1-y)
 }
 const geom=new THREE.BufferGeometry();
 geom.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 geom.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geom.computeVertexNormals();
 const total=[...treeSectors.values()].reduce((n,v)=>n+v.anchors.length,0);
 groveMesh=new THREE.InstancedMesh(geom,leaf,total);
 groveMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
 groveMesh.name='Distant tree line';root.add(groveMesh)
}
const zones=new Map();
const lastLOD=new THREE.Vector3(Infinity,Infinity,Infinity);
function adjustLOD(eye){
 if(lastLOD.equals(eye)&&zones.size)return;
 lastLOD.copy(eye);
 let dirty=false;
 for(const v of treeSectors.values()){
   const useNear=HIGH||IS_BAKED&&Math.hypot(eye.x-v.x,eye.z-v.z)<(TC.mobile?250:380)||eye.y<165&&Math.hypot(eye.x-v.x,eye.z-v.z)<(HIGH?288:IS_FAST?158:204);
   if(v.detail===useNear)continue;
   dirty=true;v.detail=useNear;
   for(const batch of v.full)batch.visible=useNear
 }
 if(dirty&&groveMesh){
   let n=0;
   for(const v of treeSectors.values())if(!v.detail)for(const a of v.anchors)groveMesh.setMatrixAt(n++,a);
   groveMesh.count=n;groveMesh.visible=n!==0;groveMesh.instanceMatrix.needsUpdate=true;
   groveMesh.computeBoundingSphere()
 }
 if(squareContext){
   if(!zones.size&&ready){
     const gate=squareContext.getObjectByName('Tiananmen · present day');
     if(IS_FAST)gateLOD(squareContext);
     zones.set('gate',gate);
     for(const n of ['Guardian_w','Guardian_e']){
       const o=squareContext.getObjectByName(n);if(o)distanceLimit(o,1083,HIGH?320:155,1,n.endsWith('w')?-38:38)
     }
     squareContext.traverse(o=>{
       if(!o.isMesh)return;
       const mat=o.material?.name||'';
       const cluster=/^SQ_(Avenue|Gilded|Memorial_Trees|Zhengyang_Planting|Great_Hall|Chairman|National|Plaza_Lamps|Security|South_Precinct)/.test(o.name);
       if(cluster&&o.geometry.index)batchList.push(o);
       if(/^mat_sq_(gh_glaze|gh_col_base|d_sash|drip|gh_emblem|f_satin|door_brass|steel|petals)/.test(mat)&&o.geometry.index?.count>11000){
        o.geometry.computeBoundingBox();const box=o.geometry.boundingBox;
        const middle=box.getCenter(new THREE.Vector3()),span=box.getSize(new THREE.Vector3()).length()/2;
        if(span<280)distanceLimit(o,middle.z,(HIGH?420:240)+span,middle.y,middle.x)
       }
       if(/mat_sq_sculpt_/.test(mat))distanceLimit(o,1506,HIGH?280:190);
       if(/^mat_sq_(e_petal|e_stem|d_wreath|d_joint|d_upper)$/.test(mat))distanceLimit(o,1750,HIGH?350:219,22,0,62)
     })
   }
   for(const o of zones.get('gate')?.children||[]){
     const g=o.userData.swap;if(g)o.geometry=HIGH&&Math.abs(eye.z-1058)<160?g.high:g.low
   }
 }
 if(!IS_FAST && !IS_BAKED)return;
 for(const {o,x,y,z,reach,width} of gates){
   const dx=Math.max(0,Math.abs(eye.x-x)-width);
   o.visible=dx*dx+(eye.y-y)**2+(eye.z-z)**2<reach*reach
 }
}
// Re-index only large outdoor batches. Cell AABBs include the whole triangle, not just the centroid.
// Draw ranges are updated only when the set of visible cells changes, without cloning vertex data.
const clusters=new WeakMap(), batchList=[];
const clipper=new THREE.Frustum(),proj=new THREE.Matrix4();
function planCells(g){
 if(clusters.has(g))return clusters.get(g);
 const p=g.attributes.position,idx=g.index;
 if(!idx||idx.count<16500)return null;
 const a=idx.array,parts=new Map(),point=new THREE.Vector3(),diag=new THREE.Vector3();
 g.computeBoundingBox();g.boundingBox.getSize(diag);
 const size=diag.length()>500?56:32;
 if(Math.max(diag.x,diag.z)<size*1.7){clusters.set(g,[]);return []}
 for(let i=0;i<a.length;i+=3){
   const u=a[i],v=a[i+1],w=a[i+2];
   const x=(p.getX(u)+p.getX(v)+p.getX(w))/3,z=(p.getZ(u)+p.getZ(v)+p.getZ(w))/3;
   const k=Math.floor(x/size)*8192+Math.floor(z/size);
   if(!parts.has(k))parts.set(k,{bounds:new THREE.Box3(),arr:[],visible:true});
   const rec=parts.get(k);
   rec.arr.push(u,v,w);rec.bounds.expandByPoint(point.fromBufferAttribute(p,u));rec.bounds.expandByPoint(point.fromBufferAttribute(p,v));rec.bounds.expandByPoint(point.fromBufferAttribute(p,w));
 }
 const tiles=[...parts.values()];
 for(const t of tiles){t.arr=new a.constructor(t.arr);t.bounds.expandByScalar(1)}
 clusters.set(g,tiles);return tiles
}
let past=-1;
function cullCells(now){
 if(!TC.motion&&now-past<75&&!interactive&&now>dirtyUntil)return;past=now;
 camera.updateMatrixWorld();proj.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
 clipper.setFromProjectionMatrix(proj);
 if(!IS_FAST)return;
 for(const o of batchList){
  const g=o.geometry;if(!o.visible||!g.index||g.index.count<16500)continue;
  const cells=planCells(g);if(!cells?.length)continue;
  let changed=false;
  for(const t of cells){
   // The original architectural coordinates are already in the Beijing local frame.
   const visible=emphasize||clipper.intersectsBox(t.bounds);
   if(visible!==t.visible){t.visible=visible;changed=true}
  }
  if(!changed)continue;
  let start=0;
  for(const cell of cells)if(cell.visible){g.index.array.set(cell.arr,start);start+=cell.arr.length}
  g.setDrawRange(0,start);g.index.needsUpdate=true
 }
}

let updateWillows;
function instantiateGrove(root) {
  const trees=[];
  const models = [];
  root.traverse(node => {
    if (node.userData.placements) models.push(node);
  });
  const matrix = new THREE.Object3D();
  for (const model of models) {
    if (/^Willow[1-5]$/.test(model.name)) {
      const variant=Number(model.name.slice(-1))-1;
      for(const anchor of JSON.parse(model.userData.placements))trees.push([variant,...anchor]);
      model.removeFromParent();
      continue;
    }
    // Sector bounds permit frustum culling of the hill while viewing the outer court.
    const sectors = new Map();
    for (const [x,y,z,scale,yaw] of JSON.parse(model.userData.placements)) {
      const sx=Math.floor(x/146),sz=Math.floor(z/146),key=sx+','+sz;
      if(!treeSectors.has(key))treeSectors.set(key,{x:(sx+.5)*146,z:(sz+.5)*146,anchors:[],full:[]});
      const stand=treeSectors.get(key);
      if (!sectors.has(key)) sectors.set(key, []);
      matrix.position.set(x,y,z);
      const spread=1+.087*Math.sin(x*21.46+z*4.71);
      matrix.scale.set(scale*spread,scale*(1+.061*Math.cos(z*3.12)),scale/spread);
      matrix.rotation.y = yaw;
      matrix.updateMatrix();
      sectors.get(key).push(matrix.matrix.clone());
      if(!model.userData.parkSize){
       const size=new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
       model.userData.parkSize=[Math.max(3,size.x,size.z),Math.max(5,size.y)]
      }
      const [w,h]=model.userData.parkSize;stand.anchors.push(matrix.matrix.clone().scale(new THREE.Vector3(w*.86,h,w*.86)));
    }
    model.traverse(part => {
      if (!part.isMesh) return;
      for (const [key,transforms] of sectors.entries()) {
        const batch = new THREE.InstancedMesh(part.geometry, part.material, transforms.length);
        transforms.forEach((transform, index) => {
          batch.setMatrixAt(index, transform);
          const tone = .85 + .27 * Math.sin(transform.elements[12]*7.34 + transform.elements[14]*.56);
          batch.setColorAt(index, new THREE.Color(.60 + tone * .61, .49 + tone * .55, .56 + tone * .50));
        });
        batch.castShadow = !IS_FAST && !IS_BAKED;
        batch.receiveShadow = true;
        batch.computeBoundingSphere();
        root.add(batch);treeSectors.get(key).full.push(batch);
      }
    });
    model.removeFromParent();
  }
  grove(root,trees);updateWillows=createWillows(root,trees,matBank,IS_FAST);
}

let loadedCount = 0;
let modelLoadFailed = false;
const texturesReady = matBank.ready.then(() => true, error => {
  modelLoadFailed = true;
  if (loadStatusEl) loadStatusEl.textContent = '贴图加载失败，请刷新重试。' + error.message;
  TC.fail(error);return false;
});
MODEL_SPECS.forEach((spec) => {
  gltfLoader.load(
    `assets/models_opt/${spec.file}`,
    (gltf) => {
      const root = gltf.scene;
      const affordableShadow = spec.group === bjGroup && spec.file !== 'fc_trees.glb';
      matBank.applyToObject(root, spec.cast && (!IS_FAST || affordableShadow), spec.recv);
      if (spec.group === bjGroup) { palaceCraft.register(root); fineAssets.register(root); mountHardware(root,matBank);root.traverse(o=>{
       if(IS_FAST&&o.isMesh&&!o.isInstancedMesh&&o.geometry.index?.count>=16500&&/^(Taihe_|Inner_axis|Inner_and_outer|Gate_of_|Meridian_gate|Imperial_garden)/.test(o.name)){
          o.updateWorldMatrix(true,false);
          if(IS_FAST&&o.matrixWorld.equals(new THREE.Matrix4()))batchList.push(o)
       }
       if(!o.isInstancedMesh||!['Cast domes','Escutcheons','Ring pulls'].includes(o.name))return;
       const s=o.boundingSphere;if(!s)return;
       distanceLimit(o,s.center.z,HIGH?126:IS_FAST?48:IS_BAKED?64:72,s.center.y,s.center.x,s.radius);
     }); }
        // Keep both original meshes until their replacement is ready. Tianyi is part of the garden.
        if(spec.file==='fc_inner_jingshan.glb'){
          const pair=['E','W'].map(side=>root.getObjectByName('Tianyi_Xiezhi_'+side));
          if(pair.every(Boolean)) gltfLoader.load('assets/fine/xiezhi-medium.glb', gl=>{
            pair.forEach((old,i)=>{
              const replacement=gl.scene.clone();
              replacement.name='R16D_Tianyi_'+(i?'W':'E');
              replacement.position.set(i?-4.576:4.576,1.10,-372.44);
              replacement.traverse(p=>{if(p.isMesh){p.castShadow=p.receiveShadow=true;p.material.envMapIntensity=1.15;}});
              old.parent.add(replacement);distanceLimit(replacement,replacement.position.z,280,7,replacement.position.x);
              old.visible=false;
            });
          },undefined,err=>console.warn('Tianyi original retained',err));
        }
      if (spec.file === 'fc_trees.glb') instantiateGrove(root);
      const landscape = root.getObjectByName('Distant_Beijing');
      if (landscape) landscape.visible = currentMode !== 'compare';
      if (spec.isFacade) {
        insulaFacadeObj = root;
        insulaFacadeObj.visible = !isCutawayActive;
      }
      spec.group.add(root);
      if(spec.file==="fc_base_moat.glb" && squareContext?.visible) squareContext.userData.setAprons(true);
      loadedCount++;
      if (modelLoadFailed) return;
      const pct = Math.round((loadedCount / MODEL_SPECS.length) * (BJ?72:92));
      if (loadBarEl) loadBarEl.style.width = `${pct}%`;
      if (loadStatusEl) loadStatusEl.textContent = `已读取本章建筑  ${loadedCount}/${MODEL_SPECS.length} (${pct}%)`;
      if (loadedCount === MODEL_SPECS.length) {
        Promise.all([texturesReady, fineAssets.start(),skyEnv.daylightReady]).then(async ([ok]) => {
          if(ok){if(BJ&&!(TC.mobile&&!IS_FAST))await squareContext.userData.ready;
          // Avoid retaining decoder scratch heaps during shader compilation and texture upload.
          // The parsed models, original texture dimensions and all cache entries stay intact.
          if(BJ&&!IS_FAST){
            draco.releaseIdle();
            await new Promise(done=>setTimeout(done,0));
          }
          if(loadStatusEl)loadStatusEl.textContent='模型已就绪，正在绘制首帧…';if(loadBarEl)loadBarEl.style.width='100%';
          ready=true;wake(900);
          // Reserve the not-yet-opened study objects only AFTER the first frame is on screen,
          // so the first screen never waits for the rest of the edition (phones skip it in boot.js).
          if(!TC.mobile)setTimeout(()=>{if(!TC.closing)Promise.resolve(TC.complete?.()).catch(()=>{})},0)}
        }).catch(err => {
          console.error('陈设模型加载失败', err);
          TC.fail(err);
        });
      }
    },
    undefined,
    (err) => {
      console.error('[GLB LOAD ERR]', spec.file, err);
      modelLoadFailed = true;
      if (loadStatusEl) {
        loadStatusEl.textContent = '模型加载失败，请刷新重试。文件 ' + spec.file;
      }
    }
  );
});

// ---------- 5. CAMERA FLIGHT & AUDIO ----------
let camAnim = null;
let currentMode = 'beijing';
let currentShotId = 'fc_taihe';
let squareContext=null;
let palaceShot=false;
const outsidePalace = new Set(['fc_zuzhe', 'fc_taimiao', 'fc_shejitan', 'fc_kaogongji']);
let currentClauseId = 'all';
const PALACE_RELIEF = 1.24;
let emphasize = new URLSearchParams(location.search).get('height') === 'enhanced';
const reliefButton = document.getElementById('btn-height');

function refreshRelief() {
  const enabled = currentMode === 'beijing';
  reliefButton.hidden = !enabled;
  reliefButton.textContent = emphasize ? '立体增强' : '原始比例';
  reliefButton.setAttribute('aria-pressed', String(emphasize));
  reliefButton.title = emphasize
    ? '教学视图将纵向放大 24%，点击恢复原始比例'
    : '当前为模型原始比例，点击增强建筑高差';
  reliefButton.classList.toggle('active', emphasize);
  if (enabled) bjGroup.scale.set(1, emphasize ? PALACE_RELIEF : 1, 1);
}
reliefButton.addEventListener('click', () => {
  const before = bjGroup.scale.y;
  emphasize = !emphasize;
  refreshRelief();
  const ratio = bjGroup.scale.y / before;
  camAnim = null;
  const shot = SHOTS.find(s => s.id === currentShotId);
  const floor = shot?.floor !== undefined && controls.getDistance() < 14 ? shot.floor : null;
  if (floor === null) controls.target.y *= ratio;
  else controls.target.y += floor * (bjGroup.scale.y - before);
  const lift = floor ?? THREE.MathUtils.clamp((camera.position.y - 3) / before, 0, 44);
  camera.position.y += lift * (bjGroup.scale.y - before);
  bjGroup.updateMatrixWorld(true);
  try {
    const url = new URL(location.href);
    if (emphasize) url.searchParams.set('height','enhanced');
    else url.searchParams.set('height','original');
    history.replaceState(null, '', url);
  } catch (_) {}
});

// Keep an eye-level view possible even when the focal point is high on a roof.
function orientCamera() {
  const palace = currentMode === 'beijing';
  if (palace) controls.target.y = Math.max(0,controls.target.y);
  const slope = (controls.target.y - 1.35) / Math.max(controls.getDistance(),1.6);
  controls.maxPolarAngle = palace
    ? Math.PI / 2 + Math.asin(THREE.MathUtils.clamp(slope, -.92, .72))
    : Math.PI * .498;
  controls.update();
  if (palace && camera.position.y < 1.35) {
    camera.position.y = 1.35;
    camera.lookAt(controls.target);
  }
}

function flyTo(posArr, targetArr, duration = 1.15, instant = false) {
  if (instant) {
    camAnim = null;
    camera.position.set(...posArr);
    controls.target.set(...targetArr);
    orientCamera();
    return;
  }
  camAnim = {
    t: 0, dur: duration,
    p0: camera.position.clone(), p1: new THREE.Vector3(...posArr),
    t0: controls.target.clone(), t1: new THREE.Vector3(...targetArr),
  };
}
controls.addEventListener('start', () => { camAnim = null; });

const audioPlayer = new Audio();
let isVoiceEnabled = !TC.mobile;
let isAudioPlaying = false;
const btnAudio = document.getElementById('btn-audio');
function updateAudioBtn() {
  if (!btnAudio) return;
  btnAudio.textContent = isVoiceEnabled ? (isAudioPlaying ? '🔊 播讲中' : '🔊 豆包配音') : '🔇 已静音';
  btnAudio.classList.toggle('active', isVoiceEnabled);
}
audioPlayer.addEventListener('play', () => { isAudioPlaying = true; updateAudioBtn(); });
audioPlayer.addEventListener('pause', () => { isAudioPlaying = false; updateAudioBtn(); });
audioPlayer.addEventListener('ended', () => { isAudioPlaying = false; updateAudioBtn(); });

function playShotAudio(url) {
  if (!isVoiceEnabled || !url) {
    audioPlayer.pause();
    return;
  }
  try {
    audioPlayer.pause();
    audioPlayer.src = TC.toURL(url);
    audioPlayer.currentTime = 0;
    audioPlayer.play().catch(e=>{
      if(TC.mobile&&e.name!=='AbortError'&&isVoiceEnabled){
        isVoiceEnabled=false;updateAudioBtn();TCPhone.tip('浏览器未允许播放，请再点一次配音。')
      }
    });
  } catch (_) {}
}

// ---------- 6. HUD REFERENCES & WORLD MODE SWITCHING ----------
const modeTabsEl = document.getElementById('world-mode-tabs');
const shotStrip = document.getElementById('shot-strip');
const infoEyebrow = document.getElementById('info-eyebrow');
const infoTitle = document.getElementById('info-title');
const infoSub = document.getElementById('info-sub');
const infoBadge = document.getElementById('info-badge');
const infoQuestion = document.getElementById('info-question');

const btnKaogongji = document.getElementById('btn-kaogongji');
const btnCutaway = document.getElementById('btn-cutaway');
const btnThermal = document.getElementById('btn-thermal');
const btnPins = document.getElementById('btn-pins');
const btnMood = document.getElementById('btn-mood');
const btnQuality = document.getElementById('btn-quality');
const btnAI = document.getElementById('btn-ai');

const kgPanel = document.getElementById('kaogongji-bar');
const kgButtonsEl = document.getElementById('kg-clause-btns');
const kgGlossEl = document.getElementById('kg-gloss');
const kgCompareEl = document.getElementById('kg-compare');
const thermalLegend = document.getElementById('thermal-legend');

function setKaogongjiVisible(on) {
  kaogongji.root.visible = on;
  btnKaogongji?.classList.toggle('active', on);
  kgPanel?.classList.toggle('visible', on);
  if (on) selectKaogongjiClause(currentClauseId);
}

function setCutaway(on) {
  isCutawayActive = on;
  if (insulaFacadeObj) insulaFacadeObj.visible = !on;
  if (btnCutaway) {
    btnCutaway.textContent = on ? '🔪 公寓纵剖' : '🏢 完整外观';
    btnCutaway.classList.toggle('active', on);
  }
}

function setThermalVisible(on) {
  thermal.setVisible(on);
  btnThermal?.classList.toggle('active', on);
  thermalLegend?.classList.toggle('visible', on);
}

function setPinsVisible(on) {
  showPins = on;
  btnPins?.classList.toggle('active', on);
  const layer = document.getElementById('pins-layer');
  if (layer) layer.style.display = on ? 'block' : 'none';
}

function selectKaogongjiClause(id) {
  currentClauseId = id;
  kaogongji.setClause(id);
  const clause = KAOGONGJI_CLAUSES.find((c) => c.id === id) || KAOGONGJI_CLAUSES[0];
  if (kgGlossEl) kgGlossEl.innerHTML = `<strong>【${clause.quote}】</strong> ${clause.gloss}`;
  if (kgCompareEl) kgCompareEl.innerHTML = `<span>理想 vs 现存故宫：</span>${clause.compare} · <em>追问：${clause.question}</em>`;
  kgButtonsEl?.querySelectorAll('.kg-btn').forEach((b) => b.classList.toggle('active', b.dataset.clause === id));
}

if (kgButtonsEl) {
  KAOGONGJI_CLAUSES.forEach((c) => {
    const b = document.createElement('button');
    b.className = 'kg-btn';
    b.dataset.clause = c.id;
    b.textContent = c.quote;
    b.addEventListener('click', () => selectKaogongjiClause(c.id));
    kgButtonsEl.appendChild(b);
  });
}

const back = document.getElementById('shots-back');
const next = document.getElementById('shots-next');
function updateArrows() {
  back.disabled = shotStrip.scrollLeft <= 1;
  next.disabled = shotStrip.scrollLeft + shotStrip.clientWidth >= shotStrip.scrollWidth - 1;
}
function fitShotStrip() {
  back.hidden = next.hidden = true;
  back.hidden = next.hidden = shotStrip.scrollWidth <= shotStrip.clientWidth;
  const active = shotStrip.querySelector('.active');
  if (active) active.scrollIntoView({block:'nearest',inline:'nearest'});
  updateArrows();
}
for (const [button,dir] of [[back,-1],[next,1]]) {
  button.addEventListener('click', () => {
    shotStrip.scrollBy({left: dir * shotStrip.clientWidth * .83, behavior:'smooth'});
  });
}
window.addEventListener('resize',fitShotStrip);
shotStrip.addEventListener('scroll',updateArrows);
shotStrip.addEventListener('wheel', e => {
  if (e.ctrlKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY) || shotStrip.scrollWidth <= shotStrip.clientWidth) return;
  e.preventDefault();
  shotStrip.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 18 : 1);
}, {passive:false});

function rebuildShotStripForMode(modeId) {
  if (!shotStrip) return;
  shotStrip.innerHTML = '';
  const modeShots = SHOTS.filter((s) => s.mode === modeId);
  modeShots.forEach((s, idx) => {
    const b = document.createElement('button');
    b.className = 'shot-btn';
    b.dataset.shot = s.id;
    b.innerHTML = `<span class="shot-num">${String(idx + 1).padStart(2, '0')}</span><span>${s.label}</span>`;
    b.addEventListener('click', () => selectShot(s.id, true));
    shotStrip.appendChild(b);
  });
  fitShotStrip();
}

function switchWorldMode(modeId, targetShotId = null, triggerVoice = true, instantCam = false) {
  if (!WORLD_MODES[modeId]) return;
  if(modeId!==TC.city){goChapter(modeId,targetShotId);return}
  currentMode = modeId;
  document.body.dataset.world = modeId;

  horizon.visible = modeId === 'beijing';
  const landscape = bjGroup.getObjectByName('Distant_Beijing');
  if (landscape) landscape.visible = modeId !== 'compare';
  refreshRelief();
  controls.maxDistance = modeId === 'beijing' ? 3250 : 360;
  document.querySelector('.map-credit').hidden = modeId === 'rome';
  if (modeId === 'beijing') {
    bjGroup.visible = true;
    bjGroup.position.set(0, 0, 0);
    rmGroup.visible = false;
    skyEnv.setCompareModeVisual(false);
    if (btnKaogongji) btnKaogongji.style.display = '';
    if (btnCutaway) btnCutaway.style.display = 'none';
  } else if (modeId === 'rome') {
    bjGroup.visible = false;
    rmGroup.visible = true;
    rmGroup.position.set(0, 0, 0);
    rmGroup.scale.setScalar(1.0);
    skyEnv.setCompareModeVisual(false);
    setKaogongjiVisible(false);
    if (btnKaogongji) btnKaogongji.style.display = 'none';
    if (btnCutaway) btnCutaway.style.display = '';
  } else {
  }
  bjGroup.updateMatrixWorld(true);
  rmGroup.updateMatrixWorld(true);

  // Update Top Mode Switcher Active Tab
  modeTabsEl?.querySelectorAll('.world-tab').forEach((b) => {
    b.classList.toggle('active', b.dataset.mode === modeId);
  });

  rebuildShotStripForMode(modeId);
  const shotToLoad = targetShotId || WORLD_MODES[modeId].defaultShot;
  selectShot(shotToLoad, triggerVoice, instantCam);
}

function goChapter(mode,shot){
 if(TC.fixed&&mode!==TC.city)return;
 const page=mode==='compare'?'compare':mode,url=new URL('../'+page+'/index.html',location.href);
 if(mode==='compare'){if(shot)url.searchParams.set('shot',shot)}else url.searchParams.set('quality',QUALITY_TIER);
 location.assign(url)
}
function selectShot(shotId, triggerVoice = true, instantCam = false) {
  wake(1200);
  if(!BJ && shotId.startsWith('rm_') && shotId!==play && String(romanSet(play))!==String(romanSet(shotId))){goChapter('rome',shotId);return}

  const s = SHOTS.find((x) => x.id === shotId) || SHOTS[0];
  if (s.mode !== currentMode) {
    switchWorldMode(s.mode, s.id, triggerVoice, instantCam);
    return;
  }
  currentShotId = s.id;userMoved=false;
  if(TC.bar)TC.bar(s);
  gallery.showFor(s.id);
  palaceShot = s.mode === 'beijing' && !s.modern && !outsidePalace.has(s.id);
  if (BJ && !squareContext) {
    squareContext=createSquare(bjGroup,matBank,gltfLoader,renderer);
  }
  if (squareContext) {
    squareContext.visible=true;
    squareContext.userData.apronCount=squareContext.userData.setAprons(true);
  }
  document.body.classList.toggle('modern-context',!!s.modern);
  const caption=document.querySelector('.square-caption');
  const isSqShot = s.id==='fc_joint'||s.id === 'fc_square' || s.id.startsWith('sq_');
  if(caption)caption.textContent=isSqShot?'北京中轴 · 当代广场与故宫':'当代北京 · 天安门';
  const pos = s.pos.slice(), target = s.target.slice();
  if (s.mode === 'beijing') {
    const gain = bjGroup.scale.y - 1;
    // Follow the plinth at object distance and the architecture for wider shots.
    const closeDetail = s.floor !== undefined && Math.hypot(...pos.map((n,i)=>n-target[i])) < 14;
    target[1] += (closeDetail ? s.floor : target[1]) * gain;
    pos[1] += (s.floor ?? THREE.MathUtils.clamp(pos[1] - 3, 0, 44)) * gain;
    // A tall screen needs more stand-off to keep both sides of the main court in view.
    const wideGate = s.id === 'fc_tiananmen' || s.id === 'fc_flag';
    const fill = wideGate ? 16/9 : s.id === 'fc_zuzhe' ? 1.58 : 1.17;
    const fit = Math.min(1.8, Math.max(1, fill / camera.aspect));
    if (fit > 1 && !['fc_kaogongji','fc_craft','fc_bridge','fc_column'].includes(s.id)) {
      for (let i = 0; i < 3; i++) pos[i] = target[i] + (pos[i] - target[i]) * fit;
      pos[1] = Math.max(pos[1], 1.7);
    }
  }
  const longJump = camera.position.distanceTo(new THREE.Vector3(...pos)) > 280;
  flyTo(pos, target, longJump ? 1.9 : 1.2, instantCam);

  if (infoEyebrow) infoEyebrow.textContent = s.eyebrow;
  if (infoTitle) infoTitle.textContent = s.title;
  if (infoSub) infoSub.textContent = s.sub;
  if (infoBadge) infoBadge.textContent = s.badge;
  if (infoQuestion) infoQuestion.textContent = s.question;

  setKaogongjiVisible(!!s.autoKaogongji);
  setThermalVisible(!!s.autoThermal);
  if (s.autoCutaway !== undefined) setCutaway(s.autoCutaway);

  shotStrip?.querySelectorAll('.shot-btn').forEach((b) => b.classList.toggle('active', b.dataset.shot === s.id));
  if (triggerVoice) playShotAudio(s.audio);
  const active = shotStrip?.querySelector('.shot-btn.active');
  if (active && shotStrip.scrollWidth > shotStrip.clientWidth) {
    active.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}

// Render Top 3-World Switcher Tabs!
if (false && modeTabsEl) {
  Object.values(WORLD_MODES).forEach((m) => {
    const b = document.createElement('button');
    b.className = 'world-tab';
    b.dataset.mode = m.id;
    b.textContent = m.label;
    b.title = m.subtitle;
    b.addEventListener('click', () => switchWorldMode(m.id, null, true, false));
    modeTabsEl.appendChild(b);
  });
}

// Top Action Buttons
btnKaogongji?.addEventListener('click', () => {
  if (currentMode === 'rome' || (currentMode === 'beijing' && !kaogongji.root.visible && controls.getDistance() < 1200)) {
    switchWorldMode('beijing', 'fc_kaogongji', true);
  }
  else setKaogongjiVisible(!kaogongji.root.visible);
});
btnCutaway?.addEventListener('click', () => setCutaway(!isCutawayActive));
btnThermal?.addEventListener('click', () => {
  if (currentMode !== 'compare') switchWorldMode('compare', 'cmp_thermal', true);
  else setThermalVisible(!thermalLegend?.classList.contains('visible'));
});
btnPins?.addEventListener('click', () => setPinsVisible(!showPins));

const moodKeys = ['morning', 'noon', 'sunset', 'night'];
btnMood?.addEventListener('click', () => {
  currentMood = moodKeys[(moodKeys.indexOf(currentMood) + 1) % moodKeys.length];
  skyEnv.applyMood(currentMood, matBank);
  btnMood.textContent = `${currentMood==='night'?'☾':currentMood==='sunset'?'◒':'☀'} ${MOODS[currentMood].label}`;
});

btnAudio?.addEventListener('click', async () => {
  if(TC.mobile&&!isVoiceEnabled){
    btnAudio.disabled=true;btnAudio.textContent='正在准备配音…';
    try{await TC.enableAudio()}catch{
      TCPhone.tip('配音暂不可用，三维场景可继续浏览。');updateAudioBtn();return
    }finally{btnAudio.disabled=false}
  }
  isVoiceEnabled = !isVoiceEnabled;
  if (!isVoiceEnabled) audioPlayer.pause();
  else {
    const cur = SHOTS.find((x) => x.id === currentShotId);
    if (cur) playShotAudio(cur.audio);
  }
  updateAudioBtn();
});

const tierLabels = { baked: '🖼 贴图模式', ultra: '🏔 最高画质', balanced: '⚖ 均衡模式', fast: '⚡ 轻量模式' };
const tierShort = { baked: '贴图模式', ultra: '最高画质', balanced: '均衡模式', fast: '轻量模式' };
const tierOrder = ['ultra', 'baked', 'balanced', 'fast'];
if (btnQuality) {
  btnQuality.textContent = tierLabels[QUALITY_TIER];
  btnQuality.title = `当前：${tierShort[QUALITY_TIER]}。点击切换下一档画质`;
  btnQuality.addEventListener('click', () => {
    if(TC.fixed)return;
    const choices=tierOrder.filter(t=>TC.choices().includes(t));
    if(choices.length<=1){btnQuality.textContent='离线 · '+tierLabels[QUALITY_TIER];return}
    const next=choices[(choices.indexOf(QUALITY_TIER)+1)%choices.length];
    const url = new URL(window.location.href);
    url.searchParams.set('quality', next);
    url.searchParams.set('shot', currentShotId);
    window.location.href = url.toString();
  });
}

// ---------- 7. WORLD-TRANSFORMED 3D LANDMARK PINS ----------
const pinsLayer = document.getElementById('pins-layer');
const pinNodes = [];
if (pinsLayer) {
  LANDMARK_PINS.forEach((p) => {
    const el = document.createElement('button');
    el.className = `landmark-pin pin-${p.city}`;
    el.innerHTML = `<span class="pin-dot"></span><span class="pin-txt">${p.label}</span>`;
    el.addEventListener('click', () => selectShot(p.shot, true));
    pinsLayer.appendChild(el);
    pinNodes.push({ data: p, el, localPos: new THREE.Vector3(...p.pos) });
  });
}

const localEye = new THREE.Vector3();
// Coarse bounds in local metres are sufficient for screening landmark labels.
// Intersecting the complete architectural meshes on every frame would be costly.
const screens = [
  [0,1043,118,36,13],[0,1043,64,25,31],[0,858,118,36,13],[0,858,64,25,30],
  [0,470,162,30,12],[0,470,62,25,35],[-72,520,18,88,20],[72,520,18,88,20],
  [0,306,55,24,22],[0,92,66,38,33],[0,27,25,25,26],[0,-32,49,26,28],
  [0,-124,31,14,15],[0,-226,48,26,22],[0,-295,46,20,18],[0,-468,42,18,29],
  [213,734,68,30,30],[-219,691,40,23,16],[0,-756,174,112,37]
].map(([x,z,w,d,h]) => new THREE.Box3(
  new THREE.Vector3(x-w/2,0,z-d/2), new THREE.Vector3(x+w/2,h,z+d/2)
));
const sightline = new THREE.Ray();
const hitPoint = new THREE.Vector3();
function screened(point) {
  sightline.origin.copy(localEye);
  sightline.direction.subVectors(point,localEye);
  const limit = sightline.direction.length() - 1;
  sightline.direction.normalize();
  return screens.some(box => !box.containsPoint(localEye) &&
    sightline.intersectBox(box,hitPoint) && hitPoint.distanceTo(localEye) < limit);
}

const tmpWorld = new THREE.Vector3();
const tmpPosW = new THREE.Vector3();
function updatePins() {
  if (!showPins) return;
  const w = window.innerWidth, h = window.innerHeight;
  const palace = currentMode === 'beijing';
  const eyeDistance = controls.getDistance();
  const broad = palace && eyeDistance > 770;
  const candidates = [];
  if(TC.mobile&&TC.motion){
    if(!TC.pinsSleeping){document.getElementById('pins-layer').style.visibility='hidden';TC.pinsSleeping=true}
    return;
  }
  if(TC.pinsSleeping){document.getElementById('pins-layer').style.visibility='';TC.pinsSleeping=false}
  camera.updateMatrixWorld();
  for (const pn of pinNodes) {
    const {city, id, shot} = pn.data;
    const isSqPin = shot === 'fc_square' || shot.startsWith('sq_');
    const inSqView = currentShotId === 'fc_square' || currentShotId.startsWith('sq_');
    if (isSqPin && !inSqView && !broad) continue;
    if (inSqView && !isSqPin && !broad && id !== 'p_tiananmen') continue;
    const group = city === 'bj' ? bjGroup : rmGroup;
    if (!group.visible || (currentMode === 'compare' && !['p_taihedian','p_wumen','p_houshi','p_colosseum','p_pantheon','p_insula'].includes(id))) continue;
    tmpPosW.copy(pn.localPos).applyMatrix4(group.matrixWorld);
    const dist = camera.position.distanceTo(tmpPosW);
    if (palace && (dist > eyeDistance * 1.52 + 29 || screened(pn.localPos))) continue;
    if (palace && id === 'p_shejitan' && dist < 155) continue;
    if (broad && ['p_zhonghe','p_baohe','p_jinshui','p_yuhua','p_houshi'].includes(id)) continue;
    tmpWorld.copy(tmpPosW).project(camera);
    if (Math.abs(tmpWorld.z) > 1) continue;
    const x = (tmpWorld.x + 1) * w/2;
    const y = (1 - tmpWorld.y) * h/2 - (palace ? 37 : 0);
    if (x < 76 || x > w - 76 || y < (w < 1210 ? 123 : 83) || y > h - 107 ||
        (x < 414 && y > h - (storyCardEl.classList.contains('collapsed') ? 174 : 385)) ||
        (x > w - 455 && y > h - 345 && (kaogongji.root.visible || thermalLegend.classList.contains('visible')))) continue;
    const paired = currentShotId === 'fc_zuzhe' && ['p_taimiao','p_shejitan'].includes(id);
    candidates.push({pn, x, y, dist, focus: shot === currentShotId || paired});
  }
  candidates.sort((a,b) => b.focus-a.focus || a.dist-b.dist);
  const placed = [];
  const limit = palace ? (broad ? 6 : eyeDistance < 212 ? 1 : eyeDistance < 420 ? 3 : 4) : 10;
  for (const c of candidates) {
    if (placed.length >= limit) break;
    if (placed.some(p => Math.abs(c.x-p.x) < 136 && Math.abs(c.y-p.y) < (palace ? 104 : 34))) continue;
    placed.push(c);
    c.pn.el.style.transform = `translate(-50%, -50%) translate3d(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px, 0)`;
  }
  for (const pn of pinNodes) {
    const visible = placed.some(p => p.pn === pn);
    pn.el.style.opacity = visible ? '1' : '0';
    pn.el.style.pointerEvents = visible ? 'auto' : 'none';
    pn.el.tabIndex = visible ? 0 : -1;
  }
}

// ---------- 8. 3-PERSONA AI PEDAGOGY DRAWER ----------
const aiDrawer = document.getElementById('ai-drawer');
const aiRoleTabs = document.getElementById('ai-role-tabs');
const aiChatLog = document.getElementById('ai-chat-log');
const aiQuickEl = document.getElementById('ai-quick-chips');
const aiInput = document.getElementById('ai-input');
const aiSendBtn = document.getElementById('ai-send');
const aiCloseBtn = document.getElementById('ai-close');
let activeRole = 'artisan';

btnAI?.addEventListener('click', () => {
  const open = aiDrawer.classList.toggle('open');
  btnAI.classList.toggle('active', open);
});
aiCloseBtn?.addEventListener('click', () => {
  aiDrawer.classList.remove('open');
  btnAI?.classList.remove('active');
});

function appendBubble(who, text, tag = '') {
  const div = document.createElement('div');
  div.className = `ai-msg ${who}`;
  div.innerHTML = `${tag ? `<div class="ai-msg-tag">${tag}</div>` : ''}<div>${text}</div>`;
  if(who==="user"){div.replaceChildren();div.textContent=text}
  aiChatLog.appendChild(div);
  aiChatLog.scrollTop = aiChatLog.scrollHeight;
  return div;
}

function switchAIRole(roleId) {
  activeRole = roleId;
  const r = AI_ROLES[roleId];
  aiRoleTabs.querySelectorAll('.ai-role-tab').forEach((b) => b.classList.toggle('active', b.dataset.role === roleId));
  aiChatLog.innerHTML = '';
  appendBubble('bot', r.greeting, `${r.avatar} ${r.name} · ${r.badge}`);
  aiQuickEl.innerHTML = '';
  r.quickQuestions.forEach((q) => {
    const chip = document.createElement('button');
    chip.className = 'ai-chip';
    chip.textContent = q;
    chip.addEventListener('click', () => askAI(q));
    aiQuickEl.appendChild(chip);
  });
}

Object.values(AI_ROLES).forEach((r) => {
  const b = document.createElement('button');
  b.className = 'ai-role-tab';
  b.dataset.role = r.id;
  b.textContent = `${r.avatar} ${r.name.split('·')[1].trim()}`;
  b.addEventListener('click', () => switchAIRole(r.id));
  aiRoleTabs?.appendChild(b);
});
switchAIRole('artisan');

function matchOfflineFallback(roleId, q) {
  const r = AI_ROLES[roleId];
  for (const item of r.fallbacks) {
    if (item.keys.some((k) => q.includes(k))) return item.reply;
  }
  return r.fallbacks[0].reply;
}

async function askAI(question) {
  const q = question.trim();
  if (!q) return;
  appendBubble('user', q);
  if (aiInput) aiInput.value = '';
  const r = AI_ROLES[activeRole];
  const pending = appendBubble('bot', '正在结合史料与3D实景思考解答…', `${r.avatar} ${r.name}`);

  const reply=matchOfflineFallback(activeRole,q),isLive=false;
  pending.innerHTML = `<div class="ai-msg-tag">${r.avatar} ${r.name} · ${isLive ? 'DeepSeek 实时连线' : '精选离线史料库'}</div><div>${reply}</div>`;
  aiChatLog.scrollTop = aiChatLog.scrollHeight;

}

aiSendBtn?.addEventListener('click', () => askAI(aiInput.value));
aiInput?.addEventListener('keydown', (e) => { if (e.key === 'Enter') askAI(aiInput.value); });

// Story Card 1-Click Collapse Toggle for Pure Fullscreen Classroom IMAX Mode
const storyCardEl = document.querySelector('.story-card');
const storyToggleBtn = document.getElementById('story-toggle');
storyToggleBtn?.addEventListener('click', () => {
  const collapsed = storyCardEl.classList.toggle('collapsed');
  storyToggleBtn.textContent = collapsed ? '▴ 展开讲解卡' : '▾ 收起';
});

// Presentation view preserves the scene, active camera and attribution.
function cleanView(on) {
  document.body.classList.toggle('view-only',on);
  document.getElementById('show-panels').hidden=!on;
}
document.getElementById('hide-panels').addEventListener('click',()=>cleanView(true));
document.getElementById('show-panels').addEventListener('click',()=>cleanView(false));

const btnFullscreen = document.getElementById('btn-fullscreen');
function syncFullscreenBtn() {
  const isFs = TC.mobile?TCPhone.active():!!(document.fullscreenElement || document.webkitFullscreenElement);
  document.body.classList.toggle('is-fullscreen', isFs);
  if (btnFullscreen) {
    btnFullscreen.textContent = isFs ? '✕ 退出全屏' : TC.mobile?'全屏横屏':'⛶ 全屏';
    btnFullscreen.classList.toggle('active', isFs);
  }
  applyViewportScale();
}
function toggleFullscreen() {
  if(TC.mobile){TCPhone.toggle();return}
  const isFs = TC.mobile?TCPhone.active():!!(document.fullscreenElement || document.webkitFullscreenElement);
  if (!isFs) {
    const el = document.documentElement;
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (req) Promise.resolve(req.call(el)).catch(() => {});
  } else {
    const ex = document.exitFullscreen || document.webkitExitFullscreen;
    if (ex) Promise.resolve(ex.call(document)).catch(() => {});
  }
}
btnFullscreen?.addEventListener('click', toggleFullscreen);
document.addEventListener('fullscreenchange', syncFullscreenBtn);
document.addEventListener('webkitfullscreenchange', syncFullscreenBtn);

window.addEventListener('keydown',event=>{
  if(gallery.open()) return;
  if (event.key==='Escape') cleanView(false);
  if (event.code==='KeyH' && !event.ctrlKey && !event.altKey && !event.metaKey &&
    !event.target.matches('textarea,input,[contenteditable]')) cleanView(!document.body.classList.contains('view-only'));
  if (event.code==='KeyF' && !event.ctrlKey && !event.altKey && !event.metaKey &&
    !event.target.matches('textarea,input,[contenteditable]')) toggleFullscreen();
});

// Open on the main terrace. Deep links can select any other shot.
const requestedShot = new URLSearchParams(window.location.search).get('shot');
const opening = SHOTS.find(shot=>shot.id===play);
switchWorldMode(opening.mode, opening.id, false, true);
if (!emphasize) openCraftView(new URLSearchParams(location.search).get('detail'), opening.id, flyTo);
if (TC.mobile||opening.id==='fc_joint'||opening.id==='rm_panorama'||opening.id === 'fc_taihe' || (requestedShot && opening.id === requestedShot)) {
  storyCardEl?.classList.add('collapsed');
  if (storyToggleBtn) storyToggleBtn.textContent = '▴ 展开讲解卡';
  if (requestedShot && opening.id!=='fc_joint'&& opening.id!=='fc_square' && !opening.id.startsWith('sq_')) setPinsVisible(false);
}
updateAudioBtn();

window.__TWIN_CITIES__ = {
  fineStatus: fineAssets.status,
  switchMode: (m) => switchWorldMode(m, null, false, false),
  selectShot: (id, instant = false) => selectShot(id, false, instant),
  setCam: (pos, target) => flyTo(pos, target, 0.0, true),
  setMood: (m) => { currentMood = m; skyEnv.applyMood(m, matBank); if (btnMood) btnMood.textContent = `${m==='night'?'☾':m==='sunset'?'◒':'☀'} ${MOODS[m].label}`; },
  setKaogongji: setKaogongjiVisible,
  selectClause: selectKaogongjiClause,
  setCutaway,
  setThermal: setThermalVisible,
  setPins: setPinsVisible,
  getSquareReady: () => squareContext?.userData?.ready || Promise.resolve(null),
  tier: QUALITY_TIER,
  baked: IS_BAKED,
  markShadowDirty: ()=>{TC.shadowDirty=true;wake(240)},
};

// ---------- 9. ANIMATION LOOP + LIVE FPS METER ----------
const clock = new THREE.Clock();
let fpsFrames = 0, fpsAccum = 0;
const fpsBadge = document.getElementById('fps-badge');

TC.nextSun=0;
let droppedAt=0,slowCount=0,checkFrom=0,slowMs=0;
function adapt(delta,now){
 if(HIGH||IS_BAKED||(!IS_FAST&&!TC.mobile))return;
 if(!TC.motion || delta>1100 || !ready){slowMs=0;slowCount=0;return}
 slowMs+=delta;slowCount++;
 if(slowMs<(TC.mobile?960:2100))return;
 const rate=1000*slowCount/slowMs;slowCount=0;slowMs=0;
 if(rate<(TC.mobile?26:22) && scale>.68){scale=Math.max(.64,scale*.79);applyViewportScale();droppedAt=now}
 // Never change tiers on its own: the chosen tier is the floor for render resolution only.
}
controls.addEventListener('start',()=>{interactive=true;userMoved=true;wake()});
controls.addEventListener('change',()=>{wake(350);settle=performance.now()+114});
controls.addEventListener('end',()=>{interactive=false;wake(640)});
for(const type of ['pointerdown','keydown','wheel','click','visibilitychange'])document.addEventListener(type,()=>wake(820),{passive:true});
const stage=window.__TWIN_CITIES__;
for(const k of ['setCam','setMood','selectShot','setPins','setCutaway','setKaogongji']){
 const original=stage[k];stage[k]=(...a)=>{wake(820);return original(...a)}
}
stage.inspect=()=>({ready,city:currentMode,shot:currentShotId,cam:camera.position.toArray(),target:controls.target.toArray(),
   mode:currentMood,drawn:painted,motion:TC.motion,scale,simultaneous:BJ&&!!squareContext?.visible&&bjGroup.visible,
   roots:scene.children.filter(n=>n===bjGroup||n===rmGroup).map(n=>n.name),
   width:canvas.width,height:canvas.height,pixelRatio:renderer.getPixelRatio(),aa:renderer.getContext().getContextAttributes()?.antialias,shadow:renderer.shadowMap.enabled,programs:renderer.info.programs?.length||0,render:{...renderer.info.render},mem:{...renderer.info.memory},gl:renderer.getContext().getError(),mobile:!!TC.mobile,asleep,
   stream:stream.status(),network:TC.status(),models:MODEL_SPECS.map(m=>m.file),
   sockets:BJ&&squareContext?Object.fromEntries(Object.entries(squareContext.userData.sockets).map(([n,v])=>[n,v.getWorldPosition(new THREE.Vector3()).toArray()])):{}
});
stage.list=SHOTS.filter(s=>s.mode===TC.city).map(s=>({id:s.id,label:s.label,title:s.title}));
window.addEventListener('pagehide',ev=>{
 audioPlayer.pause();TC.closing=true;
 stream.stop();draco.dispose();composer?.dispose();controls.dispose();renderer.dispose();if(renderer.getContext().isContextLost()===false)renderer.forceContextLoss()
});
window.addEventListener('pageshow',e=>{if(e.persisted && TC.closing)location.reload()});
const menu=document.getElementById('catalog');
const groups=BJ?[
 ['广场与城门',s=>s.modern||s.id.startsWith('sq_')],
 ['中轴与宫殿',s=>!s.modern&&!s.id.startsWith('sq_')&&!/garden|craft|lion|crane|urn|incense|willow|column|rockery|qinan|corner|bridge|zuzhe|shejitan|taimiao|kaogongji|beast|xianren/.test(s.id)],
 ['礼制与坛庙',s=>!s.modern&&/zuzhe|taimiao|shejitan|kaogongji/.test(s.id)],
 ['太和殿细部',s=>/^fc_(beasts|xianren|beastdragon|beastlion)$/.test(s.id)],
 ['园林与陈设',s=>true]
]:[['古罗马总览',s=>s.id==='rm_panorama'],['公共建筑',s=>/colosseum|pantheon/.test(s.id)],['住宅与市政',s=>true]];
const all=stage.list,entries=groups.map(()=>[]);
for(const s of SHOTS.filter(x=>x.mode===TC.city)){
 const i=groups.findIndex(g=>g[1](s));entries[i].push(s);
}
let selected=0;
function list(i){
 selected=i;menu.querySelector('.sections').innerHTML='';
 groups.forEach(([name],j)=>{
  if(!entries[j].length)return;
  const b=document.createElement('button');b.textContent=name;b.classList.toggle('current',i===j);b.onclick=()=>list(j);menu.querySelector('.sections').append(b)
 });
 const grid=menu.querySelector('.locations');grid.replaceChildren();
 for(const s of entries[i]){
  const b=document.createElement('button');b.classList.toggle('here',s.id===currentShotId);
  const number=document.createElement('small');number.textContent=String(all.findIndex(x=>x.id===s.id)+1).padStart(2,'0');
  b.append(number,s.label);b.onclick=()=>{menu.close();selectShot(s.id,true)};grid.append(b)
 }
}
const $id=id=>document.getElementById(id);
TC.bar=s=>{
  selected=entries.findIndex(g=>g.some(t=>t.id===s.id));$id('show-views').textContent=s.label;
  $id('section-name').textContent=groups[selected][0];$id('view-index').textContent=(1+all.findIndex(x=>x.id===s.id))+' / '+all.length;
};
TC.bar(opening);
$id('show-views').onclick=$id('section-name').onclick=()=>{list(selected);menu.showModal()};
for(const [id,d] of [['view-prev',-1],['view-next',1]])$id(id).onclick=()=>selectShot(all[(all.findIndex(x=>x.id===currentShotId)+d+all.length)%all.length].id,true);
$id('catalog-close').onclick=()=>menu.close();
menu.addEventListener('click',e=>{if(e.target===menu)menu.close()});
const tools=$id('tools-toggle');tools.onclick=()=>{const on=document.body.classList.toggle('tools-open');tools.setAttribute('aria-expanded',String(on))};
document.querySelector('.top-actions').addEventListener('click',()=>document.body.classList.remove('tools-open'));
$id('chapter-cover').href='../index.html?city='+TC.city;
$id('atlas-button').onclick=()=>location.assign('../atlas/index.html?city='+TC.city+'&shot='+currentShotId+'&quality='+TC.quality);
$id('btn-thermal').textContent='双城对读';$id('btn-thermal').title='打开轻量对读页';
$id('btn-quality').textContent=({baked:'🧱 均衡模式（贴图版）',fast:'⚡ 轻量模式',balanced:'⚖ 均衡模式',ultra:'🏔 最高画质'})[QUALITY_TIER];
if(TC.fixed){
  for(const id of ['btn-quality','btn-thermal','btn-pano'])$id(id).style.setProperty('display','none','important');
  $id('chapter-cover').href='../atlas/index.html?city='+TC.city+'&quality='+TC.quality;
  $id('chapter-cover').textContent='‹ 本章图览';
}
if(!BJ){$id('btn-pano').hidden=true;$id('btn-pano').style.display='none'}
if(TC.weak&&!IS_FAST&&!IS_BAKED)$id('fps-badge').title='根据动作帧率调整屏幕分辨率';



const towerFlags = new THREE.Box3(new THREE.Vector3(-69,9,1042),new THREE.Vector3(69,38,1069));
const plazaFlag = new THREE.Box3(new THREE.Vector3(-14,17,1199),new THREE.Vector3(13,43,1228));
let lastGateMood='',lastGateTime=-1,lastBeds,gateInFrame=false;
function gateTick(time,eye){
 const beds=eye.y<115&&Math.abs(eye.z-1100)<390;
 const visible=beds&&(emphasize||clipper.intersectsBox(towerFlags)||clipper.intersectsBox(plazaFlag));
 const cadence=TC.mobile?1/11:HIGH?1/48:IS_BAKED?1/8:TC.weak||IS_FAST?1/13:1/25;
 // Propagate lighting and planting transitions even outside the camera frustum.
 if(lastGateMood!==currentMood||lastBeds!==beds||visible&&(!gateInFrame||time-lastGateTime>=cadence)){
   squareContext.userData.updateGate(time,currentMood,eye);lastGateTime=time;
   lastGateMood=currentMood;lastBeds=beds;
 }
 gateInFrame=visible;
}
function animate() {
  if(TC.mobile&&TC.closing)return;
  if(TC.mobile&&ready&&(document.hidden||(!gateInFrame&&!interactive&&!camAnim&&!TC.motion&&painted>1&&performance.now()>dirtyUntil))){
    asleep=true;return
  }
  requestAnimationFrame(animate);
  const now=performance.now();
  const idle=!camAnim&&!interactive&&now>dirtyUntil&&(!TC.mobile||(!TC.motion&&painted>1));
  const idleGap=HIGH?180:IS_BAKED?1600:TC.weak?720:360;
  if(document.hidden||(!ready&&now-lastDraw<240)||idle&&(gateInFrame?now-lastDraw<(HIGH?34:IS_BAKED?160:TC.weak||IS_FAST?90:48):IS_FAST||now-lastDraw<idleGap))return;
  const frameGap=now-lastDraw;lastDraw=now;
  TC.motion=!!camAnim||interactive||now<settle;
  if(!ready)return;
  // Restore fine lettering after a drag without paying for the larger buffer in motion.
  if(TC.mobile&&IS_FAST&&TC.motion!==mobileMotion){
    mobileMotion=TC.motion;
    applyViewportScale();
  }
  stream.update(camera.position,TC.motion,ready);
  const frameTime = clock.getDelta();
  const dt = Math.min(frameTime, 0.25);
  const elapsed = clock.elapsedTime;

  if (camAnim) {
    camAnim.t += dt;
    const u = Math.min(1.0, camAnim.t / camAnim.dur);
    const ease = u * u * (3 - 2 * u);
    camera.position.lerpVectors(camAnim.p0, camAnim.p1, ease);
    const distance = camAnim.p0.distanceTo(camAnim.p1);
    if (distance > 8 && currentMode === 'beijing') {
      const clearance = Math.min(150, distance * .19);
      camera.position.y += Math.sin(Math.PI * ease) * clearance;
    } else if (distance > 100) camera.position.y += Math.sin(Math.PI * ease) * Math.min(310, distance * .21);
    controls.target.lerpVectors(camAnim.t0, camAnim.t1, ease);
    if (u >= 1.0) camAnim = null;
  }
  orientCamera();

  // Increase depth precision over distant courts, then recover the close-up clipping range.
  const near = currentMode === 'beijing' ? THREE.MathUtils.clamp(controls.getDistance() * .017, .12, 48) : .38;
  if (camera.near !== near) {
    camera.near = near;
    camera.updateProjectionMatrix();
  }
  localEye.copy(camera.position);
  localEye.y /= bjGroup.scale.y;

  if(BJ){updateWillows?.(elapsed,localEye);adjustLOD(localEye);cullCells(now);if(squareContext?.visible)gateTick(elapsed,localEye)}
  const palaceDetail = (QUALITY_TIER === 'ultra' || IS_BAKED) && currentMode === 'beijing' && palaceShot;
  matBank.setPalaceDetail(palaceDetail);
  matBank.updateTileRows(localEye, palaceDetail && composer ? composer.readBuffer.height : canvas.height, currentMode === 'beijing');
  skyEnv.update(elapsed, camera, controls.target, currentMode, palaceDetail, !palaceShot);
  camera.updateMatrixWorld();
  palaceCraft.update(camera, currentMode === "beijing" && palaceShot);
  fineAssets.update(camera, currentMode, canvas.height, !!camAnim, palaceDetail);
  if (occlusion) {
    const d = controls.getDistance();
    // Use short reach on carvings, wider reach across a court. Fade the pass
    // before switching it off so an aerial move cannot pop the whole image.
    const reach = palaceDetail ? 0.58 + 6.9 * d / (d + 135) : 2.22;
    const fade = palaceDetail ? THREE.MathUtils.smoothstep(d, 390, 740) : 0;
    occlusion.enabled = !TC.motion && currentMode === 'beijing' && d < (palaceDetail ? 740 : 385);
    occlusion.blendIntensity = palaceDetail ? .90 * (1 - fade) : .64;
    occlusion.updateGtaoMaterial({ radius: reach, thickness: palaceDetail ? .32 * reach : .54 });
  }
  kaogongji.update(elapsed);
  thermal.update(elapsed);
  updatePins();

  if(renderer.shadowMap.enabled&&!IS_BAKED&&(now>TC.nextSun||TC.sunKey!==currentMood||TC.sunFrame!==dirtyUntil)){
     renderer.shadowMap.needsUpdate=true;TC.nextSun=now+1800;TC.sunFrame=dirtyUntil;TC.sunKey=currentMood
  }
  if(IS_BAKED && TC.shadowDirty){TC.shadowDirty=false;renderer.shadowMap.needsUpdate=true}
  renderer.info.autoReset=false;renderer.info.reset();
  if (composer) composer.render();
  else renderer.render(scene, camera);

  if(++painted===1)TC.firstFrame();
  adapt(frameGap,now);
  fpsFrames++;
  fpsAccum += Math.min(frameTime,.15);
  if (fpsAccum >= 0.6) {
    if (fpsBadge&&!idle&&TC.motion) fpsBadge.textContent = `${Math.round(fpsFrames / fpsAccum)} FPS · ${tierShort[QUALITY_TIER]||QUALITY_TIER.toUpperCase()}`;
    fpsFrames = 0; fpsAccum = 0;
  }
}
animate();




