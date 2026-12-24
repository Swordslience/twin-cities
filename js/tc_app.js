import './tc_diag.js';
import {createGrove} from './tc_grove.js';
import {districtStream} from './tc_stream.js';
import { createPalaceCraft, openCraftView } from './tc_palace_craft.js';
import { createWillows } from './tc_willows.js';
// Each city uses its own local coordinates. Comparison fits both extents in the viewport.
import { OutputPass } from '../vendor/three/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from '../vendor/three/jsm/postprocessing/ShaderPass.js';
import { FXAAShader } from '../vendor/three/jsm/shaders/FXAAShader.js';
import { GTAOPass } from '../vendor/three/jsm/postprocessing/GTAOPass.js';
import { createHorizon } from './tc_horizon.js';
import { mountHardware } from './tc_gate_details.js';
import { installGallery } from './tc_gallery.js';
import { createSquare } from './tc_square.js';
import { createFineAssets } from './tc_fine_assets.js';
import { applyVisualPatches, scheduleVisualPatches } from './tc_patches.js';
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
// 贴图高清档的着色器链接和 18 机位预热可能持续十几秒；主动让出主线程，避免浏览器判定“页面无响应”。
const yieldMain=()=>new Promise(done=>setTimeout(done,0));
TC.wake=wake;
TC.markShadowDirty=()=>{TC.shadowDirty=true;wake(240)};
const stats29={shadows:0,mirror:0,skip:0,upload:0,batches:0,prewarm:0};
TC.renderStats=stats29;
const IS_FAST = QUALITY_TIER === 'fast';
const IS_BAKED = QUALITY_TIER === 'baked';
const IS_BALANCED = QUALITY_TIER === 'balanced';
const IS_BALANCED_DESKTOP = IS_BALANCED && !TC.mobile;
// 取证检查点（?diag=1 才真正写盘；未启用时是一次空函数调用）
const DM=(s,x)=>{try{window.TCDiag&&window.TCDiag.mark(s,x)}catch(_){}};
DM('app',{q:QUALITY_TIER,mobile:!!TC.mobile,hdLite:!!TC.hdLite,tex:TC.texCap||0});

// ---------- 2. WEBGL2 RENDERER, SCENE, CAMERA & CONTROLS ----------
const canvas = document.getElementById('cinema-canvas');
function createWebGLRenderer(){
  try{
    return new THREE.WebGLRenderer({
      canvas,
      antialias: !IS_FAST&&!TC.mobile&&!TC.hdLite,
      powerPreference: IS_FAST ? 'low-power' : 'high-performance',
    });
  }catch(err){
    // 部分安卓 WebView / 微信内置浏览器对 powerPreference 或高性能上下文分配较严，降级参数重试一次。
    console.warn('WebGLRenderer 首次创建失败，尝试兼容参数：', err && err.message);
    return new THREE.WebGLRenderer({
      canvas, antialias: false, powerPreference: 'default', failIfMajorPerformanceCaveat: false,
      depth: true, stencil: true, preserveDrawingBuffer: false,
    });
  }
}
const renderer = createWebGLRenderer();
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = !new URLSearchParams(location.search).has('noshadow') && !TC.mobile&&(HIGH || IS_BAKED || (!IS_FAST&&!TC.weak));
renderer.shadowMap.type = IS_BAKED ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.32, 10500);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.maxPolarAngle = Math.PI * 0.498;
controls.minDistance = 1.6;
controls.maxDistance = 3250;

let composer, occlusion, __fxaaPass = null;
const __dbgPost = new URLSearchParams(location.search);
// 桌面端（含均衡档）保留完整后处理链；手机端不走离屏浮点多重采样 + Bloom，
// 这也是 R21 手机端的渲染路径，可避免 iOS Safari 因显存/离屏渲染崩溃重载。
// R31 hdLite 低显存兼容档同样直出：省去 MSAA 浮点缓冲与 Bloom 链，避免 4.5GB 上限下切场上下文丢失。
if (!TC.mobile && !TC.hdLite && !__dbgPost.has('nopost') && renderer.extensions.has("EXT_color_buffer_float")) {
  const high = QUALITY_TIER === 'ultra';
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType,
    samples: __dbgPost.has('nomsaa') ? 0 : Math.min(renderer.capabilities.maxSamples, high ? 4 : 2),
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
  if (!__dbgPost.has('nobloom')) {
    const bloom=new UnrealBloomPass(new THREE.Vector2(1, 1), (high||TC.rich) ? 0.15 : 0.10, 0.45, 1.65);
    if(BJ&&(high||IS_BAKED)){
      // Full-screen filter targets never supply scene depth. Keep MSAA, normals and scene depth intact.
      for(const t of [bloom.renderTargetBright,...bloom.renderTargetsHorizontal,...bloom.renderTargetsVertical])
        t.depthBuffer=false;
      if(occlusion){occlusion.gtaoRenderTarget.depthBuffer=false;occlusion.pdRenderTarget.depthBuffer=false;}
    }
    composer.addPass(bloom);
  }
  const output=new OutputPass();
  const fxaaOn = HIGH || (IS_BAKED && TC.rich);
  // OutputPass is last and writes to screen. With no swapping filter, never allocate a second MSAA target.
  // 若后面还要接 FXAA，OutputPass 必须正常交换缓冲，否则 FXAA 会读到未做色调映射/编码的线性缓冲，整屏发暗。
  if(BJ&&IS_BAKED&&!fxaaOn&&composer.passes.every(p=>!p.needsSwap))output.needsSwap=false;
  composer.addPass(output);
  // [2026-12-23 抗闪补丁] FXAA：仅最高画质(ultra)与贴图高清版(baked + rich)在 OutputPass 之后追加；
  // 手机 / hdLite / fast / 普通 baked 不启用。实测台阶闪烁指标 m2 −23%，8 机位拖动帧率约 −3%，包体 +7 KB。
  if (fxaaOn) { __fxaaPass = new ShaderPass(FXAAShader); composer.addPass(__fxaaPass); }
}

let mobileMotion=false;
function applyViewportScale() {
  const w = window.innerWidth, h = window.innerHeight;
  const dev = window.devicePixelRatio || 1;
  // Desktop balanced/ultra render at native resolution: no pixel-budget downscale.
  // Only the light tier and phones still get a bounded cap so weak hardware survives.
  const cap = TC.mobile ? (IS_FAST ? (mobileMotion ? 260000 : 365000) : IS_BAKED ? (mobileMotion ? (TC.rich ? 640000 : 720000) : 1080000) : HIGH ? 640000 : 393000) : 0;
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
    if (__fxaaPass) __fxaaPass.material.uniforms.resolution.value.set(1 / (w * composer._pixelRatio), 1 / (h * composer._pixelRatio));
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
// 手机端与高清低显存兼容档：逐个解码内嵌贴图并在上传 GPU 前降采样。
// 老 Intel HD 核显共享显存有限，高清档的 4K-5K 浮雕/纪念堂贴图原样上传会超过显存上限导致上下文丢失。
const texCap=TC.texCap??(TC.mobile?512:(TC.hdLite?1024:0));
window.__TC_TEX__={cap:texCap,loads:0,resized:0,failed:0,orig:[]};
if(texCap){
  // GLTFLoader 的 textureLoader 属于每次 parse 创建的 GLTFParser，必须通过 register 拿到真实实例。
  // Safari<17 / Firefox<98 下 GLTFLoader 默认选 TextureLoader(<img>) 绕开 ImageBitmapLoader，这里统一替换为我们缩放过的 ImageBitmapLoader。
  gltfLoader.register(parser=>{
    const isIB=parser.textureLoader?.isImageBitmapLoader===true;
    const tl=isIB?parser.textureLoader:new THREE.ImageBitmapLoader(parser.options?.manager||THREE.DefaultLoadingManager);
    if(!isIB){
      if(parser.options?.crossOrigin)tl.setCrossOrigin(parser.options.crossOrigin);
      if(parser.options?.requestHeader)tl.setRequestHeader(parser.options.requestHeader);
      parser.textureLoader=tl;
      window.__TC_TEX__.swappedIB=(window.__TC_TEX__.swappedIB||0)+1;
    }
    window.__TC_TEX__.isIB=true;
    const queue=[];let running=0;
    // 手机端贴图解码并发降到 1：原尺寸解码 + 缩放副本 + 上传前 bitmap 同时驻留是加载期主要的贴图瞬态。
    const pump=()=>{const cap=TC.mobile?1:3;while(running<cap&&queue.length){const job=queue.shift();running++;job().finally(()=>{running--;pump();});}};
    tl.load=function(url,onLoad,onProgress,onError){
      window.__TC_TEX__.loads++;
      const loadUrl=tl.manager?.resolveURL?tl.manager.resolveURL(url):url;
      tl.manager?.itemStart?.(loadUrl);
      queue.push(async()=>{
        try{
          const res=await fetch(loadUrl,{credentials:tl.crossOrigin==='anonymous'?'same-origin':'include',headers:tl.requestHeader||undefined});
          if(!res.ok)throw Error('图片载入失败 '+res.status);
          const blob=await res.blob();
          let out=null,bmp=null,w=0,h=0;
          if(typeof createImageBitmap==='function'){
            try{bmp=await createImageBitmap(blob,{premultiplyAlpha:'none',colorSpaceConversion:'none'});}
            catch(_){try{bmp=await createImageBitmap(blob);}catch(_){bmp=null;}}
          }
          if(bmp){
            w=bmp.width;h=bmp.height;
            out=bmp;
            if(Math.max(w,h)>texCap){
              const s=texCap/Math.max(w,h),rw=Math.max(1,Math.round(w*s)),rh=Math.max(1,Math.round(h*s));
              let small=null;
              try{small=await createImageBitmap(bmp,{resizeWidth:rw,resizeHeight:rh,resizeQuality:TC.mobile?'medium':'high',premultiplyAlpha:'none',colorSpaceConversion:'none'});}catch(_){}
              // 老版 iOS Safari 会静默忽略 resizeWidth 返回 4096 原图；核验实际宽高，不符就用 2D canvas 精确重绘并转 ImageBitmap。
              if(small&&(small.width!==rw||small.height!==rh)){try{small.close?.()}catch(_){}small=null}
              if(!small){
                const c=document.createElement('canvas');c.width=rw;c.height=rh;
                const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality=TC.mobile?'medium':'high';
                ctx.drawImage(bmp,0,0,rw,rh);
                window.__TC_TEX__.canvasFallbacks=(window.__TC_TEX__.canvasFallbacks||0)+1;
                if(TC.mobile){try{small=await createImageBitmap(c);c.width=1;c.height=1}catch(_){small=c}}else small=c;
              }
              if(small){if(small!==bmp){try{bmp.close?.()}catch(_){}}out=small;}
              window.__TC_TEX__.resized++;
            }
            w=out.width;h=out.height;
          }else{
            // 极老 WebView 无 createImageBitmap 的保底：HTMLImageElement + canvas 精确缩放。
            const objUrl=URL.createObjectURL(blob);
            let img=null;
            try{img=await new Promise((res,rej)=>{const im=new Image();im.onload=()=>res(im);im.onerror=rej;im.src=objUrl;});}finally{try{URL.revokeObjectURL(objUrl)}catch(_){}}
            w=img.naturalWidth||img.width;h=img.naturalHeight||img.height;
            const s=Math.min(1,texCap/Math.max(w,h)),rw=Math.max(1,Math.round(w*s)),rh=Math.max(1,Math.round(h*s));
            const c=document.createElement('canvas');c.width=rw;c.height=rh;
            c.getContext('2d').drawImage(img,0,0,rw,rh);
            if(rw!==w||rh!==h)window.__TC_TEX__.resized++;
            out=c;w=rw;h=rh;
          }
          if(window.__TC_TEX__.orig.length<6000)window.__TC_TEX__.orig.push({w,h});
          onLoad?.(out);
        }catch(e){window.__TC_TEX__.failed++;onError?.(e)}
        finally{tl.manager?.itemEnd?.(loadUrl)}
      });
      pump();
    };
    return {name:'tcTexCap'};
  });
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
  { file: 'fc_trees.glb',              group: bjGroup, cast: !IS_FAST && (!IS_BAKED||TC.rich) && !TC.hdLite, recv: true },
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
   if(HIGH||IS_BALANCED_DESKTOP||TC.rich)TC.castersChanged=true;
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
       if(cluster&&o.geometry.index){batchList.push(o);o.geometry.userData.__keepCPU=true}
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
const mainIndices=new WeakMap();
if(BJ && (IS_BAKED || IS_BALANCED_DESKTOP) && !TC.mobile){
  // The original index is used by the mirror and the sun. Only the main view gets a compact index.
  // In this Three build bindingStates.setup() uploads the selected index in renderBufferDirect.
  const draw=renderer.renderBufferDirect;
  renderer.renderBufferDirect=function(cam,sc,g,mat,obj,group){
    const part=cam===camera && mainIndices.get(g);
    if(!part)return draw.call(this,cam,sc,g,mat,obj,group);
    const index=g.index,range=g.drawRange;
    try{
      g.index=part.index;g.drawRange=part.range;
      return draw.call(this,cam,sc,g,mat,obj,group);
    }finally{g.index=index;g.drawRange=range;}
  };
}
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
 if(!IS_FAST && !IS_BAKED && !IS_BALANCED_DESKTOP)return;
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
  if(IS_FAST || TC.mobile){
    for(const cell of cells)if(cell.visible){g.index.array.set(cell.arr,start);start+=cell.arr.length}
    g.setDrawRange(0,start);g.index.needsUpdate=true;
    continue;
  }
  let part=mainIndices.get(g);
  if(!part){
    const index=new THREE.BufferAttribute(new g.index.array.constructor(g.index.count),1);
    index.setUsage(THREE.DynamicDrawUsage);
    part={index,range:{start:0,count:0}};mainIndices.set(g,part);
  }
  let lo=Infinity,hi=0;
  for(const cell of cells){
    if(!cell.visible){cell.offset=-1;continue}
    if(cell.offset!==start){
      part.index.array.set(cell.arr,start);cell.offset=start;lo=Math.min(lo,start);hi=start+cell.arr.length;
    }
    start+=cell.arr.length;
  }
  part.range.count=start;
  if(hi>lo){
    const idx=part.index;
    for(const r of idx.updateRanges){lo=Math.min(lo,r.start);hi=Math.max(hi,r.start+r.count)}
    idx.clearUpdateRanges();idx.addUpdateRange(lo,hi-lo);idx.needsUpdate=true;
    stats29.upload+=(hi-lo)*idx.array.BYTES_PER_ELEMENT;
  }
 }
}

