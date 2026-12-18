import {NodeIO} from '@gltf-transform/core';
import {KHRDracoMeshCompression,EXTTextureWebP} from '@gltf-transform/extensions';
import draco from 'draco3dgltf';
import fs from 'node:fs';
const io=new NodeIO().registerExtensions([KHRDracoMeshCompression,EXTTextureWebP]).registerDependencies({'draco3d.decoder':await draco.createDecoderModule({})});
const file=process.argv[2];
const doc=await io.read(file);
const root=doc.getRoot();
let tris=0,verts=0,meshes=0,prims=0;
const mats=new Map();
for(const mesh of root.listMeshes())for(const p of mesh.listPrimitives()){
  meshes++;prims++;
  const pos=p.getAttribute('POSITION');const idx=p.getIndices();
  if(pos)verts+=pos.getCount();if(idx)tris+=idx.getCount()/3;
  const mat=p.getMaterial();const name=mat?.getName()||'none';
  const r=mats.get(name)||{tris:0,attrs:Object.keys(p.listSemantics?{}:{}),colors:!!p.getAttribute('COLOR_0'),uv:!!p.getAttribute('TEXCOORD_0'),uv1:!!p.getAttribute('TEXCOORD_1')};
  r.tris+=(idx?idx.getCount():pos?.getCount()||0)/3;
  r.colors=r.colors||!!p.getAttribute('COLOR_0');r.uv=r.uv||!!p.getAttribute('TEXCOORD_0');r.uv1=r.uv1||!!p.getAttribute('TEXCOORD_1');
  mats.set(name,r);
}
console.log(JSON.stringify({file,meshes,prims,verts:Math.round(verts),tris:Math.round(tris),materials:[...mats.entries()].map(([name,r])=>({name,tris:Math.round(r.tris),colors:r.colors,uv:r.uv,uv1:r.uv1})).slice(0,30)},null,1));