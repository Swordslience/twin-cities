import {NodeIO} from '@gltf-transform/core';
import {KHRDracoMeshCompression,EXTTextureWebP} from '@gltf-transform/extensions';
import draco from 'draco3dgltf';
const io=new NodeIO().registerExtensions([KHRDracoMeshCompression,EXTTextureWebP]).registerDependencies({'draco3d.decoder':await draco.createDecoderModule({})});
const file=process.argv[2];
const doc=await io.read(file);
const mats=new Map();
for(const mesh of doc.getRoot().listMeshes())for(const p of mesh.listPrimitives()){
  const name=p.getMaterial()?.getName()||'none';
  const c=p.getAttribute('COLOR_0');const n=p.getIndices()?.getCount()/3||p.getAttribute('POSITION')?.getCount()/3||0;
  const r=mats.get(name)||{tris:0,hasColor:false,min:[9,9,9],max:[-1,-1,-1],sum:[0,0,0],n:0};
  r.tris+=n;
  if(c){r.hasColor=true;const a=c.getArray(),dim=c.getElementSize(),cnt=c.getCount();for(let i=0;i<cnt;i+=Math.max(1,Math.floor(cnt/2000))){for(let k=0;k<Math.min(3,dim);k++){const v=a[i*dim+k];r.min[k]=Math.min(r.min[k],v);r.max[k]=Math.max(r.max[k],v);r.sum[k]+=v}r.n++;}}
  mats.set(name,r);
}
for(const [name,r] of mats){console.log(name.padEnd(28),String(Math.round(r.tris)).padStart(8),r.hasColor?`C mean ${r.sum.map(x=>(x/Math.max(1,r.n)).toFixed(2)).join(',')} range ${r.min.slice(0,3).map(x=>x.toFixed(2)).join(',')}..${r.max.slice(0,3).map(x=>x.toFixed(2)).join(',')}`:'no color')}