let updateWillows;
const treeDraw=BJ && !TC.mobile && (HIGH||TC.rich) && !TC.hdLite ? createGrove(skyEnv.reflection) : null;
function instantiateGrove(root) {
  const sectorSize=146;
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
      const sx=Math.floor(x/sectorSize),sz=Math.floor(z/sectorSize),key=sx+','+sz;
      if(!treeSectors.has(key))treeSectors.set(key,{x:(sx+.5)*sectorSize,z:(sz+.5)*sectorSize,anchors:[],full:[]});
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
      if(treeDraw&&!part.material.transparent){
        treeDraw.add(root,part,sectors,treeSectors,HIGH);
        return;
      }
      for (const [key,transforms] of sectors.entries()) {
        const batch = new THREE.InstancedMesh(part.geometry, part.material, transforms.length);
        transforms.forEach((transform, index) => {
          batch.setMatrixAt(index, transform);
          const tone = .85 + .27 * Math.sin(transform.elements[12]*7.34 + transform.elements[14]*.56);
          batch.setColorAt(index, new THREE.Color(.60 + tone * .61, .49 + tone * .55, .56 + tone * .50));
        });
        batch.castShadow = !IS_FAST && (!IS_BAKED||TC.rich);
        batch.receiveShadow = true;
        batch.computeBoundingSphere();
        root.add(batch);treeSectors.get(key).full.push(batch);
      }
    });
    model.removeFromParent();
  }
  grove(root,trees);updateWillows=createWillows(root,trees,matBank,IS_FAST);
}

// R27 P1 无损合批（baked，R28 扩展到桌面均衡档）：同一 GLB 内材质/属性完全一致、且不带交互元数据的静态网格合并为一次绘制。
// 顶点坐标原样烘入 root 空间，三角面与材质实例不变；跳过树、地表开洞、TileRibs、天一门走兽与远景层。
function mergeStaticRoot(root, bank) {
  if (!(IS_BAKED || IS_BALANCED_DESKTOP || (HIGH&&!TC.mobile))) return;
  root.updateMatrixWorld(true);
  const bindingByMesh = new Map();
  for (const b of bank.detailBindings || []) bindingByMesh.set(b.mesh, b);
  // 动态瓦棱网格（按视距显隐）绝不能并入静态批次，否则会失去距离裁剪并在远景常显。
  const tileSet = new Set(bank.tileRows || []);
  const groups = new Map();
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || o.children.length) return;
    if (!o.visible || o.matrixWorld.determinant() < 0 || tileSet.has(o)) return;
    for (let p = o, steps = 0; p && p !== root && steps < 64; p = p.parent, steps++) {
      if (!p.visible || /^(Distant_Beijing|socket_|Guardian_[we]$|memorial-|stoneguardian|SQ_Memorial_Group_Placeholders)/.test(p.name || '')) return;
    }
    const ud = o.userData || {}; if (ud.palaceProps || ud.palaceJoinery || ud.gateLeaves || ud.placements) return;
    if (/^(Tianyi_Xiezhi|R16D_Tianyi|merged:|Wind • )/.test(o.name || '')) return;
    const g = o.geometry; if (!g || !g.index || g.groups?.length || g.userData.__cpuFreed || g.userData.__anyCpuFreed) return;
    if (g.morphAttributes && Object.keys(g.morphAttributes).length) return;
    const dr = g.drawRange; if (dr && (dr.start !== 0 || (dr.count !== Infinity && dr.count < g.index.count))) return;
    const attrs = g.attributes; const keys = Object.keys(attrs).sort();
    if (!keys.includes('position')) return;
    for (const k of keys) { const a = attrs[k]; if (!a || !a.array || !a.itemSize || a.isInterleavedBufferAttribute || a.usage === THREE.DynamicDrawUsage) return; }
    const binding = bindingByMesh.get(o);
    const baseMat = binding ? binding.base : o.material;
    const detailMat = binding ? binding.detail : null;
    if (!baseMat || Array.isArray(baseMat) || baseMat.isShaderMaterial || baseMat.name === 'mat_bj_tile_ribs') return;
    const sig = keys.map(k => { const a = attrs[k]; return k + ':' + a.itemSize + ':' + (a.normalized ? 1 : 0) + ':' + a.array.constructor.name; }).join(',');
    let cell='';
    if(HIGH){
      if(baseMat.transparent || detailMat?.transparent || baseMat.alphaTest>0 || detailMat?.alphaTest>0 ||
         o.isSkinnedMesh || !o.frustumCulled || o.onBeforeRender!==THREE.Object3D.prototype.onBeforeRender ||
         o.onAfterRender!==THREE.Object3D.prototype.onAfterRender || g.index.isInterleavedBufferAttribute)return;
      g.computeBoundingBox();
      const box=g.boundingBox.clone().applyMatrix4(o.matrixWorld);
      const size=box.getSize(new THREE.Vector3()),mid=box.getCenter(new THREE.Vector3());
      if(Math.max(size.x,size.z)>156)return;
      cell=[Math.floor((mid.x+80)/160),Math.floor((mid.z+80)/160),g.index.array.constructor.name].join('/');
    }
    const key = [cell,baseMat.uuid, detailMat ? detailMat.uuid : '-', sig, o.castShadow ? 1 : 0, o.receiveShadow ? 1 : 0, o.renderOrder | 0, o.layers.mask].join('|');
    let arr = groups.get(key); if (!arr) { arr = []; groups.set(key, arr); } arr.push(o);
  });
  let mergedCount = 0, removed = 0;
  for (const arr of groups.values()) {
    if (arr.length < 2) continue;
    const first = arr[0], g0 = first.geometry, keys = Object.keys(g0.attributes).sort();
    let totalV = 0, totalI = 0;
    for (const o of arr) { totalV += o.geometry.attributes.position.count; totalI += o.geometry.index.count; }
    const outAttrs = {};
    for (const k of keys) {
      const a0 = g0.attributes[k];
      outAttrs[k] = { arr: new a0.array.constructor(totalV * a0.itemSize), itemSize: a0.itemSize, normalized: a0.normalized, offset: 0 };
    }
    const outIndex = totalV<65535?new Uint16Array(totalI):new Uint32Array(totalI);
    let vOff = 0, iOff = 0;
    for (const o of arr) {
      const cg = o.geometry.clone(); cg.applyMatrix4(o.matrixWorld);
      const idx = cg.index, posCount = cg.attributes.position.count;
      for (const k of keys) { const a = cg.attributes[k], rec = outAttrs[k]; rec.arr.set(a.array, rec.offset); rec.offset += a.array.length; }
      const ia = idx.array; for (let i = 0; i < ia.length; i++) outIndex[iOff + i] = ia[i] + vOff;
      vOff += posCount; iOff += ia.length;
      cg.dispose();
    }
    const mg = new THREE.BufferGeometry();
    for (const k of keys) { const r = outAttrs[k]; mg.setAttribute(k, new THREE.BufferAttribute(r.arr, r.itemSize, r.normalized)); }
    mg.setIndex(new THREE.BufferAttribute(outIndex, 1));
    mg.computeBoundingBox(); mg.computeBoundingSphere();
    const binding = bindingByMesh.get(first);
    const baseMat = binding ? binding.base : first.material;
    const detailMat = binding ? binding.detail : null;
    const merged = new THREE.Mesh(mg, baseMat);
    merged.name = 'merged:' + (baseMat.name || baseMat.type) + ':' + arr.length;
    merged.castShadow = first.castShadow; merged.receiveShadow = first.receiveShadow;
    merged.renderOrder = first.renderOrder; merged.layers.mask = first.layers.mask;
    merged.matrixAutoUpdate = false;
    for (const o of arr) { o.removeFromParent(); removed++; }
    if(detailMat){
      const discarded=new Set(arr);
      bank.detailBindings=bank.detailBindings.filter(b=>!discarded.has(b.mesh));
    }
    stats29.batches+=arr.length-1;
    root.add(merged);
    if (detailMat) bank.bindPalaceFinish(merged, detailMat);
    mergedCount++;
  }
  return { mergedCount, removed };
}

