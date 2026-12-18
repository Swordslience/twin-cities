import fs from 'node:fs'; import path from 'node:path';
import {NodeIO} from '@gltf-transform/core';
import {KHRDracoMeshCompression,EXTTextureWebP} from '@gltf-transform/extensions';
import {join,prune} from '@gltf-transform/functions';
import draco from 'draco3dgltf';
const io=new NodeIO().registerExtensions([KHRDracoMeshCompression,EXTTextureWebP]).registerDependencies({'draco3d.decoder':await draco.createDecoderModule({}),'draco3d.encoder':await draco.createEncoderModule({})});
const src='src22/release/baked/balanced/models_opt', out='src22/release/baked/baked/models_opt';
fs.mkdirSync(out,{recursive:true});
const skip=/^(Tianyi_Xiezhi|Distant_Beijing|Moat_bridges_and_courts|SQ_Memorial_Group_Placeholders)/;
const protectFiles=['fc_base_moat.glb','fc_trees.glb'];
function flatten(scene){
  const gather=(node)=>{ for(const c of [...node.listChildren()]){ gather(c); const me=c.getMesh(); if(me&&!skip.test(c.getName()||'')){ c.listParents().forEach(p=>{if(p!==node&&p.removeChild)p.removeChild(c)}); scene.addChild(c); } } };
  gather(scene);
}
for(const fn of fs.readdirSync(src).filter(f=>f.endsWith('.glb'))){
  if(protectFiles.includes(fn)){
    const bin=fs.readFileSync(path.join(src,fn)); fs.writeFileSync(path.join(out,fn),bin);
    console.log(fn,'copied (protect)',bin.length); continue;
  }
  const doc=await io.read(path.join(src,fn)); const root=doc.getRoot(); const scene=root.listScenes()[0];
  // 1) collect metadata-only nodes before join/prune can drop them
  const metas=[];
  for(const n of root.listNodes()){
    const ex=n.getExtras(); const nm=n.getName()||''; const hasMeta=Object.keys(ex).length>0; const isSocket=nm.startsWith('socket_');
    if(!hasMeta&&!isSocket) continue;
    if(n.getMesh()&&skip.test(nm)) continue;
    metas.push({name:nm,extras:ex,translation:[...n.getTranslation()],rotation:[...n.getRotation()],scale:[...n.getScale()]});
  }
  let primsBefore=0,nodesBefore=root.listNodes().length,tris=0;
  for(const m of root.listMeshes())for(const p of m.listPrimitives()){primsBefore++; const ix=p.getIndices(); tris+=(ix?ix.getCount():p.getAttribute('POSITION').getCount())/3;}
  flatten(scene);
  await doc.transform(join({keepMeshes:false,keepNamed:false,filter:n=>!skip.test(n.getName()||'')}));
  await doc.transform(prune({keepAttributes:true,keepIndices:true,keepLeaves:false}));
  // 2) re-attach metadata nodes (name + extras + transform)
  for(const m of metas){
    if(!m.name&&!Object.keys(m.extras).length) continue;
    const n=doc.createNode(m.name||undefined).setExtras(m.extras);
    if(m.translation.some(v=>Math.abs(v)>1e-6)) n.setTranslation(m.translation);
    if(m.rotation.some((v,i)=>Math.abs(v-(i===3?1:0))>1e-6)) n.setRotation(m.rotation);
    if(m.scale.some(v=>Math.abs(v-1)>1e-6)) n.setScale(m.scale);
    scene.addChild(n);
  }
  let primsAfter=0; for(const m of root.listMeshes())for(const p of m.listPrimitives())primsAfter++;
  doc.createExtension(KHRDracoMeshCompression).setRequired(true).setEncoderOptions({method:KHRDracoMeshCompression.EncoderMethod.EDGEBREAKER,encodeSpeed:5,decodeSpeed:5,quantizePosition:18,quantizeNormal:9,quantizeTexcoord:13,quantizeColor:8});
  const bin=await io.writeBinary(doc); fs.writeFileSync(path.join(out,fn),bin);
  console.log(fn,'nodes',nodesBefore,'->',root.listNodes().length,'metas',metas.length,'prims',primsBefore,'->',primsAfter,'tris',Math.round(tris),'bytes',bin.length);
}

