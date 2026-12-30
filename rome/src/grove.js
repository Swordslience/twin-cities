import * as T from 'three';
import {treeFiles} from './treeAssets.js';
import {surveyGrove,placeGrove} from './treeKit.js';
import {frag} from './shaders.js';

// Rome grove shader grafted onto the native city TAIL (sun modes, smA/smB + smC local
// shadow cascade, GI bounce, grade, exposure, haze). Leaves use offline cluster normals,
// crown self-occlusion AO (driving native cavity/bounce), wrapped diffuse and bounded
// warm olive transmission / soft sheen. No extra blue-channel hard pull.
const HELPERS=frag.slice(frag.indexOf('float compareZ'),frag.indexOf('void main(){'));
let TAIL=frag.slice(frag.indexOf('float morning='));
TAIL=TAIL.replace('if(tint.w==7.)bounce*=.69;','bounce*=mix(vec3(1.),vec3(.96,1.0,.92),treeLeaf);');
TAIL=TAIL.replace('float nd=dot(n,sunDir),cosine=max(0.,nd);','float nd=dot(n,sunDir);float treeW=clamp((nd+.30)/1.30,0.,1.);treeW=treeW*treeW*(3.-2.*treeW);float cosine=mix(max(0.,nd),treeW,treeLeaf);');
TAIL=TAIL.replace('float lit=cosine*vis*(1.-.17*cavity);','float lit=cosine*vis*(1.-.17*cavity)*mix(1.,1.-.68*(1.-clamp(vAO,0.,1.)),treeLeaf);');
TAIL=TAIL.replace('res*=exposure*(1.-late*.10);',
`res*=exposure*(1.-late*.10);
 float treeBk=pow(clamp(dot(-v,sunDir),0.,1.),3.)*vis*smoothstep(.2,.95,aoF)*treeLeaf;
 float treeSh=pow(max(0.,dot(n,normalize(v+sunDir))),24.)*vis*aoF*treeLeaf;
 res+=vec3(0.0028+0.020*treeBk+0.024*treeSh,0.0037+0.026*treeBk+0.028*treeSh,0.0040+0.011*treeBk+0.018*treeSh);`);

const treeVert=`
uniform mat4 uPieceLocal;uniform vec3 uCrownC,uCrownR;
varying vec3 world;varying vec3 tn;varying vec2 st;varying vec3 tc;varying float vAO,vSeed;
#ifdef TREE_COLOR
attribute vec3 color;
#endif
void main(){
 vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);
 world=w.xyz;st=uv;
 #ifdef TREE_COLOR
 tc=color;
 #else
 tc=vec3(1.);
 #endif
 mat3 im=mat3(modelMatrix*instanceMatrix);
 tn=normalize(transpose(inverse(im))*normal);
 vec3 rp=(uPieceLocal*vec4(position,1.)).xyz;
 float dx=(rp.x-uCrownC.x)/max(uCrownR.x,.05),dy=(rp.y-uCrownC.y)/max(uCrownR.y,.05),dz=(rp.z-uCrownC.z)/max(uCrownR.z,.05);
 float rE=sqrt(dx*dx+dz*dz+.26*dy*dy);
 float shell=smoothstep(.25,1.12,rE);
 float hy=clamp(dy*.5+.5,0.,1.);
 vAO=mix(.08,1.,shell)*mix(.82,1.05,hy);
 vec3 tr=vec3(instanceMatrix[3][0],instanceMatrix[3][1],instanceMatrix[3][2]);
 vSeed=fract(sin(dot(tr,vec3(12.9898,78.233,37.719)))*43758.5453);
 gl_Position=projectionMatrix*viewMatrix*w;
}`;