// R32.2 手机专用无损合批：与原 mergeStaticRoot 完全相同的候选筛选与分组规则，产出几何坐标/法线逐字节一致。
// 三点内存差异（仅 TC.mobile）：
//  1) 不再 o.geometry.clone() 生成临时副本 cg，而是直接按 matrixWorld 变换写入 outAttrs（消除合并期近一倍几何拷贝峰值）；
//  2) 每合并完一组立即 o.removeFromParent() 并释放 Map 对该源网格的引用，且让出一次宏任务（setTimeout 0）让浏览器 GC 真正运行；
//  3) 把被合并下线的源几何登记到 retiredSourceGeos，由手机内存精简模块确认无任何在场网格引用后立即释放其 CPU TypedArray
//     （原先这些源几何被 districtStream 的 slots.base 永久强引用，导致合并后原模型几百 MB CPU 数组一直无法回收）。
const retiredSourceGeos = new Set();
const mobileModelRoots = [];
let mobileMergeTail = Promise.resolve();
function enqueueMobileMerge(fn) {
  const next = mobileMergeTail.then(fn, fn);
  mobileMergeTail = next.then(() => {}, () => {});
  return next;
}
async function mergeStaticRootMobile(root, bank) {
  root.updateMatrixWorld(true);
  // color_1 是 three 内置材质永远不读的冗余顶点色通道，未合并的 mesh 上也一并丢掉
  root.traverse(o => { const g = o.geometry; if (g && g.attributes && g.attributes.color_1) delete g.attributes.color_1; });
  const bindingByMesh = new Map();
  for (const b of bank.detailBindings || []) bindingByMesh.set(b.mesh, b);
  const tileSet = new Set(bank.tileRows || []);
  const groups = new Map();
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || o.children.length) return;
    if (!o.visible || o.matrixWorld.determinant() < 0 || tileSet.has(o)) return;
    for (let p = o, steps = 0; p && p !== root && steps < 64; p = p.parent, steps++) {
      if (!p.visible || /^(Distant_Beijing|socket_|Guardian_[we]$|memorial-|stoneguardian|SQ_Memorial_Group_Placeholders)/.test(p.name || '')) return;
    }
    const ud = o.userData || {}; if (ud.palaceProps || ud.palaceJoinery || ud.gateLeaves || ud.placements) return;
    if (/^(Tianyi_Xiezhi|R16D_Tianyi|merged:|Wind • )/.test(o.name || '')) return;
    const g = o.geometry; if (!g || !g.index || g.groups?.length || g.userData.__cpuFreed || g.userData.__anyCpuFreed) return;
    if (g.morphAttributes && Object.keys(g.morphAttributes).length) return;
    const dr = g.drawRange; if (dr && (dr.start !== 0 || (dr.count !== Infinity && dr.count < g.index.count))) return;
    const attrs = g.attributes; const keys = Object.keys(attrs).sort();
    if (!keys.includes('position')) return;
    for (const k of keys) { const a = attrs[k]; if (!a || !a.array || !a.itemSize || a.isInterleavedBufferAttribute || a.usage === THREE.DynamicDrawUsage) return; }
    const binding = bindingByMesh.get(o);
    const baseMat = binding ? binding.base : o.material;
    const detailMat = binding ? binding.detail : null;
    if (!baseMat || Array.isArray(baseMat) || baseMat.isShaderMaterial || baseMat.name === 'mat_bj_tile_ribs') return;
    const sig = keys.map(k => { const a = attrs[k]; return k + ':' + a.itemSize + ':' + (a.normalized ? 1 : 0) + ':' + a.array.constructor.name; }).join(',');
    const key = ['', baseMat.uuid, detailMat ? detailMat.uuid : '-', sig, o.castShadow ? 1 : 0, o.receiveShadow ? 1 : 0, o.renderOrder | 0, o.layers.mask].join('|');
    let arr = groups.get(key); if (!arr) { arr = []; groups.set(key, arr); } arr.push(o);
  });
  let mergedCount = 0, removed = 0;
  const v3 = new THREE.Vector3(), nm = new THREE.Matrix3();
  // R32.7 几何量化：先求本 root 合并后的真实世界范围，position → Int16 定点（每轴独立 scale，±32767）。
  // 着色器里 transformed = transformed * uQScale + uQOff 还原；这是 glTF KHR_mesh_quantization 的标准做法。
  const qBox = new THREE.Box3(), qTmp = new THREE.Box3(), qOn = TC.geoDiet !== false, qMats = [];
  if (qOn) for (const arr of groups.values()) for (const o of arr) {
    const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox();
    if (g.boundingBox) { qTmp.copy(g.boundingBox).applyMatrix4(o.matrixWorld); qBox.union(qTmp); }
  }
  let qcx = 0, qcy = 0, qcz = 0, qsx = 1, qsy = 1, qsz = 1;
  if (qOn && !qBox.isEmpty()) {
    qcx = (qBox.min.x + qBox.max.x) / 2; qcy = (qBox.min.y + qBox.max.y) / 2; qcz = (qBox.min.z + qBox.max.z) / 2;
    qsx = Math.max((qBox.max.x - qBox.min.x) / 65534, 1e-5);
    qsy = Math.max((qBox.max.y - qBox.min.y) / 65534, 1e-5);
    qsz = Math.max((qBox.max.z - qBox.min.z) / 65534, 1e-5);
  }
  for (const [gKey, arr] of groups.entries()) {
    groups.delete(gKey);
    if (arr.length < 2) continue;
    const first = arr[0], g0 = first.geometry, keys = Object.keys(g0.attributes).filter(k => k !== 'color_1').sort();
    const binding = bindingByMesh.get(first);
    const baseMat = binding ? binding.base : first.material;
    const detailMat = binding ? binding.detail : null;
    let totalV = 0, totalI = 0;
    for (const o of arr) { totalV += o.geometry.attributes.position.count; totalI += o.geometry.index.count; }
    const outAttrs = {};
    // R32.7 手机端顶点编码（只改合并输出格式，不改着色器）：
    //  normal → Int8 normalized（±127，glTF 标准做法，iOS 支持可靠）—— 省 208MB
    //  uv     → 保持 Float32（UNSIGNED_SHORT 归一化在 iPhone 真机上是黑块的第二嫌疑，先撤）
    //  同时丢弃 color_1（three 内置材质从不读取，纯冗余）—— 省 63MB
    // 因此这里不再扫描 uv 的 0–1 范围（原扫描 8000 万个浮点，纯浪费启动时间）。
    // 需要整体退回全 Float32 时置 window.TC.geoDiet = false。
    const geoDiet = TC.geoDiet !== false;
    for (const k of keys) {
      const a0 = g0.attributes[k];
      const asUv = false;
      const asP = geoDiet && k === 'position' && a0.itemSize === 3;
      const asN = geoDiet && k === 'normal' && a0.itemSize === 3;
      // 顶点色 16bit 归一化 → 8bit 归一化：颜色本来就是 8bit 精度，视觉无损，字节数减半
      const asC = geoDiet && k === 'color' && a0.itemSize === 4 && a0.array instanceof Uint16Array;
      const Ctor = asP ? Int16Array : asUv ? Uint16Array : asN ? Int8Array : asC ? Uint8Array : a0.array.constructor;
      outAttrs[k] = { arr: new Ctor(totalV * a0.itemSize), itemSize: a0.itemSize, normalized: (asUv || asN || asC) ? true : asP ? false : a0.normalized, offset: 0, enc: asP ? 3 : asUv ? 1 : asN ? 2 : asC ? 4 : 0 };
    }
    const outIndex = totalV < 65535 ? new Uint16Array(totalI) : new Uint32Array(totalI);
    const discarded = detailMat ? new Set() : null;
    const boundMeshes = [];
    let vOff = 0, iOff = 0, groupSrcBytes = 0;
    for (let j = 0; j < arr.length; j++) {
      const o = arr[j];
      const m = o.matrixWorld, src = o.geometry, posCount = src.attributes.position.count, ia = src.index.array;
      nm.getNormalMatrix(m);
      for (const k of keys) {
        const a = src.attributes[k], rec = outAttrs[k], dst = rec.arr, off = rec.offset, it = rec.itemSize;
        if (k === 'position') {
          if (rec.enc === 3) {
            const ix = 1 / qsx, iy = 1 / qsy, iz = 1 / qsz;
            for (let vi = 0; vi < posCount; vi++) {
              v3.fromBufferAttribute(a, vi).applyMatrix4(m);
              const b0 = off + vi * it;
              let q = Math.round((v3.x - qcx) * ix); dst[b0] = q < -32767 ? -32767 : q > 32767 ? 32767 : q;
              q = Math.round((v3.y - qcy) * iy); dst[b0 + 1] = q < -32767 ? -32767 : q > 32767 ? 32767 : q;
              q = Math.round((v3.z - qcz) * iz); dst[b0 + 2] = q < -32767 ? -32767 : q > 32767 ? 32767 : q;
            }
          } else {
            for (let vi = 0; vi < posCount; vi++) {
              v3.fromBufferAttribute(a, vi).applyMatrix4(m);
              const b0 = off + vi * it; dst[b0] = v3.x; dst[b0 + 1] = v3.y; dst[b0 + 2] = v3.z;
            }
          }
        } else if (k === 'normal') {
          if (rec.enc === 2) {
            for (let vi = 0; vi < posCount; vi++) {
              v3.fromBufferAttribute(a, vi).applyMatrix3(nm).normalize();
              const b0 = off + vi * it; dst[b0] = Math.round(v3.x * 127); dst[b0 + 1] = Math.round(v3.y * 127); dst[b0 + 2] = Math.round(v3.z * 127);
            }
          } else {
            for (let vi = 0; vi < posCount; vi++) {
              v3.fromBufferAttribute(a, vi).applyMatrix3(nm).normalize();
              const b0 = off + vi * it; dst[b0] = v3.x; dst[b0 + 1] = v3.y; dst[b0 + 2] = v3.z;
            }
          }
        } else if (rec.enc === 1) {
          for (let vi = 0; vi < posCount; vi++) {
            const b0 = off + vi * 2, s0 = vi * 2;
            const u0 = a.array[s0], v0 = a.array[s0 + 1];
            dst[b0] = Math.min(65535, Math.max(0, Math.round(u0 * 65535)));
            dst[b0 + 1] = Math.min(65535, Math.max(0, Math.round(v0 * 65535)));
          }
        } else if (rec.enc === 4) {
          // 顶点色 Uint16 归一化 → Uint8 归一化（65535 → 255，除以 257 即可对齐）
          for (let vi = 0; vi < posCount; vi++) {
            const b0 = off + vi * 4, s0 = vi * 4;
            dst[b0] = (a.array[s0] / 257 + 0.5) | 0;
            dst[b0 + 1] = (a.array[s0 + 1] / 257 + 0.5) | 0;
            dst[b0 + 2] = (a.array[s0 + 2] / 257 + 0.5) | 0;
            dst[b0 + 3] = (a.array[s0 + 3] / 257 + 0.5) | 0;
          }
        } else if (k === 'tangent' && it === 4) {
          for (let vi = 0; vi < posCount; vi++) {
            v3.fromBufferAttribute(a, vi).transformDirection(m);
            const b0 = off + vi * it; dst[b0] = v3.x; dst[b0 + 1] = v3.y; dst[b0 + 2] = v3.z; dst[b0 + 3] = a.array[vi * 4 + 3];
          }
        } else {
          dst.set(a.array, off);
        }
        rec.offset += a.array.length;
      }
      for (let i = 0; i < ia.length; i++) outIndex[iOff + i] = ia[i] + vOff;
      vOff += posCount; iOff += ia.length;
      groupSrcBytes += src.index.array.byteLength;
      for (const k of keys) groupSrcBytes += src.attributes[k].array.byteLength;
      o.removeFromParent();
      bindingByMesh.delete(o);
      retiredSourceGeos.add(src);
      if (discarded) { discarded.add(o); boundMeshes.push(o); }
      arr[j] = null;
    }
    const mg = new THREE.BufferGeometry();
    for (const k of keys) { const r = outAttrs[k]; mg.setAttribute(k, new THREE.BufferAttribute(r.arr, r.itemSize, r.normalized)); }
    mg.setIndex(new THREE.BufferAttribute(outIndex, 1));
    let meshMat = baseMat;
    if (qOn && outAttrs.position && outAttrs.position.enc === 3) {
      // 顶点已是定点编码，真实范围必须手填（几何值域是 ±32767，自动算出来的包围盒完全错）
      mg.boundingBox = new THREE.Box3(qBox.min.clone(), qBox.max.clone());
      mg.boundingSphere = mg.boundingBox.getBoundingSphere(new THREE.Sphere());
      // 材质必须独立 clone：反量化是 per-mesh 的，不能污染 bank 里共享的原材质
      const uS = { value: new THREE.Vector3(qsx, qsy, qsz) };
      const uO = { value: new THREE.Vector3(qcx, qcy, qcz) };
      meshMat = baseMat.clone();
      meshMat.onBeforeCompile = (sh) => {
        sh.uniforms.uQScale = uS; sh.uniforms.uQOff = uO;
        sh.vertexShader = 'uniform vec3 uQScale;\nuniform vec3 uQOff;\n' + sh.vertexShader
          .replace('#include <begin_vertex>', '#include <begin_vertex>\n\ttransformed = transformed * uQScale + uQOff;');
      };
      meshMat.customProgramCacheKey = () => 'q16';
      qMats.push({ base: baseMat, own: meshMat });
    } else {
      mg.computeBoundingBox(); mg.computeBoundingSphere();
    }
    const merged = new THREE.Mesh(mg, meshMat);
    merged.name = 'merged:' + (baseMat.name || baseMat.type) + ':' + (arr.length);
    merged.castShadow = first.castShadow; merged.receiveShadow = first.receiveShadow;
    merged.renderOrder = first.renderOrder; merged.layers.mask = first.layers.mask;
    merged.matrixAutoUpdate = false;
    if (discarded) {
      bank.detailBindings = bank.detailBindings.filter(b => !discarded.has(b.mesh));
      for (const bm of boundMeshes) discarded.delete(bm);
      boundMeshes.length = 0;
    }
    stats29.batches += arr.length - 1;
    root.add(merged);
    if (detailMat) bank.bindPalaceFinish(merged, detailMat);
    if (window.TC.prewarmOne) { try { window.TC.prewarmOne(merged); } catch (_) {} }
    mergedCount++; removed += arr.length;
    arr.length = 0;
    // 合并间隙主动释放已被多模型共享但已下线的源几何，并让出宏任务触发浏览器 GC。
    if (window.TC.dietRetired) { try { window.TC.dietRetired(root); } catch (_) {} }
    await new Promise(r => setTimeout(r, 0));
  }
  groups.clear();
  if (window.TC.prewarmFree) { try { window.TC.prewarmFree(root); } catch (_) {} }
  if (window.TC.dietRetired) { try { window.TC.dietRetired(root); } catch (_) {} }
  return { mergedCount, removed };
}

