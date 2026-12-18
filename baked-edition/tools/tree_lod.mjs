import fs from 'node:fs';
import {NodeIO} from '@gltf-transform/core';
import {KHRDracoMeshCompression,EXTTextureWebP} from '@gltf-transform/extensions';
import draco from 'draco3dgltf';
import {MeshoptSimplifier as MS} from 'meshoptimizer';
await MS.ready;
const io=new NodeIO().registerExtensions([KHRDracoMeshCompression,EXTTextureWebP]).registerDependencies({'draco3d.decoder':await draco.createDecoderModule({}),'draco3d.encoder':await draco.createEncoderModule({})});
const src='src22/assets/models_opt/fc_trees.glb', out='src22/release/baked/baked/models_opt/fc_trees.glb';
const doc=await io.read(src); const root=doc.getRoot();
let before=0,after=0; const leafKeep=1.0, barkKeep=0.42;
for(const mesh of root.listMeshes()){
 for(const p of mesh.listPrimitives()){
  const id=p.getMaterial()?.getName()||'';
  const pos=p.getAttribute('POSITION').getArray(), ix=p.getIndices();
  const idx=new Uint32Array(ix.getArray()), count=idx.length/3; before+=count;
  const isLeaf=/leaf|needle|sapling/.test(id)||mesh.getName()?.startsWith('Willow');
  const target=Math.max(8,Math.floor(count*(isLeaf?leafKeep:barkKeep)));
  if(isLeaf||count<=target){after+=count;continue;}
  const scale=MS.getScale(pos,3);
  const err=Math.min(.05,0.55/Math.max(.001,scale));
  let [pick]=MS.simplify(idx,pos,3,3*target,err,['Permissive','Prune','RegularizeLight']);
  if(pick.length<9||pick.length/3>=count){after+=count;continue;}
  const [remap,len]=MS.compactMesh(pick);
  for(const att of p.listAttributes()){
   const dim=att.getElementSize(),old=att.getArray(),buf=new old.constructor(len*dim);
   for(let i=0;i<remap.length;i++){const j=remap[i];if(j===0xffffffff)continue;for(let n=0;n<dim;n++)buf[j*dim+n]=old[i*dim+n];}
   att.setArray(buf);
  }
  ix.setArray(len<65535?new Uint16Array(pick):pick);
  after+=pick.length/3;
 }
}
doc.createExtension(KHRDracoMeshCompression).setRequired(true).setEncoderOptions({method:KHRDracoMeshCompression.EncoderMethod.EDGEBREAKER,encodeSpeed:5,decodeSpeed:5,quantizePosition:18,quantizeNormal:9,quantizeTexcoord:13,quantizeColor:8});
const bin=await io.writeBinary(doc); fs.writeFileSync(out,bin);
console.log('fc_trees leaf-preserving LOD tris',Math.round(before),'->',Math.round(after),'bytes',bin.length);