const treeFrag=`
varying vec3 world;varying vec3 tn;varying vec2 st;varying vec3 tc;varying float vAO,vSeed;
uniform highp sampler2D smA,smB,smC;
uniform highp sampler3D gi;
uniform mat4 localMatrix;
uniform float localOn;
uniform sampler2D t13;
uniform mat4 sunMatrix,sun2;
uniform vec3 sunDir;
uniform float hazePower,exposure,sunMode,hasRoof,coarse;
uniform sampler2D treeMap;uniform float treeAlpha;uniform float treeRough;uniform vec3 treeTint;uniform float treeLeaf;
${HELPERS}
void main(){
 float dist=length(cameraPosition-world);
 float cut=mix(treeAlpha,treeAlpha*.68,smoothstep(35.,150.,dist));
 vec4 tx=texture2D(treeMap,st);
 if(tx.a<cut)discard;
 vec3 v=cameraPosition-world/dist;
 float aoF=clamp(vAO,0.,1.);
 vec3 n=normalize(tn);
 if(treeLeaf<.5&&dot(n,v)<0.)n=-n;
 vec3 color=treeLeaf>.5
  ? tx.rgb*tc*treeTint*mix(vec3(.91,.94,.89),vec3(1.09,1.07,1.11),vSeed)
  : tx.rgb*tc*treeTint;
 float cavity=1.-aoF;float cloth=0.;float metal=0.;float rough=treeRough;
${TAIL}`;

const shadowVert=`
varying vec2 vUv;varying vec3 vWp;
void main(){
 vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);
 vWp=w.xyz;vUv=uv;
 vec4 cp=projectionMatrix*viewMatrix*w;
 cp.z+=0.00004*cp.w;
 gl_Position=cp;
}`;
const shadowLeafFrag=`
uniform sampler2D treeMap;uniform float treeAlpha;
varying vec2 vUv;varying vec3 vWp;
void main(){
 float ds=distance(vWp,cameraPosition);
 float cut=mix(treeAlpha,treeAlpha*.68,smoothstep(35.,150.,ds));
 if(texture2D(treeMap,vUv).a<cut)discard;
}`;

// L ascending by projected-pixel threshold; level i (1-based) active when size >= L[i-1].min.
// 0.925 / 1.075 hysteresis on every boundary.
export function stepSize(L,cur,size){
 let t=0;for(let i=0;i<L.length;i++)if(size>=L[i].min)t=i+1;
 if(cur<0||cur>L.length)return t;
 if(t===cur)return cur;
 if(t>cur)return size>L[t-1].min*1.075?t:cur;
 return size<L[cur-1].min*.925?Math.max(t,cur-1):cur;
}