// R32.2 手机内存精简（仅 TC.mobile 启用；桌面、教室 HD4600 hdLite、希沃 1080p 触控大屏均不走此模块）。
// Three.js 上传 GPU 后默认永久保留 CPU 侧顶点/索引 TypedArray、ImageBitmap 与 <canvas> 画布原图。
// 实测手机端这份冗余高达 0.7–0.84GB 几何数组 + 0.3–0.5GB 贴图原图，是 iPhone 13（4GB RAM）WebContent 进程被 jetsam 强杀的主因。
// 安全约束：
//  1) 只有经过 renderBufferDirect 实际上传 GPU、且连续巡检 version 未发生任何变化（非 needsUpdate）的属性才释放 CPU array；
//  2) DynamicDrawUsage、updateRanges 非空、cullCells 动态裁剪批（__keepCPU）一律保留；
//  3) 释放前先算好真实 boundingBox / boundingSphere，拦截释放后的重复计算以防 NaN 或异常；
//  4) 保留 attr.count，Three.js 后续渲染与 drawRange 只读 VAO / WebGLBuffer 与 count，不再读取 array；
//  5) 纹理释放前对共享同一 source 的全部场景纹理调用 renderer.initTexture 确保 GPU 已上传并同步 __version；
//     canvas 缩为 1×1 释放后备内存，ImageBitmap 直接 close() 并换为合法 1×1 canvas 兜底，视觉零变化。
function installMobileRamDiet() {
  const proto = THREE.BufferGeometry.prototype;
  for (const fn of ['computeBoundingBox', 'computeBoundingSphere']) {
    const orig = proto[fn];
    proto[fn] = function (...args) {
      // 注意：绝不在此读取 pos.array（已释放属性挂了惰性恢复 getter，读取会触发重分配）。
      if (this.userData && this.userData.__cpuFreed) {
        if (fn === 'computeBoundingBox') {
          if (!this.boundingBox) this.boundingBox = new THREE.Box3(new THREE.Vector3(-10000, -10000, -10000), new THREE.Vector3(10000, 10000, 10000));
          return;
        }
        if (!this.boundingSphere) this.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 20000);
        return;
      }
      return orig.apply(this, args);
    };
  }
  const origComputeNormals = proto.computeVertexNormals;
  proto.computeVertexNormals = function (...args) {
    if (this.userData && this.userData.__cpuFreed) return;
    return origComputeNormals.apply(this, args);
  };
  // 已释放 CPU 数组的静态几何若被 liteLayer 调 dispose()，真实 dispose 会删掉 GPU WebGLBuffer 记录，
  // 下次重新显示时 Three.js 就得从已被释放的 CPU 数组重建缓冲而崩溃/错模。
  // 对这些静态几何跳过真实 dispose 可让既有 GPU 缓冲原样保留，重新显示时直接从 GPU 绘制，像素零差异；
  // 若未来真被彻底废弃，其 GPU 缓冲也会随 JS 引用释放由浏览器 GC 自动回收，不会泄漏。
  // 流式近景 s.detail 几何（__streamDetail）仍走原始 dispose，由 release() 正常回收 GPU 缓冲，绝不堆积。
  const origGeoDispose = proto.dispose;
  proto.dispose = function (...args) {
    const u = this.userData || (this.userData = {});
    if (u.__streamDetail) return origGeoDispose.apply(this, args);
    if (u.__anyCpuFreed || u.__everInScene) {
      stats.skipDispose++;
      return this;
    }
    u.__gpuBufDropped = true;
    return origGeoDispose.apply(this, args);
  };

  const tiny = document.createElement('canvas');
  tiny.width = 1; tiny.height = 1;
  tiny.getContext('2d').fillRect(0, 0, 1, 1);

  const attrCand = new Map(); // BufferAttribute -> { g, t0, ver, tries, partial }
  const srcTrack = new Map(); // source -> { ver, t0 }
  const modeCache = new WeakMap(); // BufferGeometry -> { mode, forObj }
  const stats = { freedAttrMB: 0, freedAttrs: 0, retiredMB: 0, retiredGeos: 0, closedTexMB: 0, closedTexCount: 0, skipDispose: 0, lazyRestore: 0 };

  function attrFreeable(a) {
    return !!(a && !a.__cpuArrayFreed && a.array && !a.isInterleavedBufferAttribute && a.usage !== THREE.DynamicDrawUsage && !(a.updateRanges && a.updateRanges.length));
  }

  // 依据网格与祖先节点的用途判定是否允许释放 CPU 几何数组：
  //  skip: 实例化/蒙皮/形变/自定义渲染钩子/风动与门扇/摆放锚点等任何可能读写 CPU 数组的几何；
  //  partial: 进入 batchList 由 cullCells 动态改写 index、planCells 首次读取 position 的几何（保留 index+position，释放 normal/uv/color）；
  //  free: 纯静态渲染几何，GPU 上传且 version 稳定后可释放全部 CPU 数组。
  function geoMode(g, o) {
    if (!g) return 'skip';
    const cached = modeCache.get(g);
    if (cached && cached.forObj === o) return cached.mode;
    if (o && typeof o.name === 'string' && /^SQ_(Avenue|Gilded|Memorial_Trees|Zhengyang_Planting|Great_Hall|Chairman|National|Plaza_Lamps|Security|South_Precinct)/.test(o.name)) g.userData.__keepCPU = true;
    let mode = g.userData.__keepCPU ? 'partial' : 'free';
    if (!o || o.isInstancedMesh || o.isSkinnedMesh || o.isPoints || o.isLine || o.isSprite || g.isInstancedBufferGeometry) mode = 'skip';
    if (g.morphAttributes && Object.keys(g.morphAttributes).length) mode = 'skip';
    // 全代码库唯一在运行期改写 geometry.attributes.array 的是 tc_wind.js 的风动旗面（mesh.name 以 "Wind •" 开头，
    // pos.setXYZ + computeVertexNormals）与 cullCells 的 batchList（只改 index.array，已由 partial 保留）。
    // 柳树摆动用 instanceMatrix/顶点着色器；squareContext 的 updateGate 只改 visible/灯光/材质 emissive；其余 ud 标志均为 JSON 锚点。
    if (o && typeof o.name === 'string' && /^Wind\s*•/.test(o.name)) mode = 'skip';
    if (mode !== 'partial' && o && ((o.onBeforeRender && o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) || (o.onAfterRender && o.onAfterRender !== THREE.Object3D.prototype.onAfterRender))) mode = 'skip';
    modeCache.set(g, { mode, forObj: o });
    return mode;
  }

  function freeOneAttr(g, a) {
    if (!attrFreeable(a)) return 0;
    const bytes = a.array.byteLength || 0, ctor = a.array.constructor, cnt = a.count, isz = a.itemSize;
    a.__cpuArrayFreed = true;
    a.count = cnt;
    // 惰性恢复安全网：正常渲染只读 WebGLBuffer/VAO 与 count，不会读 array；万一遇到未预见的外部读取，
    // 自动恢复一份合法 TypedArray 保证绝不抛 TypeError 闪崩（压测中要求 stats.lazyRestore 恒为 0）。
    let cur = null;
    Object.defineProperty(a, 'array', {
      configurable: true,
      get() {
        if (cur === null) {
          try { cur = new ctor(cnt * isz); } catch (_) { cur = new Float32Array(0); }
          stats.lazyRestore++;
        }
        return cur;
      },
      set(v) { cur = v; }
    });
    g.userData.__anyCpuFreed = true;
    if (g.attributes && a === g.attributes.position) g.userData.__cpuFreed = true;
    stats.freedAttrMB += bytes / 1048576;
    stats.freedAttrs++;
    return bytes;
  }

  function freeGeometryAttrs(g, partial, forceAll, onlyAttr) {
    if (!g) return 0;
    let freed = 0;
    const doOne = (a) => {
      if (!attrFreeable(a)) return;
      try { if (!g.boundingBox) g.computeBoundingBox(); } catch (_) {}
      if (a === (g.attributes && g.attributes.position) || forceAll) { try { if (!g.boundingSphere) g.computeBoundingSphere(); } catch (_) {} }
      freed += freeOneAttr(g, a);
    };
    if (onlyAttr) { doOne(onlyAttr); return freed; }
    if (partial) {
      for (const k of Object.keys(g.attributes || {})) {
        if (k === 'position' || k === 'index') continue;
        doOne(g.attributes[k]);
      }
      return freed;
    }
    for (const k of Object.keys(g.attributes || {})) doOne(g.attributes[k]);
    doOne(g.index);
    return freed;
  }

  const origDraw = renderer.renderBufferDirect;
  renderer.renderBufferDirect = function (cam, sc, g, mat, obj, group) {
    const r = origDraw.apply(this, arguments);
    try {
      if (g) {
        g.userData.__everInScene = true;
        if (!g.userData.__streamDetail) g.userData.__gpuBufDropped = false;
        const mode = g.userData.__streamDetail ? 'skip' : geoMode(g, obj);
        if (mode !== 'skip') {
          const partial = mode === 'partial';
          for (const k of Object.keys(g.attributes || {})) {
            if (partial && k === 'position') continue;
            const a = g.attributes[k];
            if (attrFreeable(a) && !attrCand.has(a)) attrCand.set(a, { g, partial, t0: performance.now(), ver: a.version, tries: 0 });
          }
          if (!partial) {
            const ix = g.index;
            if (attrFreeable(ix) && !attrCand.has(ix)) attrCand.set(ix, { g, partial: false, t0: performance.now(), ver: ix.version, tries: 0 });
          }
        }
      }
    } catch (_) {}
    return r;
  };

  function isDrawableTex(t) {
    if (!t || !t.isTexture || t.isRenderTargetTexture || t.isDepthTexture || t.isVideoTexture || t.isCubeTexture || t.isDataTexture) return false;
    return !!t.source;
  }

  let texBankDoneAt = 0;
  try { matBank.ready.then(() => { texBankDoneAt = performance.now(); }, () => {}); } catch (_) {}

  function sweep(forceTex) {
    const now = performance.now();
    try { scene.traverse(o => { if (o.geometry) o.geometry.userData.__everInScene = true; }); } catch (_) {}
    for (const [a, rec] of attrCand) {
      const g = rec.g;
      if (a.__cpuArrayFreed || !g || a.usage === THREE.DynamicDrawUsage || (a.updateRanges && a.updateRanges.length)) {
        attrCand.delete(a); continue;
      }
      if (g.userData.__streamDetail) { attrCand.delete(a); continue; }
      if (g.userData.__gpuBufDropped) { rec.t0 = now; continue; }
      if (now - rec.t0 < 1400) continue;
      if (a.version !== rec.ver) {
        if (++rec.tries >= 2) attrCand.delete(a); // 判定为动态更新属性，永久保留
        else { rec.t0 = now; rec.ver = a.version; }
        continue;
      }
      freeGeometryAttrs(g, false, false, a);
      attrCand.delete(a);
    }

    // 贴图库自身在 matBank 内部已完成 texCap 降采样（matCap），matBank.ready 后 1.5s 起即可开始释放 CPU 原图；
    // 同时要求每个 source.version 跨巡检窗口稳定 1.5s，避免与晚到的广场面贴缩放（tex.needsUpdate 会同步推 source.version）竞争。
    const isReady = (typeof ready !== 'undefined' && ready) || forceTex === 'force' || (texBankDoneAt && now - texBankDoneAt > 1500);
    if (!isReady) return;
    const bySrc = new Map();
    const addTex = (t) => {
      if (!isDrawableTex(t)) return;
      const src = t.source;
      let rec = bySrc.get(src);
      if (!rec) { rec = { src, texs: new Set() }; bySrc.set(src, rec); }
      rec.texs.add(t);
    };
    scene.traverse(o => {
      if (!o.material) return;
      for (const m of [].concat(o.material)) {
        if (!m) continue;
        for (const k of Object.keys(m)) {
          let t; try { t = m[k]; } catch (_) { continue; }
          addTex(t);
        }
      }
    });
    try {
      for (const arr of matBank.images.values()) for (const t of arr) addTex(t);
      for (const m of Object.values(matBank.materials || {})) { if (!m) continue; for (const k of Object.keys(m)) addTex(m[k]); }
      if (matBank.finishes) for (const m of matBank.finishes.values()) { if (!m) continue; for (const k of Object.keys(m)) addTex(m[k]); }
    } catch (_) {}

    for (const { src, texs } of bySrc.values()) {
      const img = src.data;
      if (!img || img === tiny || !(img instanceof ImageBitmap || img instanceof HTMLCanvasElement || img instanceof HTMLImageElement)) { srcTrack.delete(src); continue; }
      const w = img.width || img.naturalWidth || 0, h = img.height || img.naturalHeight || 0;
      if (w <= 4 || h <= 4) continue;
      const tr = srcTrack.get(src);
      if (!tr || tr.ver !== src.version) { srcTrack.set(src, { ver: src.version, t0: now }); continue; }
      if (now - tr.t0 < 1500) continue;
      let ok = true;
      for (const t of texs) {
        try {
          if (t.version === 0) t.needsUpdate = true; // initTexture 对 version=0 的 Texture 不上传，先补 version
          renderer.initTexture(t);
        } catch (_) { ok = false; }
      }
      if (!ok) continue;
      // 再次确认 source 在 initTexture 过程中未被改写
      if (src.data !== img) continue;
      if (img instanceof ImageBitmap && typeof img.close === 'function') { try { img.close(); } catch (_) {} }
      if (img instanceof HTMLCanvasElement && img !== tiny) { try { img.width = 1; img.height = 1; } catch (_) {} }
      src.data = tiny;
      srcTrack.delete(src);
      stats.closedTexMB += (w * h * 4) / 1048576;
      stats.closedTexCount++;
    }
  }

  // 释放已被合并下线、且不被任何在场（scene 或任一已加载模型 root）网格引用的源几何 CPU 数组。
  // 这些几何原先被 districtStream 的 slots.base 强引用一直存活，是加载期 0.9–1.05GB 堆峰值的核心来源。
  function dietRetired(...extraRoots) {
    if (!retiredSourceGeos.size) return 0;
    const live = new Set();
    scene.traverse(o => { if (o.geometry) live.add(o.geometry); });
    const roots = [...mobileModelRoots, ...extraRoots];
    for (const r of roots) { if (r && r.traverse) r.traverse(o => { if (o.geometry) live.add(o.geometry); }); }
    if (squareContext && squareContext.traverse) squareContext.traverse(o => { if (o.geometry) live.add(o.geometry); });
    let freed = 0;
    for (const g of retiredSourceGeos) {
      if (live.has(g)) { retiredSourceGeos.delete(g); continue; } // 仍被未合并网格共享，交回常规 attrCand 流程保护
      if (g.userData.__cpuFreed || g.__retiredFreed || g.userData.__gpuBufDropped) { retiredSourceGeos.delete(g); continue; }
      g.__retiredFreed = true;
      const isKeep = !!g.userData.__keepCPU;
      const fb = freeGeometryAttrs(g, isKeep, !isKeep);
      if (isKeep) g.__partialDone = true;
      stats.retiredMB += fb / 1048576;
      stats.retiredGeos++;
      retiredSourceGeos.delete(g);
    }
    stats.retiredMB = +stats.retiredMB.toFixed(2);
    return freed;
  }
  // 预上传瘦身：把一个待渲染网格的几何体放进独立 1×1 离屏场景用 overrideMaterial 真实渲染一次，
  // WebGLGeometries.update 会创建该几何全部属性的 WebGLBuffer，bindingStates.setup 会创建 index 缓冲并绑定。
  // 上传完成后立即可安全释放 CPU TypedArray（dispose 已被拦截保证 GPU 缓冲永不删除），不必等首帧后再等巡检窗口，
  // 从而把加载期合批产生的 ~530MB CPU 顶点堆积压到几乎为零。
  let warmRT = null, warmScene = null, warmCam = null, warmMat = null;
  const warmBatchTmp = [];
  function ensureWarm() {
    if (warmRT) return;
    warmRT = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true });
    warmScene = new THREE.Scene();
    warmMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    warmScene.overrideMaterial = warmMat;
    warmCam = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  }
  function prewarmCandidates(items) {
    const list = [];
    const seen = new Set();
    for (const it of items) {
      if (!it) continue;
      const o = it.isMesh ? it : null;
      const g = o ? o.geometry : it; // allow Mesh or BufferGeometry (Mesh.geometry only — avoids reading mesh fields as geometry)
      if (!g || !g.isBufferGeometry || g.userData.__cpuFreed || g.userData.__anyCpuFreed || g.userData.__streamDetail || g.userData.__gpuBufDropped || seen.has(g)) continue;
      const mode = o ? geoMode(g, o) : (g.userData.__keepCPU ? 'skip' : 'free');
      if (mode !== 'free') continue;
      seen.add(g);
      list.push(g);
    }
    if (!list.length) return 0;
    DM('upload:'+list.length);
    ensureWarm();
    const prevRT = renderer.getRenderTarget();
    const prevXr = renderer.xr.enabled;
    let freedB = 0;
    try {
      if (prevXr) renderer.xr.enabled = false;
      renderer.setRenderTarget(warmRT);
      for (let i = 0; i < list.length; i += 24) {
        const slice = list.slice(i, i + 24);
        for (const g of slice) {
          try { if (!g.boundingBox) g.computeBoundingBox(); } catch (_) {}
          try { if (!g.boundingSphere) g.computeBoundingSphere(); } catch (_) {}
          const tm = new THREE.Mesh(g, warmMat);
          tm.frustumCulled = false;
          warmScene.add(tm);
          warmBatchTmp.push(tm);
        }
        renderer.render(warmScene, warmCam);
        for (const g of slice) {
          g.userData.__everInScene = true;
          g.userData.__gpuBufDropped = false;
          freedB += freeGeometryAttrs(g, false, true);
          for (const k of Object.keys(g.attributes || {})) attrCand.delete(g.attributes[k]);
          if (g.index) attrCand.delete(g.index);
        }
        for (const tm of warmBatchTmp) warmScene.remove(tm);
        warmBatchTmp.length = 0;
      }
    } catch (_) {
      for (const tm of warmBatchTmp) { try { warmScene.remove(tm); } catch (__) {} }
      warmBatchTmp.length = 0;
    } finally {
      try { renderer.setRenderTarget(prevRT); renderer.xr.enabled = prevXr; } catch (_) {}
    }
    return freedB / 1048576;
  }
  function prewarmFree(root) {
    if (!root || !root.traverse) return 0;
    const items = [];
    root.traverse(o => { if (o.isMesh && o.visible && !o.isInstancedMesh && o.geometry) items.push(o); });
    return prewarmCandidates(items);
  }
  window.TC.prewarmOne = (mesh) => prewarmCandidates([mesh]);
  window.TC.prewarmFree = prewarmFree;
  window.TC.dietRetired = dietRetired;

  setInterval(() => { try { sweep(); } catch (_) {} }, 1200);
  const readyPoll = setInterval(() => {
    // 必须等全部模型装载并合批完成后再做“全场景预热释放”：串行加载下首帧会先于后续模型到达，
    // 此时若提前释放尚未合批的几何 CPU 数组，后续合并读取会触发惰性恢复（lazyRestore 暴涨）并重新上传。
    if (typeof ready !== 'undefined' && ready && loadedCount >= MODEL_SPECS.length && !modelLoadFailed) {
      clearInterval(readyPoll);
      setTimeout(() => { try { prewarmFree(scene); } catch (_) {} try { sweep('force'); } catch (_) {} }, 300);
    }
  }, 300);

  window.TC.ramDiet = {
    stats, sweep, dietRetired, pendingAttrs: () => attrCand.size,
    debug: () => {
      const seenG = new Set(), seenA = new Set(), buckets = {};
      const addObj = o => {
        const g = o.geometry; if (!g || seenG.has(g.uuid)) return; seenG.add(g.uuid);
        const check = (a, tag) => {
          if (!a || a.__cpuArrayFreed || seenA.has(a)) return;
          seenA.add(a);
          if (!a.array) return;
          let k = 'other';
          const m = modeCache.get(g);
          if (a.usage === THREE.DynamicDrawUsage) k = 'dynamicUsage';
          else if (a.updateRanges && a.updateRanges.length) k = 'updateRanges';
          else if (g.userData.__keepCPU && (tag === 'position' || tag === 'index')) k = 'batchKeep_pos_idx';
          else if (m && m.mode === 'skip') k = 'policySkip';
          else if (attrCand.has(a)) k = 'inCand_pending';
          else k = 'undrawnOrUnsettled';
          buckets[k] = (buckets[k] || 0) + a.array.byteLength / 1048576;
        };
        for (const k of Object.keys(g.attributes || {})) check(g.attributes[k], k);
        check(g.index, 'index');
      };
      scene.traverse(addObj);
      const bOut = {};
      for (const [k, v] of Object.entries(buckets)) bOut[k] = +v.toFixed(1);
      bOut._retiredPendingGeos = retiredSourceGeos.size;
      return bOut;
    }
  };
}
if (TC.mobile) installMobileRamDiet();

