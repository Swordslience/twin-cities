import {installColossus} from './colossus.js';
import {plazaKit} from './plaza.js';
import {residences} from './vicus.js';
import {antiquities} from './antiquities.js';
import {capitol} from './capitol.js';
import {civil} from './civil.js';
import {installSprigs,makeSprigs} from './sprigs.js';
import {leafMaterial} from './canopy.js';
import {reliefKit,primeArch} from './scan.js';
import {localStone,loadImage} from './stone.js';
import {waterKit} from './living.js';
import {readArch,occupied,addLiner,clearCippi} from './arch.js';
import {makeFountain} from './fountain.js';
import {unpackImage,unpackScene} from './codec.js';
import {detailVert,detailFrag} from './detail.js';
import * as T from 'three';
import {MeshoptDecoder as decoder} from 'meshoptimizer/decoder';
import {vert,frag,post} from './shaders.js';
import {loadGrove} from './treeAssets.js';
import {createRomeGrove} from './grove.js';
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const edition=document.documentElement.dataset.edition,phone=edition==='fast',standard=edition==='baked';
const id=k=>document.getElementById(k), next=()=>new Promise(r=>requestAnimationFrame(r));
const uniforms=a=>Object.fromEntries(Object.entries(a).map(([k,v])=>[k,{value:v}]));
function fromBase64(s){
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(s);
 const v=atob(s),a=new Uint8Array(v.length);for(let i=0;i<a.length;i++)a[i]=v.charCodeAt(i);return a;
}
async function sceneData(){
 let el=id('mdata'),src=el.textContent;el.remove();
 if(src[0]==='[')return unpackScene(JSON.parse(src));
 let zip=fromBase64(src);src=null;
 const stream=new Blob([zip]).stream().pipeThrough(new DecompressionStream('gzip'));
 return new Uint8Array(await new Response(stream).arrayBuffer());
}
const json=k=>{let e=id(k);let v=JSON.parse(e.textContent);e.remove();return v};
const makeRT=(w,h,samples=0)=>new T.WebGLRenderTarget(w,h,{depthTexture:new T.DepthTexture(w,h,T.UnsignedIntType),samples,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
const quadVS='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
export async function setup(progress,atGate=false){
 const canvas=id('canvas'),gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:true});
 if(!gl)throw Error('WebGL 2 不可用');
 const gpu=gl.getExtension('WEBGL_debug_renderer_info'),name=gpu?gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL):'',lite=/SwiftShader|llvmpipe|Software|Basic Render/.test(name);
 if(lite&&id('still'))throw Error('浏览器未启用硬件加速');
 const R=new T.WebGLRenderer({canvas,context:gl,alpha:false,antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:true});
 R.setClearColor(0x000000,0);const scene=new T.Scene(),cam=new T.PerspectiveCamera(44,1,.15,3600);
 cam.up.set(0,0,1);
 let status={rate:.64,section:0,lid:false,arrows:false,carving:true,refined:true,clock:null,offset:0,arch:true,fountain:false,urban:false,detail:true,sun:0,roof:true,people:true,city:true,parade:true,statues:true,quality:lite?0:2,bright:1,haze:1};
 let list=json('meta'),{tex,materials}=json('texture'),loader=new T.TextureLoader();
 const foliageReady=Promise.all([loadImage('needles',R),loadImage('twigs',R)]).catch(e=>{console.warn('树冠保留原材质',e.message);return null});
 // 换树试位（最高/贴图高清两档）：只认 g=17、dims[0]<6 的窄冠柏树，i/k/坐标三重校验。
 const groveEdition=edition==='ultra'||edition==='hd';
 // Protected groups and wide stone-pine crowns are never touched; only g=17, dims[0]<6 outside these i values.
 const GROVE_PROTECTED=new Set([339,340,341,343,345,347,351,352,353,355]);
 // 2026-12-30 验收修订：凯旋门“门前广场”机位左侧 3 棵树挡视野，只移除这 3 个实例（不扩大范围，其余伞松/柏树全部保持原样）。
 // 339/41 = 宽冠伞松（原保护组 339 的其中一株）；342/20 = 高柏（新柏槽位 131 的原树）；337/45 = 矮柏（新柏槽位 45 的原树）。
 const REMOVED_TREES=new Map([[339,new Set([41])],[342,new Set([20])],[337,new Set([45])]]);
 const GROVE_HIDDEN_SLOTS=[131,45];
 const groveLoad=groveEdition?loadGrove().catch(e=>{console.warn('[新树] 模型读取失败，保留原树：'+(e&&e.message||e));return null}):Promise.resolve(null);
 const early=atGate&&!lite?primeArch(R).catch(()=>null):null;
 const leafy=leafMaterial(null,{}),twigs=makeSprigs(null,{});
 const warmTrees=new T.Scene(),tempGeometry=new T.BufferGeometry();
 warmTrees.add(new T.InstancedMesh(tempGeometry,leafy,1),new T.InstancedMesh(tempGeometry,twigs[0],1));
 const programs=R.compileAsync(warmTrees,cam);
 const maps=Promise.all(tex.map(async (src,i)=>{
  const url=unpackImage(src);const t=await loader.loadAsync(url);if(url.startsWith('blob:'))URL.revokeObjectURL(url);t.wrapT=t.wrapS=T.RepeatWrapping;t.anisotropy=i===7?8:2;return t;
 }));
 tex=null;
 progress(24,'展开三维模型');
 let [data,,makeArch]=await Promise.all([sceneData(),decoder.ready,decoder.ready.then(readArch)]);
 await next();progress(46,'还原拱廊、看台与街区');
 const gi=new T.Data3DTexture(data.slice(-336*80*112),336,80,112);
 gi.format=T.RedFormat;gi.magFilter=gi.minFilter=T.LinearFilter;gi.wrapS=T.RepeatWrapping;gi.unpackAlignment=1;gi.needsUpdate=true;
 const matData=new T.DataTexture(new Float32Array(materials.flat()),2,materials.length,T.RGBAFormat,T.FloatType);
 matData.needsUpdate=true;
 const sunCam=new T.OrthographicCamera(-135,135,135,-135,5,1150),sunDir=V(),sunMatrix=new T.Matrix4(),sun2=new T.Matrix4();
 const wide=phone||lite?1536:standard?2688:4096,narrow=phone?1024:standard?1536:2048;
 const mapA=makeRT(wide,wide),mapB=makeRT(narrow,narrow);
 const focus=V(),lastFocus=V(1e5,1e5,1e5),localMatrix=new T.Matrix4(),mapC=makeRT(narrow,narrow);
 const U=uniforms({gi,localMatrix,localOn:0,hazePower:1,smC:mapC.depthTexture,palette:matData,smA:mapA.depthTexture,smB:mapB.depthTexture,sunMatrix,sun2,sunDir,sunMode:0,exposure:1,hasRoof:1,coarse:0});

 const mat=new T.ShaderMaterial({uniforms:U,vertexShader:vert,fragmentShader:frag,side:T.DoubleSide});
 const urbanMat=new T.ShaderMaterial({uniforms:U,vertexShader:detailVert,fragmentShader:detailFrag,side:T.DoubleSide});
 const depth=new T.ShaderMaterial({vertexShader:'void main(){gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}',fragmentShader:'void main(){gl_FragColor=vec4(1.);}',side:T.DoubleSide,colorWrite:false});
 let chunks=[],m4=new T.Matrix4(),q4=new T.Matrix4(),centr=V();
 for(let j of list){
  const places=[j,...(j.also||[])],count=places.reduce((n,part)=>n+part.a[1]/48,0);
  let start=0,groveRaw=null;
  if(groveEdition&&j.g===17&&j.s[0]<6&&!GROVE_PROTECTED.has(j.i))groveRaw=[];
  const transform=new Float32Array(16*count),centers=new Float32Array(count*4);
  // Each source has its own local box. Preserve the original world transform and bounds.
  for(const part of places){
  const [p,len]=part.a,mats=new Float32Array(data.buffer.slice(p,p+len));
  q4.makeScale(...part.s);q4.setPosition(...part.b);
  for(let u=0;u<len/48;u++){
   const k=start+u;
   if(groveRaw)groveRaw.push({k,b:[part.b[0],part.b[1],part.b[2]],s:[part.s[0],part.s[1],part.s[2]]});
   m4.set(...mats.subarray(u*12,u*12+12),0,0,0,1).multiply(q4);
   m4.toArray(transform,k*16);
   centr.set(.5,.5,.5).applyMatrix4(m4).toArray(centers,k*4);
   const e=m4.elements;
   centers[k*4+3]=.51*Math.hypot(e[0],e[1],e[2],e[4],e[5],e[6],e[8],e[9],e[10]);
  }
  start+=len/48;
  }
  const lod=j.l.map(([dist,nv,ni,vb,vsz,ib,isz])=>{
   const stride=j.u?6:4,v=new Uint16Array(nv*stride),idx=nv<65535?new Uint16Array(ni):new Uint32Array(ni);
   decoder.decodeVertexBuffer(new Uint8Array(v.buffer),nv,stride*2,data.subarray(vb,vb+vsz));
   decoder.decodeIndexBuffer(new Uint8Array(idx.buffer),ni,idx.BYTES_PER_ELEMENT,data.subarray(ib,ib+isz));
   if(j.i===365){
    for(let h=0;h<v.length;h+=stride){
     const code=v[h+3]&255,z=j.b[2]+j.s[2]*v[h+2]/65535;
     if(code!==33 && !(code===107&&z<.21))continue;
     for(let axis=0;axis<2;axis++){
      const q=j.b[axis]+j.s[axis]*v[h+axis]/65535;
      // Retain the return faces of each buttress. Only shift the outer edge.
      if(Math.abs(q)<(axis?42.95:36.95))continue;
      const extent=axis?43.412:37.309;
      const loc=Math.sign(q)*(code===33?extent:extent+.067);
      v[h+axis]=Math.round((loc-j.b[axis])*65535/j.s[axis]);
     }
    }
   }
   const geo=new T.BufferGeometry(),inter=new T.InterleavedBuffer(v,stride);
   geo.setAttribute('position',new T.InterleavedBufferAttribute(inter,3,0,true));
   geo.setAttribute('mid',new T.InterleavedBufferAttribute(inter,1,3,false));
   if(j.u)geo.setAttribute('uv',new T.InterleavedBufferAttribute(inter,2,4,true));
   geo.setIndex(new T.BufferAttribute(idx,1));
   const ob=new T.InstancedMesh(geo,mat,count);
   ob.frustumCulled=false;ob.matrixAutoUpdate=false;ob.count=0;
   ob.instanceMatrix.setUsage(T.DynamicDrawUsage);
   ob.renderOrder=({12:0,1:1,9:2,5:4,10:5,16:12,15:10,17:9,18:11})[j.g]??3;
   scene.add(ob);
   return {ob,dist,buf:ob.instanceMatrix.array};
  });
  // The full-resolution stone pines and small meadow plants already carry
  // individual needles, tufts and flowers. Don't dress these meshes with shrub cards.
  const originalPlant=(j.g===17&&[352,353,355].includes(j.i))||(j.g===23&&j.i>=947&&j.i<=955);
  chunks.push({originalPlant,building:[3,8,9,12,13,15,18,19].includes(j.g)?new Int8Array(count).fill(-1):null,prior:j.g===17||j.g===22||j.g===23?new Int8Array(count).fill(-1):null,dims:j.s,origin:j.b,g:j.g,i:j.i,count,transform,centers,lod,groveRaw,groveMap:null});
  if(j.i%180===179){progress(46+Math.round(j.i/915*30),'还原拱廊、看台与街区');await next()}
 }
 data=null;list=null;
 progress(79,'铺设石材与织物');
 const images=await maps;
 // Combine equally sized scalar maps into one RG lookup, freeing one texture unit.
 const flat=document.createElement('canvas');flat.width=flat.height=phone?768:1024;
 const c=flat.getContext('2d',{willReadFrequently:true}); 
 function pixels(i){c.drawImage(images[i].image,0,0,flat.width,flat.height);return c.getImageData(0,0,flat.width,flat.height)}
 const height=pixels(8),mineral=pixels(11).data;
 for(let i=1;i<mineral.length;i+=4)height.data[i]=mineral[i];
 c.putImageData(height,0,0);images[8].image=flat;images[8].needsUpdate=true;images[11].dispose();images[11]=null;images[10].wrapT=T.ClampToEdgeWrapping;
 images.forEach((t,i)=>U['t'+(i+1)]={value:t});
 const imagesTree=await foliageReady;
 await programs;
 for(const m of warmTrees.children)m.dispose();
 tempGeometry.dispose();
 const foliage=imagesTree&&leafy;
 if(foliage){
  Object.assign(leafy.uniforms,U);leafy.uniforms.needleMap.value=imagesTree[0];
  for(const m of twigs){Object.assign(m.uniforms,U);m.uniforms.twigs.value=imagesTree[1]}
  // Use the complete native botanical mesh, keeping every original instance matrix.
  // The same source tree supplies the whole chain; do not swap species during zoom.
  const byId=new Map(chunks.map(v=>[v.i,v]));
  for(const c of chunks)if(c.g===17&&!c.originalPlant){
   const ids=c.dims[0]<6?[342,354,357,358]:[352,353,355], src=byId.get(ids.includes(c.i)?c.i:ids[c.i%ids.length]);
   c.native=src;
   if(c!==src){
    // Match the normalized root, not the centre of the crown.
    c.aligned=c.transform.slice();
    const d=src.origin.map((x,i)=>x/src.dims[i]-c.origin[i]/c.dims[i]);
    for(let u=0;u<c.aligned.length;u+=16)for(let j=0;j<3;j++)
     c.aligned[u+12+j]+=c.aligned[u+j]*d[0]+c.aligned[u+j+4]*d[1]+c.aligned[u+j+8]*d[2];
   }
   if(c!==src)c.rich=src.lod.map(({ob:template,dist})=>{
    const ob=new T.InstancedMesh(template.geometry,foliage,c.count);
    ob.frustumCulled=false;ob.matrixAutoUpdate=false;ob.count=0;ob.visible=false;
    ob.instanceMatrix.setUsage(T.DynamicDrawUsage);ob.renderOrder=23;scene.add(ob);
    return {ob,dist,buf:ob.instanceMatrix.array}
   });
  }
  installSprigs(twigs,scene,chunks);
 }
 // Full-city cypress grove: bind every non-protected narrow cypress (835 slots) with exact ground-root anchors
 // (proven tr*q_ground == m3 to machine precision for native and non-native chunks) and ground-referenced crown H/W.
 let grove=null,statsTrees=null;
 if(groveEdition){
  const gd=await groveLoad;
  if(gd){
   try{
    grove=createRomeGrove({U,data:gd,edition,hiddenSlots:GROVE_HIDDEN_SLOTS});
    const byIdC=new Map(chunks.map(v=>[v.i,v])),profCache=new Map(),ids=[342,354,357,358];
    const profileOf=src=>{
     let p=profCache.get(src);if(p)return p;
     const pos=src.lod[0].ob.geometry.attributes.position;
     const q0=[0,1,2].map(i=>-src.origin[i]/src.dims[i]);
     const top=[],topMinArr=[1e9];let topMin=1e9;
     const bestD=new Float64Array(16).fill(-1e9),dirPts=new Array(16).fill(null);
     for(let i=0;i<pos.count;i++){
      const ox=pos.getX(i)-q0[0],oy=pos.getY(i)-q0[1],oz=pos.getZ(i)-q0[2];
      if(top.length<32){top.push([ox,oy,oz]);if(top.length===32){topMin=1e9;for(const t of top)if(t[2]<topMin)topMin=t[2]}}
      else if(oz>topMin){let mi=0;for(let q=1;q<32;q++)if(top[q][2]<top[mi][2])mi=q;top[mi]=[ox,oy,oz];topMin=1e9;for(const t of top)if(t[2]<topMin)topMin=t[2]}
      for(let k=0;k<16;k++){const ph=k*Math.PI/8,v=Math.cos(ph)*ox+Math.sin(ph)*oy;if(v>bestD[k]){bestD[k]=v;dirPts[k]=[ox,oy,oz]}}
     }
     p={top,dirPts:dirPts.filter(Boolean)};profCache.set(src,p);return p;
    };
    let slotSeq=0,boundCount=0,rawTotal=0;
    for(const c of chunks){
     if(!c.groveRaw)continue;
     rawTotal+=c.groveRaw.length;
     const src=byIdC.get(ids.includes(c.i)?c.i:ids[c.i%ids.length]);
     if(!src||!src.lod||!src.lod[0])continue;
     const prof=profileOf(src),tr=c.aligned||c.transform;
     const d=[0,1,2].map(i=>src.origin[i]/src.dims[i]-c.origin[i]/c.dims[i]);
     c.groveMap=new Int32Array(c.count).fill(-1);
     for(const rec of c.groveRaw){
      const e=rec.k*16,qg=[0,1,2].map(i=>-rec.b[i]/rec.s[i]-(c!==src?d[i]:0));
      const ax=tr[e]*qg[0]+tr[e+4]*qg[1]+tr[e+8]*qg[2]+tr[e+12],ay=tr[e+1]*qg[0]+tr[e+5]*qg[1]+tr[e+9]*qg[2]+tr[e+13],az=tr[e+2]*qg[0]+tr[e+6]*qg[1]+tr[e+10]*qg[2]+tr[e+14];
      let H=0;for(const [ox,oy,oz] of prof.top){const hz=tr[e+2]*ox+tr[e+6]*oy+tr[e+10]*oz;if(hz>H)H=hz}
      const hl=Math.hypot(tr[e],tr[e+1])||1,ul=Math.hypot(tr[e+4],tr[e+5])||1,ux=tr[e]/hl,uy=tr[e+1]/hl,vx=tr[e+4]/ul,vy=tr[e+5]/ul;
      let uMin=1e9,uMax=-1e9,vMin=1e9,vMax=-1e9;
      for(const [ox,oy,oz] of prof.dirPts){
       const wx=tr[e]*ox+tr[e+4]*oy+tr[e+8]*oz,wy=tr[e+1]*ox+tr[e+5]*oy+tr[e+9]*oz,pu=wx*ux+wy*uy,pv=wx*vx+wy*vy;
       if(pu<uMin)uMin=pu;if(pu>uMax)uMax=pu;if(pv<vMin)vMin=pv;if(pv>vMax)vMax=pv;
      }
      const Wx=Math.max(1.5,uMax-uMin),Wy=Math.max(1.5,vMax-vMin);
      const anchor={x:ax,y:ay,z:az,a:Math.atan2(tr[e+1],tr[e]),H:Math.max(3,H),Wx,Wy};
      if(grove.addSlot(slotSeq,anchor)){c.groveMap[rec.k]=slotSeq;slotSeq++;boundCount++}
     }
    }
    statsTrees={candidates:rawTotal,bound:boundCount};
   }catch(e){console.warn('[新树] 接入失败，保留原树：'+(e&&e.message||e));grove=null}
  }
 }
 const block=residences(R,U,scene,chunks,urbanMat);
 const crown=capitol(R,U,scene,chunks.find(c=>c.i===365));
 const arch=makeArch(U);addLiner(arch,mat);scene.add(arch);
 const prisoners=antiquities(R,U,'statues',scene,arch);

 const details=reliefKit(R,arch,early);
 const stone=localStone(R,U,chunks),works=civil(U);
 const posts=chunks.filter(t=>t.i===174).flatMap(t=>t.lod.map(l=>clearCippi(l.ob.geometry,t.transform)));
 const localWater=edition==='ultra'||edition==='hd';
 let usePlaza=false,plaza=null,plazaActive=false,groveDrawn=0;
 const colossus=await installColossus(U,scene).catch(e=>{console.warn('巨像资源读取失败',e);return null});
 const fr=new T.Frustum(),proj=new T.Matrix4(),ball=new T.Sphere();
 const pinePixels=[148,94,58,27],grassPixels=[24,10];
 function prepare(c,pass){
  c.updateMatrixWorld(true);
  fr.setFromProjectionMatrix(proj.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse));
  const px=c.position.x,py=c.position.y,pz=c.position.z,motion=pass===1,shadow=pass>=2;
  const scale=shadow?1:(motion?2.52:1)*(status.quality===0?1.96:status.quality===2?.72:1.12)*Math.tan(T.MathUtils.degToRad(c.fov*.5))/.385;
  const canopy=!shadow&&foliage&&status.quality===2&&status.refined;
  const lens=shadow?0:canvas.height/(2*Math.tan(T.MathUtils.degToRad(c.fov*.5)));
  // Project the original tree height into the display; widen transitions via hysteresis.
  if(canopy)for(const m of twigs)m.uniforms.focal.value=lens;
  const underground=!shadow&&status.city&&status.section===3&&status.lid&&pz< -2.12&&Math.abs(px+44)<4.35&&Math.abs(py+93.55)<.9;
  const inside=!shadow&&px*px/7056+py*py/4624<.85&&pz<41;
  let draws=0,tri=0;
  if(!shadow&&grove)grove.begin();
  for(let {g,i,count,centers,transform:raw,aligned,lod:base,sprig,prior,rich,dims,building,originalPlant,groveMap} of chunks){
   if(sprig){sprig.count=0;sprig.visible=false}
   const isTree=canopy&&!originalPlant&&(g===17||g===22||g===23);
   if(rich)for(const {ob} of (isTree?base:rich))ob.visible=false;
   const lod=isTree&&rich?rich:base,transform=isTree&&aligned?aligned:raw;
   const column=g===17&&dims[0]<6;
   const levels=!isTree?null:g===17?(column?[302,145,72,33]:[388,154,73,33]):g===23?[80,23]:i>=936?[63,18,8]:[135,53,22];
   for(let l of lod){l.ob.count=0;l.ob.visible=false}
   if(!status.roof&&(g===12||g===13)||!status.city&&(g===15||g===17||g===18||g===22||g===23)||!status.people&&(g===10||g===11)||!status.statues&&g===3||!status.parade&&(g===20||g===14&&i>=147&&i<=166))continue;
   if(colossus&&i===364)continue;
   if(i===370&&usePlaza)continue;
   if(shadow&&g===13)continue;
   if(pass===3&&![1,5,9,12,15,17,18,19,16,22].includes(g))continue;
   if(inside&&[15,17,18,22,23].includes(g)&&pz<22&&Math.hypot(px,py)<41)continue;
   if(!shadow&&g===10&&status.roof&&Math.hypot(px,py)>115&&pz<48)continue;
   for(let k=0;k<count;k++){
    const o=k*4,x=centers[o],y=centers[o+1],z=centers[o+2],r=centers[o+3];
    // 验收修订：被点名移除的 3 棵树在主渲染、全部阴影 pass 与质量回退档里都不再绘制。
    const removed=REMOVED_TREES.get(i);if(removed&&removed.has(k))continue;
    if(block.active&&x>-111.4&&x< -60.42&&y>77.2&&y<121.35&&((g===15||g===17||g===11||g===23)||(g===19&&r<16)))continue;
    if(arch.visible&&occupied(g,x,y,z))continue;
    // In the closed barrel vault the street can only be seen through the nearby inlet.
    // Keep the city shadow passes and depth precision intact.
    if(underground&&(x-px)**2+(y-py)**2+(z-pz)**2>(r+16)**2)continue;
    ball.center.set(x,y,z);ball.radius=r;
    if(!fr.intersectsSphere(ball))continue;
    const gs=groveMap?groveMap[k]:-1;
    if(shadow&&(pass===2||pass===4)&&gs>=0&&grove&&grove.shadowTaken(gs))continue;
    let d=Math.sqrt((x-px)**2+(y-py)**2+(z-pz)**2);
    if(!shadow){
     if((g===10||g===11)&&d>610)continue;
     if(g===20&&d>460)continue;
     
     if(i===167&&d>28)continue;
    }
    let l=0;
    let score=shadow?(pass===3?1e4:pass===4?({3:31,10:36,11:31,15:85,17:124,20:8,14:8,16:9000})[g]||60:({1:120,3:150,11:100,10:115,17:230,15:197,20:22,14:40,16:9000,22:720})[g]||150):d*scale;
    if(!shadow&&g===16)score=motion||status.quality===0?9999:0;
    if(!shadow&&g===22&&i>=936)score*=1.45;
    if(canopy&&originalPlant){
     // Native material and matrices at every distance. Projected size governs only
     // geometry detail; dragging the camera never changes the mesh policy.
     const h=g===17?Math.hypot(raw[k*16+8],raw[k*16+9],raw[k*16+10]):r*1.4;
     const screen=lens*h/Math.max(.08,d),prev=prior[k],threshold=g===17?pinePixels:grassPixels;
     while(l<lod.length-1&&screen<threshold[l]*(prev<0?1:prev>l?1.075:.925))l++;
     prior[k]=l;
    }else if(isTree){
     const u=k*16;
     const h=g===17?Math.sqrt(transform[u+8]**2+transform[u+9]**2+transform[u+10]**2):r*(g===23?1.4:i>=936?.68:1.2);
     const size=lens*h/Math.max(.08,d);
     if(gs>=0&&grove&&grove.plan(gs,size))continue;
     if(sprig&&size>(g===17?93:g===23?22:i>=936?12:38)){
      const dst=16*sprig.count++;
      for(let j=0;j<16;j++)sprig.instanceMatrix.array[dst+j]=transform[u+j];
     }
     const prev=prior[k];
     while(l<lod.length-1&&size<levels[l]*(prev<0?1:prev>l?1.075:.925))l++;
     prior[k]=l;
    }else if(!shadow&&g===17)score*=motion?.76:.85;
    if(!shadow&&g===15&&status.quality===2)score*=motion?.88:.82;
    if(!shadow&&g===10&&status.quality===2&&!motion)score*=.86;
    if(building&&!shadow&&status.quality===2){
     // Projected size is independent of the input device and wheel state.
     if(g===15)score*=.85;
     if(g===18||g===19)score*=Math.max(.58,Math.min(.84,14./Math.max(1.,r)));
     const prev=building[k];
     while(l<lod.length-1&&score>lod[l].dist*(prev<0?1:prev>l?.93:1.07))l++;
     building[k]=l;
    }else if(!isTree&&!(canopy&&originalPlant))while(l<lod.length-1&&score>lod[l].dist)l++;
    let {ob,buf}=lod[l];
    let base=16*ob.count++;
    for(let b=0;b<16;b++)buf[base+b]=transform[k*16+b];
   }
   if(sprig?.count){sprig.visible=true;sprig.instanceMatrix.needsUpdate=true;tri+=sprig.geometry.index.count*sprig.count/3;draws++}
   for(let {ob} of lod)if(ob.count){
    if(sprig)ob.renderOrder=isTree?23:(g===17?9:3);ob.visible=true;ob.material=isTree?foliage:status.urban&&status.detail?(refined&&i===173?stone.choose(i,cam.position)||urbanMat:urbanMat):mat;if(!shadow&&works.active)ob.material=works.material(i,ob.material);ob.instanceMatrix.needsUpdate=true;tri+=ob.geometry.index.count*ob.count/3;draws++;
   }
  }
  if(!shadow&&grove){const gr=grove.end();groveDrawn=gr.count;tri+=gr.tri;draws+=gr.draws}
  if(colossus){const nt=colossus(c,fr,pass,status);if(nt){tri+=nt;draws+=2}}
  return {draws,tri};
 }
 const view=makeRT(4,4,0),hq=makeRT(4,4,Math.min(phone?0:standard?2:4,gl.getParameter(gl.MAX_SAMPLES)));
 const screen=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const P=uniforms({source:null,zbuf:null,size:new T.Vector2(),near:.2,far:3600,invProj:cam.projectionMatrixInverse,eye:cam.matrixWorld,sunDir,sunMode:0,t11:images[10],motion:0,pick:0,point:new T.Vector2()});
 const screenMat=new T.ShaderMaterial({vertexShader:quadVS,fragmentShader:post,uniforms:P,depthTest:false,depthWrite:false});
 screen.add(new T.Mesh(new T.PlaneGeometry(2,2),screenMat));
 let shadowDirty=true,spring=null,kit=null,warming=null,refined=false,waterOn=false,anim=0,previous=0;
 const seconds=()=>status.clock??(performance.now()*.001-status.offset);
 async function prepareZone(zone){
  if(zone==='homes')return block.prepare();
  if(zone==='capitol')return crown.prepare();
  if(zone==='arch')return Promise.all([details.prepare(),prisoners.prepare()]);

  if(zone!=='water')return stone.prepare(zone);
  if(!warming)warming=(async()=>{await Promise.all([attach(),loadImage('sky',R),loadImage('mineral',R)]);kit=await waterKit(spring,R)})().catch(e=>{warming=null;throw e});
  return warming;
 }
 let pending=null;
 async function attach(){
  if(spring)return;
  if(!pending)pending=makeFountain(U).then(s=>{spring=s;scene.add(s);shadowDirty=true}).finally(()=>pending=null);
  return pending
 }
 const center=V(0,0,16);
 function bake(){
  const k=status.sun;
  sunDir.set(...[[-.13046987,-.56512712,.81462197],[1,-.31,.78],[.24,-.24,1.26],[-1,-.51,.45]][k]).normalize();
  P.sunMode.value=U.sunMode.value=k;
  scene.overrideMaterial=depth;
  for(let it=0;it<2;it++){
   const w=it===0?139:555;
   sunCam.left=sunCam.bottom=-w;sunCam.top=sunCam.right=w;
   const anchor=it?V(0,0,16):center;
   sunCam.position.copy(sunDir).multiplyScalar(562).add(anchor);
   sunCam.up.set(0,0,1);sunCam.lookAt(anchor);
   sunCam.updateProjectionMatrix();prepare(sunCam,it+2);
   (it?sun2:sunMatrix).multiplyMatrices(sunCam.projectionMatrix,sunCam.matrixWorldInverse);
   R.setRenderTarget(it?mapB:mapA);R.render(scene,sunCam);
   if(it===0&&grove&&grove.shadowCount()>0)grove.renderShadow(R,sunCam,mapA,scene);
  }
  scene.overrideMaterial=null;shadowDirty=false;lastFocus.setScalar(1e5);
 }
 // Only shade the pool and its stream at rest. Never advance the city or its shadow maps.
 function ripple(ms){
  if(!waterOn||status.clock!==null||gl.isContextLost())return;
  anim=requestAnimationFrame(ripple);
  if(document.hidden||ms-previous<30)return;
  previous=ms;
  if(plazaActive){
   plaza.render(R,cam,ms*.001-status.offset);
   R.render(screen,ortho);return
  }
  if(works.active){
   R.autoClear=false;R.setRenderTarget(hq);works.render(R,cam,true,ms*.001-status.offset);R.setRenderTarget(null);
   R.render(screen,ortho);R.autoClear=true;return
  }
  kit.clock.value=ms*.001-status.offset;
  R.autoClear=false;R.setRenderTarget(hq);R.render(kit.waterScene,cam);R.setRenderTarget(null);
  R.render(screen,ortho);R.autoClear=true;
 }
 function draw(interacting=false){
  // Keep every Ultra pass, including terrain, shadows, ambient occlusion and resolve, invariant at the same pose.
  const moving=interacting&&status.quality!==2;
  cancelAnimationFrame(anim);waterOn=false;
  refined=status.refined&&status.quality===2&&status.detail&&status.urban;
  const plazaDistance=Math.hypot(cam.position.x+119,cam.position.y+31,cam.position.z-6);
  const replace=localWater&&refined&&status.city&&!status.section&&plazaDistance<112;
  if(usePlaza!==replace){usePlaza=replace;shadowDirty=true}
  plazaActive=false;
  if(kit){kit.enable(refined);kit.clock.value=seconds()}
  const w=innerWidth,h=innerHeight;
  const ratio=Math.min(devicePixelRatio||1,2,Math.sqrt((status.quality===0?1.15e6:status.quality===2?(phone?1.15e6:standard?2.7e6:5e6):(phone?1e6:2.7e6))/(w*h)));
  const ww=Math.round(w*ratio),hh=Math.round(h*ratio);
  if(canvas.width!==ww||canvas.height!==hh)R.setSize(ww,hh,false);
  cam.aspect=w/h;
  cam.near=Math.max(.065,Math.min(1.65,(Math.hypot(cam.position.x,cam.position.y)-107)*.005,2)+0);
  if(cam.position.z>80)cam.near=Math.max(cam.near,(cam.position.z-65)*.007);
  if(status.urban)cam.near=Math.max(.075,Math.min(cam.near,cam.position.distanceTo(focus)*.013));
  cam.updateProjectionMatrix();
  const active=status.urban&&status.detail;
  if(active){
   if(shadowDirty||(!moving&&center.distanceToSquared(focus)>68*68)){
    center.copy(focus);shadowDirty=true;
   }
  }else if(center.x!==0||center.y!==0||center.z!==16){center.set(0,0,16);shadowDirty=true}
  details.set(refined&&Math.hypot(cam.position.x+93,cam.position.y+67.3,cam.position.z-12)<73,status.carving);
  arch.visible=status.city&&status.arch;for(const update of posts)update(arch.visible);arch.material.uniforms.panels.value=Number(status.detail);
  if(spring){
   const on=status.urban&&status.city&&!!status.fountain;
   if(on!==spring.visible)shadowDirty=true;
   spring.visible=on;
  }
  if(spring)for(const w of spring.children)w.visible=false;
  const crownOn=refined&&status.city&&status.crown!==false;

  if(prisoners.update(refined&&arch.visible&&status.prisoners!==false,cam,canvas.height))shadowDirty=true;
  if(crown.update(crownOn,cam,canvas.height))shadowDirty=true;
  if(block.update(status))shadowDirty=true;
  if(grove){const gOn=!!(foliage&&status.quality===2&&status.refined&&status.city);if(grove.updateShadowSet(center,gOn)){shadowDirty=true;lastFocus.setScalar(1e5)}}
  if(shadowDirty)bake();
  const local=!phone&&status.quality===2 && cam.position.distanceTo(focus)<94;
  U.localOn.value=Number(local&&(!moving||lastFocus.distanceToSquared(focus)<16));
  if(local&&!moving&&lastFocus.distanceToSquared(focus)>.36){
   const a=sunCam;
   a.left=a.bottom=-17;a.right=a.top=17;
   a.position.copy(sunDir).multiplyScalar(562).add(focus);
   a.lookAt(focus);a.updateProjectionMatrix();prepare(a,4);
   localMatrix.multiplyMatrices(a.projectionMatrix,a.matrixWorldInverse);
   scene.overrideMaterial=depth;R.setRenderTarget(mapC);R.render(scene,a);if(grove&&grove.shadowCount()>0)grove.renderShadow(R,a,mapC,scene);scene.overrideMaterial=null;lastFocus.copy(focus);
  }
  // Additional SSAA for still urban close-ups on desktop. Same 5 MP budget.
  const stillScale=!phone&&!standard&&status.urban&&status.quality===2?Math.max(1,Math.min(1.5,Math.sqrt(5e6/(ww*hh)),1.6/ratio)):1;
  if(spring)for(const w of spring.children)w.visible=true;
  const f=moving?(status.quality===2?.95:.81):stillScale;
  const out=!moving&&status.quality!==0?hq:view;
  out.setSize(Math.round(ww*f),Math.round(hh*f));
  R.setRenderTarget(out);
  U.exposure.value=status.bright;U.hazePower.value=status.haze;U.hasRoof.value=Number(status.roof);U.coarse.value=moving?1:0;
  works.select(status.city?status.section:0,status.lid,status.arrows,seconds(),status.rate,refined);
  const stats=prepare(cam,moving?1:0);block.count(stats,fr);crown.count(cam,stats);prisoners.count(stats,fr);
  if(arch.visible&&fr.intersectsObject(arch)){stats.tri+=arch.geometry.index.count/3+468;stats.draws+=2}
  if(spring?.visible&&fr.intersectsObject(spring)){stats.tri+=spring.geometry.index.count/3;stats.draws++}
  R.render(scene,cam);scene.overrideMaterial=null;
  if(grove&&groveDrawn){R.autoClear=false;R.render(grove.scene,cam);R.autoClear=true;}
  if(works.active){
   R.autoClear=false;stats.tri+=works.render(R,cam,false,seconds());R.autoClear=true;
   stats.draws+=status.section===3&&status.lid?3:2
  }
  R.setRenderTarget(null);
  P.source.value=out.texture;P.zbuf.value=out.depthTexture;P.size.value.set(out.width,out.height);
  P.near.value=cam.near;P.far.value=cam.far;P.motion.value=moving?1:0;
  if(usePlaza){
   if(!plaza)plaza=plazaKit(U,P,post,quadVS);
   plazaActive=plaza.visible(fr,cam);
  }
  screen.children[0].material=plazaActive?plaza.overlay:screenMat;
  if(plazaActive)plaza.render(R,cam,seconds());else if(!usePlaza&&plaza)plaza.release();
  R.render(screen,ortho);
  waterOn=!!(refined&&spring?.visible&&kit&&!interacting&&fr.intersectsObject(spring)&&Math.hypot(cam.position.x-116.45,cam.position.y-32.61,cam.position.z)<22);
  if(works.active)waterOn=!interacting&&out===hq&&cam.position.distanceTo(focus)<130;
  if(plazaActive&&!interacting&&out===hq&&plazaDistance<83)waterOn=true;
  if(waterOn&&status.clock===null)anim=requestAnimationFrame(ripple);
  canvas.dataset.tri=stats.tri;canvas.dataset.draws=stats.draws;return stats;
 }
 const pickTarget=new T.WebGLRenderTarget(1,1);
 function pick(x,y){
  P.pick.value=1;P.point.value.set(x/innerWidth,1-y/innerHeight);
  R.setRenderTarget(pickTarget);R.render(screen,ortho);
  const v=new Uint8Array(4);R.readRenderTargetPixels(pickTarget,0,0,1,1,v);
  R.setRenderTarget(null);P.pick.value=0;
  const dist=(v[0]*65536+v[1]*256+v[2])/4096;
  if(dist>1500||dist<.06)return null;
  return V(x/innerWidth*2-1,1-y/innerHeight*2,1).applyMatrix4(cam.projectionMatrixInverse).multiplyScalar(dist/cam.far).applyMatrix4(cam.matrixWorld);
 }
 progress(93,'计算日照与阴影');await next();await next();
 return {cam,focus,draw,pick,status,prepareZone,attach,loaded:()=>!!spring,refresh:()=>shadowDirty=true,grove:()=>grove,groveAudit:()=>grove&&grove.audit(),statsTrees:()=>statsTrees,chunks:()=>chunks};
}


