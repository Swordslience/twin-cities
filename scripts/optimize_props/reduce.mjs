import {MeshoptSimplifier as S} from 'meshoptimizer';
import fs from 'node:fs';
import path from 'node:path';
const models = {lion:'狮子', pillar:'天安门柱子', tortoise:'大乌龟', crane:'丹顶鹤', urn:'大缸', incense:'炼丹炉', tree:'树',trunk:'树干'};
const folder = process.env.SOURCE || 'F:/3D素材';
const tmp = process.env.TEMP_MESH || 'prop-mesh-cache';
fs.mkdirSync(tmp,{recursive:true});
const id=process.argv[2];
const bytes=fs.readFileSync(path.join(folder,models[id]+'.glb'));
const metaLen=bytes.readUInt32LE(12),meta=JSON.parse(bytes.toString('utf8',20,20+metaLen));
const raw=bytes.subarray(28+metaLen);
function read(a,Type=Float32Array) {
 const acc=meta.accessors[a],v=meta.bufferViews[acc.bufferView];
 if(v.byteStride||acc.byteOffset)throw Error('Expected tightly packed attributes');
 return new Type(raw.buffer,raw.byteOffset+(v.byteOffset||0),v.byteLength/4);
}
const prim=meta.meshes[0].primitives[0];
let pos=read(prim.attributes.POSITION),nor=read(prim.attributes.NORMAL),uv=read(prim.attributes.TEXCOORD_0),indices=read(prim.indices,Uint32Array);
if (pos.length!==nor.length||pos.length/3!==uv.length/2) throw Error('Unsupported buffer');
await S.ready;
console.log('begin',id,indices.length/3,pos.length/3);
console.time('reduce');
const [small]=S.simplifyWithAttributes(indices,pos,3,uv,2,[.12,.12],null,3*190000,.012,['Prune','RegularizeLight']);
const goal=({pillar:125000,tree:115000,urn:68000,crane:75000,tortoise:96000,trunk:70000,incense:78000})[id]||110000;
console.log('seams',small.length/3);
const [detail,err]=S.simplifyWithAttributes(small,pos,3,uv,2,[.2,.2],null,Math.min(goal*3,small.length),.025,['Permissive','Prune','RegularizeLight','Sparse']);
const [mid,e2]=S.simplifyWithAttributes(detail,pos,3,uv,2,[.10,.10],null,(id==='tree'?11500:15500)*3,.05,['Permissive','Prune','RegularizeLight','Sparse']);
const [low,e3]=S.simplifyWithAttributes(mid,pos,3,uv,2,[.014,.014],null,(id==='tree'?1800:2600)*3,.1,['Permissive','Prune','Sparse']);
console.log('lod',id,detail.length/3,mid.length/3,low.length/3,err,e2,e3);
console.timeEnd('reduce');
function compact(ind,arrays){
 const [map,n]=S.compactMesh(ind);
 return [ind,...arrays.map((a)=>{
  const stride=a===uv?2:3;
  const b=new Float32Array(n*stride);
  for(let i=0;i<map.length;++i)if(map[i]<n)for(let k=0;k<stride;++k)b[map[i]*stride+k]=a[i*stride+k];
  if(!b.every(Number.isFinite))throw Error("bad vertices");
  return b;
 })];
}
function dump(tag,ind){
 const [i,p,n,t]=compact(ind,[pos,nor,uv]);
 const header=new Uint32Array([i.length,p.length/3]);
 fs.writeFileSync(path.join(tmp,id+'_'+tag+'.bin'),Buffer.concat([header,i,p,n,t].map(a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength))));
}
dump('close',detail); dump('medium',mid); dump('far',low);