let loadedCount = 0;
let modelLoadFailed = false;
const palaceRoots = [];
const texturesReady = matBank.ready.then(() => {
  if (TC.mobile) { try { TC.releaseAssetBlobs?.([...matBank.images.keys()]); } catch (_) {} }
  return true;
}, error => {
  modelLoadFailed = true;
  if (loadStatusEl) loadStatusEl.textContent = '贴图加载失败，请刷新重试。' + error.message;
  TC.fail(error);return false;
});
// R32.2 手机模型装载并发闸门：限制同时下载/解析的大 GLB 数量最多 2 个，避免多个大包 ArrayBuffer 与解压缓冲同时驻留。
// 桌面保持原样一次性并发装载，逻辑零变化。
let activeMobileLoads = 0;
const mobileLoadQueue = [];
function pumpMobileLoads() {
  // 手机端严格串行：一个模型的下载→解压→解析→合批→预上传全部完成后再开始下一个，
  // 从结构上杜绝“多个大包解码数组 + 合批副本 + GPU 缓冲”同时驻留。
  while (activeMobileLoads < 1 && mobileLoadQueue.length) {
    const job = mobileLoadQueue.shift();
    activeMobileLoads++;
    job();
  }
}
MODEL_SPECS.forEach((spec) => {
  DM('model:'+spec.file);
  const startLoad = (onDone) => gltfLoader.load(
    `assets/models_opt/${spec.file}`,
    async (gltf) => {
     try {
      const root = gltf.scene;
      DM('parsed:'+spec.file);
      if (TC.mobile) mobileModelRoots.push(root);
      if (spec.group === bjGroup) root.userData.__file = spec.file;
      const affordableShadow = spec.group === bjGroup && spec.file !== 'fc_trees.glb';
      matBank.applyToObject(root, spec.cast && (!IS_FAST || affordableShadow), spec.recv);
      if (spec.group === bjGroup) { palaceCraft.register(root); fineAssets.register(root); mountHardware(root,matBank);root.traverse(o=>{
       if(IS_FAST&&o.isMesh&&!o.isInstancedMesh&&o.geometry.index?.count>=16500&&/^(Taihe_|Inner_axis|Inner_and_outer|Gate_of_|Meridian_gate|Imperial_garden)/.test(o.name)){
          o.updateWorldMatrix(true,false);
          if(IS_FAST&&o.matrixWorld.equals(new THREE.Matrix4())){batchList.push(o);o.geometry.userData.__keepCPU=true}
       }
       if(!o.isInstancedMesh||!['Cast domes','Escutcheons','Ring pulls'].includes(o.name))return;
       const s=o.boundingSphere;if(!s)return;
       distanceLimit(o,s.center.z,HIGH?126:IS_FAST?48:IS_BAKED?64:72,s.center.y,s.center.x,s.radius);
     }); }
        // Keep both original meshes until their replacement is ready. Tianyi is part of the garden.
        if(spec.file==='fc_inner_jingshan.glb'&&!TC.hdLite){
          const pair=['E','W'].map(side=>root.getObjectByName('Tianyi_Xiezhi_'+side));
          if(pair.every(Boolean)) gltfLoader.load('assets/fine/xiezhi-medium.glb', gl=>{
            pair.forEach((old,i)=>{
              const replacement=gl.scene.clone();
              replacement.name='R16D_Tianyi_'+(i?'W':'E');
              replacement.position.set(i?-4.576:4.576,1.10,-372.44);
              replacement.traverse(p=>{if(p.isMesh){p.castShadow=p.receiveShadow=true;p.material.envMapIntensity=1.15;}});
              old.parent.add(replacement);distanceLimit(replacement,replacement.position.z,280,7,replacement.position.x);
              old.visible=false; TC.markShadowDirty();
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
      if ((IS_BAKED || IS_BALANCED_DESKTOP || (HIGH&&!TC.mobile)) && spec.group === bjGroup && ['fc_walls_wumen.glb', 'fc_outer_court.glb', 'fc_inner_jingshan.glb', 'fc_south_zuzhe.glb'].includes(spec.file)) {
        if (!TC.mobile) mergeStaticRoot(root, matBank);
        else await enqueueMobileMerge(() => mergeStaticRootMobile(root, matBank));
        DM('merged:'+spec.file);
      }
      spec.group.add(root);
      if (TC.hdLite && spec.group === bjGroup && liteLayerState.palace && !litePalaceVisible(spec.file, liteLayerState.palace)) root.visible = false;
      if (spec.group === bjGroup) palaceRoots.push(root);
      if(spec.file==="fc_base_moat.glb" && squareContext?.visible) squareContext.userData.setAprons(true);
      loadedCount++;
      if (modelLoadFailed) return;
      const pct = Math.round((loadedCount / MODEL_SPECS.length) * (BJ?72:92));
      if (loadBarEl) loadBarEl.style.width = `${pct}%`;
      if (loadStatusEl) loadStatusEl.textContent = `已读取本章建筑  ${loadedCount}/${MODEL_SPECS.length} (${pct}%)`;
      if (loadedCount === MODEL_SPECS.length) {
        Promise.all([texturesReady, fineAssets.start(),skyEnv.daylightReady]).then(async ([ok]) => {
          if(ok){if(BJ&&!(TC.mobile&&!IS_FAST))await squareContext.userData.ready;
          if((IS_BAKED||IS_BALANCED_DESKTOP)&&BJ&&squareContext){
            if(!TC.mobile)mergeStaticRoot(squareContext,matBank);
            else await enqueueMobileMerge(() => mergeStaticRootMobile(squareContext, matBank));
          }
          // R27 P0（R28 扩展到桌面均衡档）：加载遮罩内预取全部特写/近景陈设 LOD，并预热宫城近景材质分支与贴图。
          // R28 加固：相机/材质/瓦棱可见性统一在 finally 恢复并标脏阴影，任何异常都不会污染首帧状态。
          const __doWarm = IS_BAKED && BJ && !TC.mobile && !TC.hdLite;
          if(__doWarm){
            const __sv={p:camera.position.clone(),q:camera.quaternion.clone(),t:controls.target.clone()};
            let __detailOn=false,__moved=false;
            try{
              if(!TC.closing){
                TC.loadingWarmup=true;
                try{ await fineAssets.prefetch?.(); }finally{ TC.loadingWarmup=false; }
                await yieldMain();
                if(!TC.closing){
                  const __warmTex = new Set();
                  const __warmUpload = async () => {
                    const __newTex=[];
                    scene.traverse(o => {
                      if(!o.isMesh) return;
                      for (const m of (Array.isArray(o.material) ? o.material : [o.material])) {
                        if(!m) continue;
                        for (const k of ['map','normalMap','roughnessMap','metalnessMap','emissiveMap','aoMap','alphaMap','bumpMap','specularMap','lightMap']){
                          const t = m[k];
                          if(t && t.isTexture && !__warmTex.has(t)){ __warmTex.add(t); __newTex.push(t); }
                        }
                      }
                    });
                    for (const t of __newTex){
                      if(TC.closing)break;
                      // 逐张让出主线程，避免核显/低速CPU上一次性上传几十张大贴图造成页面假死。
                      await yieldMain();
                      try{renderer.initTexture(t)}catch(_){}
                    }
                    await yieldMain();
                  };
                  if(loadStatusEl)loadStatusEl.textContent='正在上传宫城高清贴图…';
                  await yieldMain();
                  const __warmRT=renderer.getRenderTarget(),__warmFace=renderer.getActiveCubeFace(),__warmMip=renderer.getActiveMipmapLevel();
                  try{
                    // RenderPass 写入 composer.readBuffer（线性色彩），按屏幕目标编译会缓存错误的一组色调映射程序。
                    if(composer)renderer.setRenderTarget(composer.readBuffer);
                    matBank.setPalaceDetail(true);__detailOn=true;
                    fineAssets.update(camera,currentMode,canvas.height,false,true);
                    await __warmUpload();
                    if(loadStatusEl)loadStatusEl.textContent='正在编译宫城高清材质…';
                    await yieldMain();
                    await renderer.compileAsync(scene,camera);
                    await yieldMain();
                    // 临时把相机移到全景机位，强制显示全部琉璃瓦棱网格并离屏绘制一帧，提前上传高面数网格缓冲。
                    camera.position.set(0,620,1450); controls.target.set(0,10,120); camera.lookAt(controls.target); camera.updateMatrixWorld();__moved=true;
                    try{
                      const __warmEye=camera.position.clone();__warmEye.y/=bjGroup.scale.y;
                      matBank.updateTileRows(__warmEye, canvas.height*1000, true);
                      if(loadStatusEl)loadStatusEl.textContent='正在预热宫城全景…';
                      await yieldMain();
                      if(composer) composer.render(); else renderer.render(scene,camera);
                    }finally{
                      camera.position.copy(__sv.p); camera.quaternion.copy(__sv.q); controls.target.copy(__sv.t); camera.updateMatrixWorld();__moved=false;
                    }
                    await yieldMain();
                    matBank.setPalaceDetail(false);__detailOn=false;
                    fineAssets.update(camera,currentMode,canvas.height,false,false);
                    await __warmUpload();
                    await renderer.compileAsync(scene,camera);
                    await yieldMain();
                  }finally{
                    renderer.setRenderTarget(__warmRT,__warmFace,__warmMip);
                  }
                }
              }
            }catch(_){
            }finally{
              if(__moved){camera.position.copy(__sv.p);camera.quaternion.copy(__sv.q);controls.target.copy(__sv.t);camera.updateMatrixWorld();}
              if(__detailOn){try{matBank.setPalaceDetail(false)}catch(_){}}
              try{fineAssets.update(camera,currentMode,canvas.height,false,false)}catch(_){}
              try{
                const __eye=camera.position.clone();__eye.y/=bjGroup.scale.y;
                matBank.updateTileRows(__eye,canvas.height,true);
              }catch(_){}
              if(!TC.closing){TC.markShadowDirty?.();TC.wake?.(640);}
            }
          }
          // 只要桌面端确实进入最高画质就执行预热；自动独显识别只用于门户默认档提示，不能决定手动选择是否生效。
          const warmUltra=BJ&&HIGH&&!TC.mobile;
          if(warmUltra&&!TC.closing){
            draco.releaseIdle();
            if(loadStatusEl)loadStatusEl.textContent='正在准备宫城近景、树影与水面倒影…';
            await new Promise(done=>setTimeout(done,0));
          }
          if(BJ && !TC.mobile && !TC.hdLite && (IS_BAKED || IS_BALANCED_DESKTOP || warmUltra) && !TC.closing) {
            // R28 traces: incense/jialiang, carved fittings, pillars, willow and bracket pools.
            const ids=warmUltra ? ['fc_taihe','fc_courtyard','fc_steps','fc_eaves','fc_three_halls',
              'fc_taihemen','fc_knocker','fc_shenwumen','fc_corner','fc_beasts','fc_column','fc_kaogongji']
              : IS_BAKED ? ['fc_taihe','fc_steps','fc_knocker','fc_column','fc_shenwumen','fc_boughs','fc_kaogongji','sq_memorial','fc_corner','fc_taihemen','fc_beasts','fc_axis','fc_bridge','fc_lion']
              : ['fc_joint','fc_taihe','fc_shenwumen','fc_column'];
            const old={p:camera.position.clone(),q:camera.quaternion.clone(),t:controls.target.clone(),
              palace:palaceShot,detail:matBank.palaceDetail,near:camera.near,lines:kaogongji.root.visible};
            const sync=detail=>{
              camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
              const eye=camera.position.clone();eye.y/=bjGroup.scale.y;
              matBank.setPalaceDetail(detail);
              updateWillows?.(0,eye);adjustLOD(eye);cullCells(performance.now());
              if(squareContext?.visible)gateTick(0,eye);
              matBank.updateTileRows(eye,detail&&composer?composer.readBuffer.height:canvas.height,true);
              skyEnv.update(0,camera,controls.target,currentMode,detail,!palaceShot);
              palaceCraft.update(camera,palaceShot);
              fineAssets.update(camera,currentMode,canvas.height,false,detail);
            };
            try {
              const views=ids.map(id=>SHOTS.find(s=>s.id===id));
              // During a flight the middle-distance bronze and drip-edge batches can use
              // programs absent from both endpoints. These poses never enter the tour.
              if(warmUltra || (IS_BAKED && TC.rich))views.push(
                {pos:[0,8,431],target:[0,3,334]},
                {pos:[-359,24,443],target:[-359,15,471.145]}
              );
              if(IS_BAKED && TC.rich)views.push(
                {pos:[-21,7,232],target:[-21,1,171],modern:true},
                {pos:[-16,12,137],target:[-16,10,119],modern:true}
              );
              for(const shot of views){
                if(TC.closing)break;
                if(!shot)continue;
                camera.position.fromArray(shot.pos);controls.target.fromArray(shot.target);
                camera.lookAt(controls.target);
                camera.near=THREE.MathUtils.clamp(controls.getDistance()*.017,.12,48);
                palaceShot=!shot.modern&&!outsidePalace.has(shot.id);
                kaogongji.root.visible=!!shot.autoKaogongji;
                sync((IS_BAKED||warmUltra)&&palaceShot);
                // Depth shaders for cutout foliage, fittings and scan meshes are first
                // requested by WebGLShadowMap, not renderer.compile(). Exercise the real pass.
                if((IS_BAKED||warmUltra) && renderer.shadowMap.enabled){
                  skyEnv.updateShadow(true,false);
                  renderer.shadowMap.needsUpdate=true;
                }
                treeDraw?.update(camera,bjGroup,skyEnv.shadowVolume(),skyEnv.reflecting());
                if(loadStatusEl)loadStatusEl.textContent=`正在准备机位预览 ${stats29.prewarm+1}/${views.length}…`;
                await yieldMain();
                if(composer)composer.render();else renderer.render(scene,camera);
                stats29.prewarm++;
                if(warmUltra && renderer.getContext().isContextLost())throw Error('最高画质预热期间上下文丢失');
                await yieldMain();
              }
            } finally {
              kaogongji.root.visible=old.lines;
              palaceShot=old.palace;camera.position.copy(old.p);camera.quaternion.copy(old.q);
              controls.target.copy(old.t);camera.near=old.near;matBank.setPalaceDetail(old.detail);
              camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
              if(!TC.closing){
                sync(old.detail);
                if(renderer.shadowMap.enabled)skyEnv.updateShadow(true,false);
                TC.markShadowDirty();
              }
            }
          }
          if(TC.hdLite && BJ && !TC.closing){
            // 低显存兼容：只做一次异步着色器编译，不预取全部近景、不做 18 机位/夜景预热。
            if(loadStatusEl)loadStatusEl.textContent='正在编译高清场景…';
            await yieldMain();
            const target=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel();
            try{
              if(composer)renderer.setRenderTarget(composer.readBuffer);
              await renderer.compileAsync(scene,camera);
            }catch(_){
            }finally{
              renderer.setRenderTarget(target,face,mip);
            }
            await yieldMain();
          }
          // Avoid retaining decoder scratch heaps during shader compilation and texture upload.
          // The parsed models, original texture dimensions and all cache entries stay intact.
          if(BJ&&!IS_FAST){
            draco.releaseIdle();
            await new Promise(done=>setTimeout(done,0));
          }
          if(TC.closing)return;
          if((HIGH||TC.rich) && BJ && !TC.mobile && !TC.hdLite){
            // RenderPass draws linear colour into the composer's buffer. Compiling against
            // the screen would cache different tone mapping and output-colour programs.
            const target=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel();
            try{
              if(composer)renderer.setRenderTarget(composer.readBuffer);
              // The aerial opening uses the base palace materials. A first night visit
              // inside the palace also needs the close-up material set.
              if(warmUltra){
                const detail=matBank.palaceDetail;
                try{
                  matBank.setPalaceDetail(!detail);
                  await skyEnv.primeLamps(camera);
                }finally{matBank.setPalaceDetail(detail);}
              }
              await yieldMain();
              await skyEnv.primeLamps(camera);
            }finally{
              renderer.setRenderTarget(target,face,mip);
            }
          }
          if(loadStatusEl)loadStatusEl.textContent='模型已就绪，正在绘制首帧…';if(loadBarEl)loadBarEl.style.width='100%';
          // R31 视觉补丁：下槛暗壳共面闪黑、御花园铜鼎纯黑，必须在首帧之前完成
          try{scheduleVisualPatches(scene);}catch(err){console.warn('视觉补丁未生效',err)}
          ready=true;DM('firstframe');wake(900);
          // Reserve the not-yet-opened study objects only AFTER the first frame is on screen,
          // so the first screen never waits for the rest of the edition (phones skip it in boot.js).
          if(!TC.mobile)setTimeout(()=>{if(!TC.closing)Promise.resolve(TC.complete?.()).catch(()=>{})},0)}
        }).catch(err => {
          console.error('陈设模型加载失败', err);
          TC.fail(err);
        });
      }
     } finally {
      onDone();
     }
    },
    undefined,
    (err) => {
      console.error('[GLB LOAD ERR]', spec.file, err);
      modelLoadFailed = true;
      if (loadStatusEl) {
        loadStatusEl.textContent = '模型加载失败，请刷新重试。文件 ' + spec.file;
      }
      onDone();
    }
  );
  if (!TC.mobile) { startLoad(() => {}); return; }
  mobileLoadQueue.push(() => startLoad(() => { activeMobileLoads--; pumpMobileLoads(); }));
  pumpMobileLoads();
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
        isVoiceEnabled=false;updateAudioBtn();window.TCPhone?window.TCPhone.tip('浏览器未允许播放，请再点一次配音。'):0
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
// R31 hdLite：只让当前镜头实际需要的建筑群占用 GPU 顶点缓冲。
// modern 机位需要广场与天安门外立面；其中 fc_joint/fc_square 还需整座宫城，
// 其余天安门近景只需南轴（天安门城楼、太庙、社稷坛）与两侧可见树群。（fc_walls_wumen 含端门等后方建筑）
// 仅释放 GPU 缓冲，CPU 数据与材质原样保留，返回时由 Three 自动重新上传，不改变画面。
const LITE_SOUTH_PALACE = /^fc_(south_zuzhe|trees)\.glb$/;
const LITE_HEAVY_PALACE = /^fc_(walls_wumen|outer_court|inner_jingshan|south_zuzhe|trees)\.glb$/;
const liteLayerState = { square: null, palace: null };
function litePalaceVisible(file, mode) {
  if (!LITE_HEAVY_PALACE.test(file)) return true;
  if (mode === 'all') return true;
  if (mode === 'south') return LITE_SOUTH_PALACE.test(file);
  return false;
}
function liteLayer(which, on) {
  if (!TC.hdLite || !BJ || liteLayerState[which] === on) return;
  liteLayerState[which] = on;
  if (which === 'square') {
    if (!squareContext) return;
    squareContext.visible = on;
    if (!on) squareContext.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    stats29.liteEvict = { ...(stats29.liteEvict || {}), squareOff: TC.hdLite, last: which + ':' + on };
    return;
  }
  for (const c of bjGroup.children) {
    const f = c.userData?.__file;
    if (!f || !LITE_HEAVY_PALACE.test(f)) continue;
    const vis = litePalaceVisible(f, on);
    c.visible = vis;
    if (!vis) c.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
  }
  stats29.liteEvict = { ...(stats29.liteEvict || {}), palaceMode: on, last: which + ':' + on };
}
function selectShot(shotId, triggerVoice = true, instantCam = false) {
  DM('shot:'+shotId);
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
  const liteSqNeed = !!s.modern;
  const litePalaceMode = s.id.startsWith('sq_') ? 'none' : ((s.id==='fc_joint'||s.id==='fc_square'||!s.modern) ? 'all' : 'south');
  if (squareContext) {
    squareContext.visible = TC.hdLite ? liteSqNeed : true;
    squareContext.userData.apronCount=squareContext.userData.setAprons(true);
  }
  if (TC.hdLite && BJ) { if (s.modern) fineAssets.trimNonFar?.(); liteLayer('square', liteSqNeed); liteLayer('palace', litePalaceMode); }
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
      window.TCPhone?window.TCPhone.tip('配音暂不可用，三维场景可继续浏览。'):0;updateAudioBtn();return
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

const tierLabels = { 'baked-hd': '🖼 贴图模式（高清版）', baked: '🖼 贴图模式', ultra: '🏔 最高画质', fast: '⚡ 轻量模式' };
const tierShort = { 'baked-hd': '贴图模式（高清版）', baked: '贴图模式', ultra: '最高画质', fast: '轻量模式' };
const tierOrder = ['ultra', 'baked-hd', 'baked', 'fast'];
if (btnQuality) {
  const currentTier = TC.tier || QUALITY_TIER;
  btnQuality.textContent = tierLabels[currentTier] || tierLabels[QUALITY_TIER];
  btnQuality.title = `当前：${tierShort[currentTier] || tierShort[QUALITY_TIER]}。点击切换下一档画质`;
  btnQuality.addEventListener('click', () => {
    if(TC.fixed)return;
    const current = TC.tier || QUALITY_TIER;
    let choices=tierOrder.filter(t=>TC.choices().includes(t));
    if(TC.mobile&&choices.length>1)choices=choices.filter(t=>t!=='ultra');
    if(choices.length<=1){btnQuality.textContent='离线 · '+(tierLabels[current] || tierLabels[QUALITY_TIER]);return}
    const at = choices.indexOf(current);
    const next=choices[(at < 0 ? 0 : at + 1) % choices.length];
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
  const isFs = (TC.mobile&&window.TCPhone)?TCPhone.active():!!(document.fullscreenElement || document.webkitFullscreenElement);
  document.body.classList.toggle('is-fullscreen', isFs);
  if (btnFullscreen) {
    btnFullscreen.textContent = isFs ? '✕ 退出全屏' : TC.mobile?'全屏横屏':'⛶ 全屏';
    btnFullscreen.classList.toggle('active', isFs);
  }
  applyViewportScale();
}
function toggleFullscreen() {
  if(TC.mobile&&window.TCPhone){TCPhone.toggle();return}
  const isFs = (TC.mobile&&window.TCPhone)?TCPhone.active():!!(document.fullscreenElement || document.webkitFullscreenElement);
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
  __scene: scene, __camera: camera, __THREE: THREE, __renderer: renderer, __controls: controls,
  fineStatus: fineAssets.status,
  warmFine: () => {
    if (!renderer) return;
    const seen = new Set();
    scene.traverse(o => {
      if (!o.isMesh) return;
      for (const m of (Array.isArray(o.material) ? o.material : [o.material])) {
        if (!m) continue;
        for (const k of ['map','normalMap','roughnessMap','metalnessMap','emissiveMap','aoMap','alphaMap','bumpMap','specularMap','lightMap']) {
          const t = m[k];
          if (t && t.isTexture && !seen.has(t)) { seen.add(t); try { renderer.initTexture(t); } catch (_) {} }
        }
      }
    });
    try { renderer.compile(scene, camera); } catch (_) {}
    TC.markShadowDirty?.(); TC.wake?.(640);
  },
  __sqVis: (name, v) => { const c = squareContext?.getObjectByName(name); if (c) { c.visible = v; wake(1500); } },
  __sqList: () => squareContext ? squareContext.children.map(c => c.name) : [],
  // 兼容旧测试脚本：R28 已移除广场启发式隐藏，开关不再改变显隐。
  __setOcc: () => {},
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
  markShadowDirty: TC.markShadowDirty,
  stats29: ()=>({...stats29,rich:!!TC.rich,hdLite:!!TC.hdLite,nightLights:skyEnv.activeLamps()}),
  prof: ()=>{const out={};for(const k in __pf){const p=__pf[k];out[k]={n:p.n,avg:+(p.sum/p.n).toFixed(2),max:+p.max.toFixed(1)}}return out},
  profReset: ()=>{for(const k in __pf)delete __pf[k]},
  drawStats: (top = 20) => {
    const rows = __lastDraws;
    const agg = new Map(); let total = 0, calls = 0;
    for (const r of rows) { total += r.tris; calls++; agg.set(r.name + '|' + r.mat, (agg.get(r.name + '|' + r.mat) || 0) + r.tris); }
    const byRoot = {};
    for (const r of rows) { const k = r.root || '?'; const v = byRoot[k] || (byRoot[k] = { root: k, calls: 0, tris: 0 }); v.calls++; v.tris += r.tris; }
    return { calls, tris: total, top: [...agg.entries()].map(([k, tris]) => ({ key: k, tris })).sort((a, b) => b.tris - a.tris).slice(0, top), byRoot: Object.values(byRoot).sort((a, b) => b.tris - a.tris).slice(0, top) };
  },
  sceneStats: (top = 25) => {
    scene.updateMatrixWorld();camera.updateMatrixWorld();
    const f=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const rows=[];
    scene.traverse(o=>{
      if(!o.isMesh && !o.isPoints && !o.isLine) return;
      let p=o;while(p&&p.visible!==false)p=p.parent;if(p)return;
      const g=o.geometry;if(!g||!g.attributes||!g.attributes.position)return;
      const per=(g.index?g.index.count:g.attributes.position.count)/3;
      const count=o.isInstancedMesh?o.count:1;
      if(!count)return;
      let root=o;while(root.parent&&root.parent!==bjGroup&&root.parent!==scene&&root.parent!==squareContext)root=root.parent;
      let bs=g.boundingSphere;if(!bs){g.computeBoundingSphere();bs=g.boundingSphere}
      let inv=false;
      if(bs){const s=bs.clone();if(o.isInstancedMesh){s.center.applyMatrix4(o.matrixWorld);s.radius*=o.matrixWorld.getMaxScaleOnAxis()*1.2}else s.applyMatrix4(o.matrixWorld);inv=f.intersectsSphere(s)}
      const m=Array.isArray(o.material)?null:o.material;
      const prims=Array.isArray(o.material)?o.material.length:(g.groups?.length?g.groups.filter(x=>x.count>0).length:1)||1;
      rows.push({name:o.name||'',root:root?.name||'',parent:o.parent?.name||'',tris:Math.round(per*count),per:Math.round(per),inst:o.isInstancedMesh?o.count:0,draws:prims,mat:m?.type||'multi',matName:m?.name||'',cast:o.castShadow,alpha:(m?.alphaTest||0)>0,tr:(m?.transparent?1:0),inView:inv});
    });
    rows.sort((a,b)=>b.tris-a.tris);
    const byRoot={};for(const r of rows){const k=r.root||'?';const v=byRoot[k]||(byRoot[k]={root:k,meshes:0,draws:0,tris:0,viewMeshes:0,viewDraws:0,viewTris:0});v.meshes++;v.draws+=r.draws;v.tris+=r.tris;if(r.inView){v.viewMeshes++;v.viewDraws+=r.draws;v.viewTris+=r.tris}}
    const agg=Object.values(byRoot).sort((a,b)=>b.viewTris-a.viewTris);
    return {visibleMeshes:rows.length,totalTris:rows.reduce((s,r)=>s+r.tris,0),top:rows.slice(0,top),byRoot:agg.slice(0,top),byMat:Object.values(rows.reduce((m,r)=>{const k=r.matName||r.mat;const v=m[k]||(m[k]={mat:k,draws:0,tris:0,viewDraws:0,viewTris:0});v.draws+=r.draws;v.tris+=r.tris;if(r.inView){v.viewDraws+=r.draws;v.viewTris+=r.tris}return m},{})).sort((a,b)=>b.viewTris-a.viewTris).slice(0,12)};
  },
  texInventory: (top = 40) => {
    const seen = new Map(), bySource = new Map();
    const add = (tex, where) => {
      if (!tex || !tex.isTexture) return;
      if (!seen.has(tex.uuid)) seen.set(tex.uuid, { tex, uses: [] });
      seen.get(tex.uuid).uses.push(where);
    };
    const visitMat = (m, where) => {
      if (!m) return;
      for (const k of ['map','normalMap','roughnessMap','metalnessMap','alphaMap','emissiveMap','aoMap','bumpMap','displacementMap','specularMap','envMap']) add(m[k], where + '.' + k);
    };
    scene.traverse(o => {
      if (!o.isMesh && !o.isInstancedMesh && !o.isSprite) return;
      if (Array.isArray(o.material)) o.material.forEach((m,i)=>visitMat(m, o.name || ('mesh#'+o.id) + '['+i+']'));
      else visitMat(o.material, o.name || ('mesh#'+o.id));
    });
    add(scene.environment, 'scene.environment');
    if (skyEnv.envMap) add(skyEnv.envMap, 'sky.envMap');
    const rows = [];
    for (const { tex, uses } of seen.values()) {
      const src = tex.source || tex;
      const img = src.data || tex.image;
      const w = img?.width || 0, h = img?.height || 0;
      const bpp = 4;
      const base = w * h * bpp;
      const mips = tex.generateMipmaps ? base * 4 / 3 : base;
      const key = src.uuid || ('t:' + tex.uuid);
      if (!bySource.has(key)) bySource.set(key, { w, h, base: 0, mips: 0, count: 0, uses: [] });
      const rec = bySource.get(key);
      rec.count++; rec.base = Math.max(rec.base, base); rec.mips = Math.max(rec.mips, mips);
      rec.uses.push(...uses.slice(0, 2));
      rows.push({ uuid: tex.uuid, source: key, name: tex.name || '', w, h, baseMB: +(base / 1048576).toFixed(2), mipsMB: +(mips / 1048576).toFixed(2), uses: uses.slice(0, 2), srcData: !!src.data });
    }
    rows.sort((a, b) => b.mipsMB - a.mipsMB);
    const sources = [...bySource.entries()].map(([k, v]) => ({ source: k, ...v, baseRange: [0], uses: v.uses.slice(0, 2) }));
    return {
      textures: seen.size, sources: sources.length,
      baseMB: +(sources.reduce((s, x) => s + x.base, 0) / 1048576).toFixed(2),
      mipsMB: +(sources.reduce((s, x) => s + x.mips, 0) / 1048576).toFixed(2),
      bufferTextures: rows.filter(r => r.srcData).length,
      top: rows.slice(0, top), topSources: sources.sort((a, b) => b.mips - a.mips).slice(0, top).map(x => ({ ...x, baseMB: +(x.base / 1048576).toFixed(2), mipsMB: +(x.mips / 1048576).toFixed(2) }))
    };
  },
  geoInventory: (top = 30) => {
    const seen = new Set(), rows = [], byRoot = {};
    let totalBytes = 0;
    scene.updateMatrixWorld();
    scene.traverse(o => {
      if (!o.isMesh && !o.isPoints && !o.isLine) return;
      const g = o.geometry; if (!g || seen.has(g.uuid)) return;
      seen.add(g.uuid);
      let bytes = 0, verts = 0, tris = 0;
      for (const a of Object.values(g.attributes || {})) {
        const arr = a.array || a.data?.array || a.data;
        if (arr?.byteLength) bytes += arr.byteLength;
        if (a.itemSize === 3 && a.count) verts = Math.max(verts, a.count);
      }
      if (g.index?.array?.byteLength) bytes += g.index.array.byteLength;
      if (g.index?.count) tris = g.index.count / 3;
      let root = o; while (root.parent && root.parent !== bjGroup && root.parent !== rmGroup && root.parent !== scene && root.parent !== squareContext) root = root.parent;
      const rootKey = root === squareContext ? 'squareContext' : (root.userData?.__file || root.name || '?');
      const rec = byRoot[rootKey] || (byRoot[rootKey] = { root: rootKey, geos: 0, cpuMB: 0, verts: 0, tris: 0 });
      rec.geos++; rec.cpuMB += bytes / 1048576; rec.verts += verts; rec.tris += tris;
      totalBytes += bytes;
      rows.push({ name: o.name || '', root: rootKey, cpuMB: +(bytes / 1048576).toFixed(2), verts: Math.round(verts), tris: Math.round(tris), attrs: Object.keys(g.attributes || {}).join(','), indexed: !!g.index });
    });
    rows.sort((a, b) => b.cpuMB - a.cpuMB);
    return { geometries: seen.size, cpuMB: +(totalBytes / 1048576).toFixed(2), byRoot: Object.values(byRoot).map(r => ({ ...r, cpuMB: +r.cpuMB.toFixed(2) })).sort((a, b) => b.cpuMB - a.cpuMB), top: rows.slice(0, top) };
  },
  hier: (minTris = 50000) => {
    scene.updateMatrixWorld(true);
    const stat = (o) => { let m = 0, tris = 0; const b = new THREE.Box3();
      o.traverse(x => { if (!x.isMesh) return; m++; const g = x.geometry; if (!g?.attributes?.position) return;
        const per = (g.index ? g.index.count : g.attributes.position.count) / 3 * (x.isInstancedMesh ? x.count : 1); tris += per;
        if (!g.boundingBox) g.computeBoundingBox(); if (!g.boundingBox) return;
        const bb = g.boundingBox.clone();
        if (x.isInstancedMesh) { const c = bb.getCenter(new THREE.Vector3()).applyMatrix4(x.matrixWorld); const r = bb.getSize(new THREE.Vector3()).length() * .5 * x.matrixWorld.getMaxScaleOnAxis(); bb.setFromCenterAndSize(c, new THREE.Vector3(r * 2, r * 2, r * 2)); } else bb.applyMatrix4(x.matrixWorld);
        b.union(bb); });
      const f = v => +v.toFixed(1);
      return { name: (o.name || '(anon)').slice(0, 46), m, tris: Math.round(tris), x: [f(b.min.x), f(b.max.x)], y: [f(b.min.y), f(b.max.y)], z: [f(b.min.z), f(b.max.z)] }; };
    const out = [];
    for (const r of palaceRoots) { const s = stat(r); s.name = (r.userData.__file || r.name || '') + ' :: ' + s.name; out.push({ grp: 'bjRoot', ...s, kids: r.children.map(stat).filter(k => k.tris >= minTris || k.m > 1).sort((a, b) => b.tris - a.tris).slice(0, 30) }); }
    if (squareContext) { const s = stat(squareContext); out.push({ grp: 'square', ...s, kids: squareContext.children.map(c => { const k = stat(c); if (/Tiananmen/.test(c.name)) k.grand = c.children.map(stat).sort((a, b) => b.tris - a.tris).slice(0, 40); return k; }).filter(k => k.tris >= minTris || k.m > 1).sort((a, b) => b.tris - a.tris).slice(0, 40) }); }
    return out;
  },
};

// ---------- 9. ANIMATION LOOP + LIVE FPS METER ----------
const clock = new THREE.Clock();
const __freezeTime = /[?&]freeze=1/.test(location.search);
let fpsFrames = 0, fpsAccum = 0;
const fpsBadge = document.getElementById('fps-badge');

let lastShadowRender=-Infinity;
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
controls.addEventListener('start',()=>{
  interactive=true;
  // Shot-specific visibility is valid only until the user moves the camera.
  if (!userMoved && TC.hdLite && BJ && ready) {
    liteLayer('palace','all');
    liteLayer('square',true);
    TC.markShadowDirty?.();
  }
  userMoved=true;
  wake();
});
controls.addEventListener('change',()=>{wake(350);settle=performance.now()+114});
controls.addEventListener('end',()=>{interactive=false;wake(640)});
for(const type of ['pointerdown','keydown','wheel','click','visibilitychange'])document.addEventListener(type,()=>wake(820),{passive:true});
const stage=window.__TWIN_CITIES__;
TC.warmFine=stage.warmFine;
for(const k of ['setCam','setMood','selectShot','setPins','setCutaway','setKaogongji']){
 const original=stage[k];stage[k]=(...a)=>{wake(820);return original(...a)}
}
stage.inspect=()=>({ready,city:currentMode,shot:currentShotId,cam:camera.position.toArray(),target:controls.target.toArray(),
   mode:currentMood,drawn:painted,motion:TC.motion,scale,simultaneous:BJ&&!!squareContext?.visible&&bjGroup.visible,
   roots:scene.children.filter(n=>n===bjGroup||n===rmGroup).map(n=>n.name),
   width:canvas.width,height:canvas.height,pixelRatio:renderer.getPixelRatio(),aa:renderer.getContext().getContextAttributes()?.antialias,shadow:renderer.shadowMap.enabled,programs:renderer.info.programs?.length||0,render:{...renderer.info.render},mem:{...renderer.info.memory},gl:renderer.getContext().getError(),mobile:!!TC.mobile,asleep,
   stream:stream.status(),fine:fineAssets.status?.(),palace:palaceCraft.status?.(),network:TC.status(),models:MODEL_SPECS.map(m=>m.file),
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
$id('atlas-button').onclick=()=>location.assign('../atlas/index.html?city='+TC.city+'&shot='+currentShotId+'&quality='+(TC.tier||TC.quality));
$id('btn-thermal').textContent='双城对读';$id('btn-thermal').title='打开轻量对读页';
$id('btn-quality').textContent=({'baked-hd':'🖼 贴图模式（高清版）',baked:'🖼 贴图模式',fast:'⚡ 轻量模式',ultra:'🏔 最高画质'})[TC.tier||QUALITY_TIER]||'🏔 最高画质';
if(TC.fixed){
  for(const id of ['btn-quality','btn-thermal','btn-pano'])$id(id).style.setProperty('display','none','important');
  $id('chapter-cover').href='../atlas/index.html?city='+TC.city+'&quality='+(TC.tier||TC.quality);
  $id('chapter-cover').textContent='‹ 本章图览';
}
if(!BJ){$id('btn-pano').hidden=true;$id('btn-pano').style.display='none'}
if(TC.weak&&!IS_FAST&&!IS_BAKED)$id('fps-badge').title='根据动作帧率调整屏幕分辨率';



const __pf=Object.create(null), __pfOn=/[?&]prof=1/.test(location.search);
let __lastDraws=[];
if(__pfOn){
  if(skyEnv.reflection)stage.referenceMirror=on=>{skyEnv.reflection.reference=!!on;wake(480)};
  const __origRBD=renderer.renderBufferDirect.bind(renderer);
  renderer.renderBufferDirect=function(cam,sc,geo,mat,obj,group){
    try{
      const total=geo.index?geo.index.count:geo.attributes.position.count;
      const drawn=Math.min(total,geo.drawRange?geo.drawRange.count:total);
      const cnt=obj.isInstancedMesh?obj.count:1;
      let root=obj;while(root.parent&&root.parent!==bjGroup&&root.parent!==scene&&root.parent!==squareContext)root=root.parent;
      __lastDraws.push({name:obj.name||'',root:root?.userData?.__file||root?.name||'',mat:mat?.name||mat?.type||'',tris:Math.round(drawn/3)*cnt,cnt});
    }catch(e){}
    const n=renderer.info.programs.length;
    const result=__origRBD(cam,sc,geo,mat,obj,group);
    if(ready && renderer.info.programs.length!==n){
      const extra=stats29.newPrograms??=[];
      if(extra.length<120)extra.push([currentShotId,obj.name,mat.name||mat.type,renderer.info.programs.length]);
    }
    return result;
  };
}
function __mark(k, fn) {
  if (!__pfOn) return fn();
  const t = performance.now(); const r = fn(); const d = performance.now() - t;
  const p = __pf[k] || (__pf[k] = { n: 0, sum: 0, max: 0 });
  p.n++; p.sum += d; if (d > p.max) p.max = d; return r;
}
const towerFlags = new THREE.Box3(new THREE.Vector3(-69,9,1042),new THREE.Vector3(69,38,1069));
const plazaFlag = new THREE.Box3(new THREE.Vector3(-14,17,1199),new THREE.Vector3(13,43,1228));
let lastGateMood='',lastGateTime=-1,lastBeds,gateInFrame=false;
function gateTick(time,eye){
 const beds=eye.y<115&&Math.abs(eye.z-1100)<390;
 const visible=beds&&(emphasize||clipper.intersectsBox(towerFlags)||clipper.intersectsBox(plazaFlag));
 const cadence=TC.mobile?1/11:(HIGH||TC.rich)?1/48:IS_BAKED?1/8:TC.weak||IS_FAST?1/13:1/25;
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
  const elapsed = __freezeTime ? 0 : clock.elapsedTime;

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

  // R28：移除 R27 按相机坐标整体隐藏广场对象的启发式规则（自由视角高机位会误藏纪念碑/国博/大会堂，
  // 且会覆写子项原始显隐）；广场对象一律按正常视锥裁剪绘制，画质与 R26 一致，ultra 不再受影响。
 if(BJ){__mark('willows',()=>updateWillows?.(elapsed,localEye));__mark('adjustLOD',()=>adjustLOD(localEye));__mark('cullCells',()=>cullCells(now));if(squareContext?.visible)__mark('gateTick',()=>gateTick(elapsed,localEye))}
  const palaceDetail = (QUALITY_TIER === 'ultra' || IS_BAKED) && currentMode === 'beijing' && palaceShot;
  __mark('setPalaceDetail',()=>matBank.setPalaceDetail(palaceDetail));
  __mark('tileRows',()=>matBank.updateTileRows(localEye, palaceDetail && composer ? composer.readBuffer.height : canvas.height, currentMode === 'beijing'));
  __mark('sky',()=>skyEnv.update(elapsed, camera, controls.target, currentMode, palaceDetail, !palaceShot));
  camera.updateMatrixWorld();
  __mark('palaceCraft',()=>palaceCraft.update(camera, currentMode === "beijing" && palaceShot));
  __mark('fine',()=>fineAssets.update(camera, currentMode, canvas.height, !!camAnim, palaceDetail));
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

  if(renderer.shadowMap.enabled){
    // A moving shadow camera and its map are one snapshot. Commit them together.
    const force=TC.shadowDirty||TC.sunKey!==currentMood||renderer.shadowMap.needsUpdate;
    const tracked=BJ&&!TC.mobile&&(HIGH||IS_BAKED||IS_BALANCED_DESKTOP);
    const refresh=tracked ? skyEnv.updateShadow(force,TC.motion) : force||now-lastShadowRender>=1800;
    if(refresh){
      TC.shadowDirty=false;TC.sunKey=currentMood;lastShadowRender=now;
      renderer.shadowMap.needsUpdate=true;stats29.shadows++;
    }
  }
  treeDraw?.update(camera,bjGroup,skyEnv.shadowVolume(),skyEnv.reflecting());
  if(__pfOn)__lastDraws=[];
  renderer.info.autoReset=false;renderer.info.reset();
  __mark('render',()=>{if (composer) composer.render(); else renderer.render(scene, camera);});

  if(++painted===1)TC.firstFrame();
  adapt(frameGap,now);
  fpsFrames++;
  fpsAccum += Math.min(frameTime,.15);
  if (fpsAccum >= 0.6) {
    if (fpsBadge&&!idle&&TC.motion) fpsBadge.textContent = `${Math.round(fpsFrames / fpsAccum)} FPS · ${tierShort[TC.tier||QUALITY_TIER]||(TC.tier||QUALITY_TIER).toUpperCase()}`;
    fpsFrames = 0; fpsAccum = 0;
  }
}
animate();