export function createRomeGrove({U,data,edition,hiddenSlots=[]}){
 const names=treeFiles(),surveys=surveyGrove(data),scene=new T.Scene(),shadowScene=new T.Scene(),models={};
 scene.matrixAutoUpdate=false;shadowScene.matrixAutoUpdate=false;
 // 验收修订：被点名移除的槽位（凯旋门门前广场的高柏 131、矮柏 45）不再进入阴影替换集，
 // 主渲染由 scene.js 跳过原树实例后不会调用 plan()，因此两处都不会再画出这两棵柏树。
 const hidden=new Set(hiddenSlots);
 const MAX_MAIN={'italian-cypress-mature-1':96,'italian-cypress-mature-2':256},MAX_SH=768;

 const makeMat=(pc,name)=>{
  const map=pc.material.map;
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;map.needsUpdate=true;
  const col=pc.material.color||{r:1,g:1,b:1},leaf=pc.leaf?1:0,alpha=pc.material.alphaTest||.5;
  const k=leaf?[0.85,0.96,1.02]:[1.8,1.7,1.55];
  const sv=surveys[name],crownCy=sv.collar.y+sv.height*.54;
  return new T.ShaderMaterial({
   uniforms:{...U,treeMap:{value:map},treeAlpha:{value:alpha},treeRough:{value:leaf?.88:.95},
    treeTint:{value:new T.Vector3(col.r*k[0],col.g*k[1],col.b*k[2])},treeLeaf:{value:leaf},
    uPieceLocal:{value:pc.local.clone()},
    uCrownC:{value:new T.Vector3((sv.box.min.x+sv.box.max.x)*.5,crownCy,(sv.box.min.z+sv.box.max.z)*.5)},
    uCrownR:{value:new T.Vector3(Math.max(.4,sv.widthX*.42),Math.max(.5,sv.height*.46),Math.max(.4,sv.widthZ*.42))}},
   vertexShader:treeVert,fragmentShader:treeFrag,side:T.DoubleSide,
   defines:pc.geometry.attributes.color?{TREE_COLOR:''}:{}});
 };
 for(const name of names){
  const pieces=data[name];if(!pieces)continue;
  models[name]={name,parts:pieces.map(pc=>{
   const mesh=new T.InstancedMesh(pc.geometry,makeMat(pc,name),MAX_MAIN[name]||128);
   mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;mesh.count=0;mesh.visible=false;
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh);
   const g=pc.geometry;
   return {mesh,local:pc.local,n:0,tri:(g.index?g.index.count:g.attributes.position.count)/3};
  })};
 }

 // Dedicated cutout shadow instances (mature-2 geometry, separate buffers from main pass).
 let shadowParts=null,shadowModelName=null,shadowTri=0;
 const shName=models['italian-cypress-mature-2']?'italian-cypress-mature-2':Object.keys(models)[0];
 if(shName){
  shadowModelName=shName;shadowParts=data[shName].map(pc=>{
   const map=pc.material.map;if(map)map.needsUpdate=true;
   const mat=pc.leaf?new T.ShaderMaterial({uniforms:{treeMap:{value:map},treeAlpha:{value:pc.material.alphaTest||.5}},vertexShader:shadowVert,fragmentShader:shadowLeafFrag,colorWrite:false,depthWrite:true,depthTest:true,side:T.DoubleSide})
    :new T.ShaderMaterial({uniforms:{},vertexShader:shadowVert,fragmentShader:'void main(){gl_FragColor=vec4(0.);}',colorWrite:false,depthWrite:true,depthTest:true,side:T.DoubleSide});
   const mesh=new T.InstancedMesh(pc.geometry,mat,MAX_SH);
   mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;mesh.count=0;mesh.visible=false;
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);shadowScene.add(mesh);
   return {mesh,local:pc.local,tri:(pc.geometry.index?pc.geometry.index.count:pc.geometry.attributes.position.count)/3};
  });
  shadowTri=shadowParts.reduce((s,p)=>s+p.tri,0);
 }

 const nearT=edition==='hd'?380:300,L=[];
 if(models['italian-cypress-mature-2']&&surveys['italian-cypress-mature-2'])L.push({name:'italian-cypress-mature-2',min:110});
 if(models['italian-cypress-mature-1']&&surveys['italian-cypress-mature-1'])L.push({name:'italian-cypress-mature-1',min:nearT});
 const used={'italian-cypress-mature-1':0,'italian-cypress-mature-2':0};
 const slots=[];let frameId=0,drawn=0,shActive=0,shPassId=1,shStampCounter=0,lastShKey='',shadowOn=false,overflowCount=0;

 return {
  scene,shadowScene,surveys,names,L,slots,
  addSlot(i,anchor){
   const use=L.filter(l=>models[l.name]&&surveys[l.name]);
   if(!use.length)return null;
   const slot={slotIndex:i,i,lod:-1,L:use,size:0,anchor,usedStamp:-1,shStamp:-1,mats:{},shMats:[]};
   for(const lv of use){
    const base=placeGrove(surveys[lv.name],anchor);
    slot.mats[lv.name]=models[lv.name].parts.map(p=>new T.Matrix4().multiplyMatrices(base,p.local));
   }
   if(shadowModelName&&surveys[shadowModelName]){
    const base=placeGrove(surveys[shadowModelName],anchor);
    slot.shMats=shadowParts.map(p=>new T.Matrix4().multiplyMatrices(base,p.local));
   }
   slots[i]=slot;return slot;
  },
  begin(){frameId++;drawn=0;used['italian-cypress-mature-1']=0;used['italian-cypress-mature-2']=0},
  // Called from the instance loop (main pass only) after visibility/frustum tests and before old sprig/LOD bookkeeping.
  // Reserves capacity immediately so lodOf-equivalent skip in prepare can never drop a tree.
  plan(i,size){
   const s=slots[i];if(!s)return 0;
   s.size=size;
   const t=stepSize(s.L,s.lod,size);
   if(t<=0){s.lod=0;s.usedStamp=-1;return 0}
   const nm=s.L[t-1].name,md=models[nm],mats=s.mats[nm],cap=MAX_MAIN[nm]||128;
   if(!md||!mats||used[nm]>=cap){s.lod=-1;overflowCount++;return 0}
   used[nm]++;s.lod=t;s.usedStamp=frameId;return 1;
  },
  // Commit after the chunk loop: writes exactly the slots reserved this frame.
  end(){
   let tri=0,draws=0,cnt=0;
   for(const s of slots){
    if(!s||s.usedStamp!==frameId||s.lod<=0)continue;
    const nm=s.L[s.lod-1].name,md=models[nm],mats=s.mats[nm];
    if(!md||!mats)continue;
    for(let j=0;j<md.parts.length;j++){const p=md.parts[j];p.mesh.setMatrixAt(p.n++,mats[j])}
    cnt++;
   }
   drawn=cnt;
   for(const nm in models)for(const p of models[nm].parts){
    p.mesh.count=p.n;p.mesh.visible=p.n>0;
    if(p.n){p.mesh.instanceMatrix.needsUpdate=true;draws++;tri+=p.tri*p.n}p.n=0;
   }
   return {count:drawn,tri,draws};
  },
  // Shadow replacement set: nearest slots around `center` within 150 m (covers mapA 139m halfwidth and mapC 17m around focus).
  // Only enabled when main new trees are enabled; returns true when set changes (caller marks shadowDirty + resets lastFocus).
  updateShadowSet(center,enabled){
   const qx=Math.round(center.x/2),qy=Math.round(center.y/2),qz=Math.round(center.z/2);
   const key=enabled?qx+','+qy+','+qz:'off';
   if(key===lastShKey)return false;
   lastShKey=key;shadowOn=!!enabled;
   const sid=++shPassId;
   let count=0;
   if(shadowOn){
    const cand=[];
    for(const s of slots){
     if(!s||hidden.has(s.slotIndex))continue;
     const dx=s.anchor.x-center.x,dy=s.anchor.y-center.y,dz=s.anchor.z-center.z,d2=dx*dx+dy*dy+dz*dz;
     if(d2<150*150)cand.push([d2,s]);
    }
    cand.sort((a,b)=>a[0]-b[0]);
    const lim=shadowParts?Math.min(cand.length,MAX_SH):0;
    for(let k=0;k<lim;k++){
     const s=cand[k][1];
     if(s.shMats.length){s.shStamp=sid;count++}
    }
   }
   shActive=count;
   // Write shadow instances once here; used by both mapA (bake) and mapC.
   if(shadowParts){
    let n=0;
    for(const s of slots){if(s&&s.shStamp===sid){for(let j=0;j<shadowParts.length;j++)shadowParts[j].mesh.setMatrixAt(n,s.shMats[j]);n++}}
    for(const p of shadowParts){p.mesh.count=n;p.mesh.visible=n>0;if(n)p.mesh.instanceMatrix.needsUpdate=true}
   }
   return true;
  },
  shadowTaken(i){return !!(shadowOn&&i>=0&&slots[i]&&slots[i].shStamp===shPassId)},
  shadowCount(){return shActive},
  renderShadow(R,camera,target,overrideRoot){
   if(!shActive||!shadowParts)return;
   const prevAuto=R.autoClear,prevOvr=overrideRoot?overrideRoot.overrideMaterial:null;
   R.autoClear=false;if(overrideRoot)overrideRoot.overrideMaterial=null;
   R.setRenderTarget(target);R.render(shadowScene,camera);
   if(overrideRoot)overrideRoot.overrideMaterial=prevOvr;
   R.autoClear=prevAuto;
  },
  audit(){
   let activeMain=0;
   for(const s of slots)if(s&&s.lod>0)activeMain++;
   return{edition,names,L,slotCount:slots.filter(Boolean).length,activeMain,lastCommitted:drawn,shadowCount:shActive,shadowOn,overflowCount,
    shadowTri:shActive*shadowTri,
    samples:slots.filter(Boolean).slice(0,12).map(s=>({slotIndex:s.slotIndex,i:s.i,lod:s.lod,size:+s.size.toFixed(1),x:+s.anchor.x.toFixed(2),y:+s.anchor.y.toFixed(2),z:+s.anchor.z.toFixed(2),H:+s.anchor.H.toFixed(2),Wx:+s.anchor.Wx.toFixed(2),Wy:+s.anchor.Wy.toFixed(2)}))};
  }
 };
}
