import * as T from 'three';
import {from85,unpackScene} from './codec.js';
import {detailFrag,detailVert} from './detail.js';
// Ultra only. No additional material samplers on existing city programs.
export const profiles=JSON.parse(document.getElementById('stoneMeta').textContent);
export async function bytes([url,n,hash,raw]){
 const el=document.getElementById(url);
 for(let i=0;i<3;i++){
  try{
   let a;
   if(el)a=from85(el.textContent,n);
   else{let r=await fetch(url,{cache:i?'reload':'default'});if(!r.ok)throw Error('HTTP '+r.status);a=new Uint8Array(await r.arrayBuffer())}
   if(a.byteLength!==n)throw Error('资源长度异常');
   if(crypto.subtle){
    const h=new Uint8Array(await crypto.subtle.digest('SHA-256',a));
    if(!h.every((v,j)=>v===parseInt(hash.slice(j*2,j*2+2),16)))throw Error('分包校验失败')
   }
   if(raw){a=await unpackScene([[a,n,raw]])}
   el?.remove();return a;
  }catch(e){if(i===2||el)throw e}
 }
}
const cached={};
export function loadImage(name,R){
 if(!cached[name])cached[name]=(async()=>{
  const a=await bytes(profiles[name]);
  const bmp=await createImageBitmap(new Blob([a],{type:name==='mineral'&&a[0]===137?'image/png':name.startsWith('form')?'image/jpeg':'image/webp'}),{imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'});
  const t=new T.Texture(bmp);t.needsUpdate=true;t.wrapS=T.RepeatWrapping;
  t.wrapT=name==='sky'?T.ClampToEdgeWrapping:T.RepeatWrapping;t.anisotropy=1;
  if(name==='sky'||name.startsWith('photo'))t.colorSpace=T.SRGBColorSpace;R.initTexture(t);return t
 })().catch(e=>{delete cached[name];throw e});
 return cached[name]
}
const patch=`
 if(dist<21. && slab.z>.001 && n.z>.63){
  float fade=(1.-smoothstep(6.,20.,dist))*(1.-smoothstep(12.,25.,length(world.xy-vec2(-43.,-95.))));
  vec2 coord=mat2(.92,.39,-.39,.92)*world.xy*.483+vec2(.387,.725)*paletteId;
  vec4 chip=texture2D(mineral,coord);
  vec2 d=min(slab.xy,1.-slab.xy)*slab.zw*8.;
  float e=min(d.x,d.y);
  float wear=clamp(.5-chip.a,-.5,.5);
  float lip=1.-smoothstep(.001,.027+chip.a*.048,e);
  float rim=1.-smoothstep(.004,.08,e);
  float pits=smoothstep(.13,.4,wear);
  vec2 h=chip.rg*2.-1.;
  vec2 slope=mat2(.92,-.39,.39,.92)*h;
  vec2 f=vec2(dFdx(e),dFdy(e));
  vec2 edgeNormal=(f.x*vec2(dy.y,-dy.x)+f.y*vec2(-dx.y,dx.x))/max(1e-7,abs(dx.x*dy.y-dy.x*dx.y));
  edgeNormal*=inversesqrt(max(1.,dot(edgeNormal,edgeNormal)));
  n=normalize(n+vec3(fade*(slope*(.42+.39*rim)-edgeNormal*lip*(.32+.27*wear)),0.));
  color*=1.-fade*(.27*wear+.136*pits+lip*.30+rim*(.08+.28*wear)+.038);
  rough=clamp(rough+fade*(.12*wear-.13+.21*rim),.35,.94);
 }
`;
export function localStone(R,U,chunks){
 let road=null,task={};
 async function prepare(zone){
  if(zone!=='road')return;
  if(task[zone])return task[zone];
  return task[zone]=(async()=>{
   const [map,b]=await Promise.all([loadImage('mineral',R),unpackScene([profiles.edge])]);
   const uniforms={...U,mineral:{value:map}};
   if(b){
    const geo=chunks.find(o=>o.i===173).lod[0].ob.geometry;
    if(b.length!==geo.attributes.position.count*8)throw Error('铺石数据与原城不符');
    geo.setAttribute('tile',new T.BufferAttribute(new Uint16Array(b.buffer,b.byteOffset,b.length/2),4,true));
   }
   const vertexShader='attribute vec4 tile; varying vec4 slab;\n'+detailVert.replace('paletteId=code;', 'slab=tile;paletteId=code;');
   // All 7 material IDs in chunk 173 use kind 1. Drop the unused banner lookup to free a sampler.
   const fragmentShader='uniform sampler2D mineral;\nvarying vec4 slab;\n'+detailFrag.replace('texture2D(t8,st)','vec4(0.)').replace('int kind=int(tint.a+.5);','int kind=1;').replace('float morning=',patch+'\n float morning=');
   const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:fastShadows(fragmentShader),side:T.DoubleSide});
   road=material;
   return material
  })().catch(e=>{delete task[zone];throw e})
 }
 return {prepare,choose(i,cam){
   if(i===173&&road&&Math.abs(cam.x+43)<42&&Math.abs(cam.y+95)<42)return road;
 }};
}


export async function pageIndex(R){
 const tile=await bytes(profiles.pages);
 const t=new T.DataTexture(tile,128,128,T.RGBAFormat,T.UnsignedByteType);
 t.needsUpdate=true;t.magFilter=t.minFilter=T.NearestFilter;R.initTexture(t);return t
}

// Inside the close shadow map's fully covered region the distant sample has zero weight.
export function fastShadows(fs){
 return fs.replace(/float vis=visibility\(world,n,cosine\);[\s\S]*?vis=mix\(vis,closeVis,weight\);\s*\}/,
 'float weight=0.,vis=1.;if(localOn>.5)vis=nearVisibility(world,n,cosine,weight);if(weight<1.)vis=mix(visibility(world,n,cosine),vis,weight);');
}
