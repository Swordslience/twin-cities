import * as THREE from '../vendor/three/build/three.module.js';

// Mobile only: GLTFLoader 的几何视图默认共享整块 GLB ArrayBuffer（其中还含未释放的图片字节与 JSON），
// 拆成独立紧凑数组后，原始大包即可被 GC 回收，降低 iOS Safari  jetsam 闪退概率。
function detachBuffers(scene){
 if(!scene||!scene.traverse)return;
 const seen=new Set();
 scene.traverse(o=>{
  const g=o.geometry;if(!g)return;
  const compact=a=>{
   if(!a||seen.has(a)||!a.array||a.isInterleavedBufferAttribute)return;
   seen.add(a);
   const arr=a.array;
   if(arr.buffer&&(arr.byteOffset!==0||arr.byteLength!==arr.buffer.byteLength)){
    try{a.array=arr.slice()}catch(_){}
   }
  };
  for(const k of Object.keys(g.attributes||{}))compact(g.attributes[k]);
  for(const k of Object.keys(g.morphAttributes||{}))for(const a of g.morphAttributes[k])compact(a);
  if(g.index)compact(g.index);
 });
}
export function districtStream(loader,wake){
 const {bj,quality,files}=TC,slots=[],errors=[],high=quality==='ultra';
 const approaches={
  fc_inner_jingshan:[0,-300,380,330],fc_outer_court:[0,170,325,248],fc_south_zuzhe:[0,763,525,312],fc_walls_wumen:[0,426,440,170],
  sq_great_hall:[-383,1410,178,205],sq_national_museum:[360,1410,156,205],sq_plaza_monument:[0,1506,30,30],sq_memorial_zhengyang:[0,1760,96,140]};
 const members=root=>{let r=[];root.traverse(m=>{if(m.isMesh)r.push(m)});return r};
 let decoding=0,active=true;const waiters=[];
 async function parse(url,near=false){
   // Limit concurrent inflation on Beijing without changing the Rome queue.
   const early=bj?null:await TC.read(url,near);
   if(decoding>=(TC.weak?1:2))await new Promise(ok=>waiters.push(ok));
   else decoding++;
   try{const bytes=early??await TC.read(url,near);const parsed=await loader.parseAsync(bytes,'');if(TC.mobile)detachBuffers(parsed.scene);return parsed}
   finally{if(waiters.length)waiters.shift()();else decoding--}
 }
 loader.load=(url,ok,progress,no)=>{
  parse(url).then(data=>{
   if(bj&&files.near[url]){
    const name=url.split('/').pop().slice(0,-4),sculpt=name.startsWith('memorial-');
    const meshes=members(data.scene);
    slots.push({url,name,sculpt,meshes,base:meshes.map(o=>o.geometry),material:meshes.map(o=>o.material.name),rank:50,stamp:0})
   }
   ok(data);wake();
  }).catch(ex=>{no?.(ex);if(url.includes('models_opt'))TC.fail(ex)})
 };
 function rank(slot,eye){
  const {x,y,z}=eye,k=slot.name;
  if(slot.sculpt){const tag=k.slice(9,11);return Math.hypot(x-(tag[1]==='w'?-35.5:35.5),y-5,z-(tag[0]==='n'?1665:1837))/(high?79:53)}
  const [cx,cz,rx,rz]=approaches[k];
  const dz=Math.max(0,Math.abs(z-cz)-rz),dx=Math.max(0,Math.abs(x-cx)-rx);
  let r=Math.hypot(dx,dz,Math.max(0,y-27))/(high?180:106);
  if(k==='sq_memorial_zhengyang')r=Math.min(r,Math.hypot(x,Math.max(0,y-18),z-2020)/154);
  if(k==='sq_plaza_monument'&&Math.abs(z-1506)>225)r=Math.min(r, Math.hypot(Math.abs(x)-435,z-1120,y)/100);
  if(k==='fc_walls_wumen')r=Math.min(r,Math.hypot(Math.abs(x)-378,Math.max(0,Math.abs(z)-506),y)/112,Math.hypot(x,z+501,y)/154);
  return r;
 }
 function swap(s,on){
   if(s.on===on||!s.detail)return;
   s.on=on;
   s.meshes.forEach((o,i)=>{
     const p=s.detail[i],id=s.material[i];o.geometry=on?p.geometry:s.base[i];
     if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
     if(!s.maps[i])return;
     for(const [k,a,b] of s.maps[i])o.material[k]=on?b:a;
     o.material.needsUpdate=true;
   });wake();
 }
 function release(s){
  if(!s.detail)return;
  swap(s,false);
  for(const obj of s.detail){obj.geometry.dispose();for(const mat of [obj.material].flat()){
   for(const t of Object.values(mat))if(t?.isTexture){t.dispose();t.image?.close?.()}mat.dispose()
  }}
  s.detail=null;s.maps=null;
 }
 function apply(s,result){
   const detail=members(result.scene);
   if(detail.length!==s.meshes.length||detail.some((o,i)=>s.material[i]!==o.material.name))throw Error('细模结构不匹配 '+s.name);
   if(TC.mobile){for(const m of detail)if(m.geometry)m.geometry.userData.__streamDetail=true;}
   s.detail=detail;
   s.maps=detail.map((o,i)=>{
    const dest=s.meshes[i].material,m=o.material,maps=[];
    if(s.sculpt||s.material[i].startsWith('mat_sq_sculpt_')||s.material[i].includes('portrait')){
     for(const k of ['map','bumpMap','normalMap','roughnessMap','metalnessMap']){
       const t=k==='bumpMap'?m.map:m[k];
       if(t&&dest[k]){t.anisotropy=high?4:2;maps.push([k,dest[k],t])}
     }
    }
    return maps
   });
 }
 let loading=false,moving=false,allow=false;
 async function promote(){
   if(!active||!allow||loading||moving)return;
   const s=slots.filter(s=>s.rank<1&&!s.detail&&!s.failed).sort((a,b)=>a.rank-b.rank)[0];if(!s)return;
   loading=true;
   try{
    const data=await parse(s.url,true);
    apply(s,data);if(s.rank<1.3&&!moving)swap(s,true);
    s.stamp=performance.now()
   }catch(e){errors.push(String(e));s.failed=true;console.warn('保留基础细节',e)}
   finally{loading=false;wake();setTimeout(promote,95)}
 }
 let last=0;
 function update(eye,motion,ready){
  if(!bj)return;moving=motion;allow=ready;
  const now=performance.now();if(now-last<74)return;last=now;
  for(const s of slots){
    s.rank=rank(s,eye);
    if(!s.detail)continue;
    if(s.rank<(s.on?1.3:1)){s.stamp=now;swap(s,!moving||s.sculpt&&s.rank<.32)}
    else swap(s,false);
  }
  const resident=slots.filter(s=>s.detail).sort((a,b)=>a.stamp-b.stamp);
  let over=resident.length-(TC.mobile?1:TC.weak?2:high?4:5);
  for(const s of resident)if(!s.on&&s.rank>1.38&&(over>0||now-s.stamp>25000)){release(s);over--}
  promote()
 }
 return {update,stop(){active=false;slots.forEach(release)},status:()=>({pending:loading,near:slots.filter(s=>s.on).map(s=>s.name),resident:slots.filter(s=>s.detail).map(s=>s.name),errors,queued:slots.filter(s=>s.rank<1&&!s.detail&&!s.failed).length})}
}

