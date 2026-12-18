import {mount} from './mount.mjs';
import draco from 'draco3dgltf';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import assert from 'node:assert/strict';
const models = {lion:'狮子', pillar:'天安门柱子', tortoise:'大乌龟', crane:'丹顶鹤', urn:'大缸', incense:'炼丹炉', tree:'树',trunk:'树干'};
const folder=process.env.SOURCE||'F:/3D素材';
const out=process.env.GLB_OUT||'optimized-props';
fs.mkdirSync(out,{recursive:true});
const tmp=process.env.TEMP_MESH||'prop-mesh-cache';
const D=await draco.createEncoderModule({});
const M=await draco.createDecoderModule({});
// Edgebreaker can duplicate points and discard degenerate faces. Use the
// actual decoded layout and bounds in the glTF accessors for all importers.
function decodedLayout(bits,key,min,max) {
 const decoder=new M.Decoder(),buf=new M.DecoderBuffer(),mesh=new M.Mesh();
 buf.Init(new Int8Array(bits.buffer,bits.byteOffset,bits.length),bits.length);
 const ok=decoder.DecodeBufferToMesh(buf,mesh);
 assert(ok.ok(),ok.error_msg());
 const pos=new M.DracoFloat32Array();
 decoder.GetAttributeFloatForAllPoints(mesh,decoder.GetAttributeByUniqueId(mesh,key),pos);
 min.fill(Infinity);max.fill(-Infinity);
 for(let i=0;i<pos.size();i++){
   const v=pos.GetValue(i);
   min[i%3]=Math.min(min[i%3],v);max[i%3]=Math.max(max[i%3],v);
 }
 const layout=[mesh.num_points(),mesh.num_faces()*3];
 [pos,mesh,buf,decoder].forEach(o=>M.destroy(o));
 return layout;
}
const align=n=>(n+3)&~3;
const ext='KHR_draco_mesh_compression';
const wext='EXT_texture_webp';
sharp.concurrency(2);
function grabImages(filename){
 const fd=fs.openSync(filename,'r');
 const header=Buffer.alloc(20);fs.readSync(fd,header);
 const l=header.readUInt32LE(12),js=Buffer.alloc(l);fs.readSync(fd,js);
 const doc=JSON.parse(js);
 const readTex=({index})=>{
   const im=doc.images[doc.textures[index].source],view=doc.bufferViews[im.bufferView];
   const b=Buffer.alloc(view.byteLength);fs.readSync(fd,b,0,b.length,28+l+view.byteOffset);
   return b;
 };
 const mat=doc.materials[0],pbr=mat.pbrMetallicRoughness;
 const result=[readTex(pbr.baseColorTexture),readTex(mat.normalTexture),readTex(pbr.metallicRoughnessTexture)];
 fs.closeSync(fd);
 return result;
}
async function create(id,tier,images) {
 const near=tier==='close',far=tier==='far';
 const data=fs.readFileSync(path.join(tmp,id+'_'+tier+'.bin'));
 let length=data.readUInt32LE(0), count=data.readUInt32LE(4);
 let offset=8;
 function chunk(Type,n) {
   const a=new Type(data.buffer,data.byteOffset+offset,n);
   offset+=4*n;
   return a;
 }
 let index=chunk(Uint32Array,length),pos=chunk(Float32Array,count*3),norm=chunk(Float32Array,count*3),uv=chunk(Float32Array,count*2);
 assert.equal(offset,data.length);
 if(process.env.MOUNT==='yes'){
   [index,pos,norm,uv]=mount(id,index,pos,norm,uv,far);
   length=index.length;count=pos.length/3;
 }
 assert(pos.every(Number.isFinite)&&norm.every(Number.isFinite)&&uv.every(Number.isFinite));
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<count*3;i++){
   const v=pos[i]; min[i%3]=Math.min(v,min[i%3]);max[i%3]=Math.max(v,max[i%3]);
 }
 assert(max[1]-min[1]>.48 && max[1]<1.1 && min[1]>-.1 && index.every(k=>k<count),id+' invalid bounds');
 const e=new D.Encoder(),builder=new D.MeshBuilder(),m=new D.Mesh(),output=new D.DracoInt8Array();
 builder.AddFacesToMesh(m,index.length/3,index);
 const attrs={},accessors=[],keys={};
 function add(name,kind,size,a,bits,extra={}) {
   keys[name]=builder.AddFloatAttributeToMesh(m,kind,count,size,a);
   assert(keys[name]>=0);
   e.SetAttributeQuantization(kind,bits);
   attrs[name]=accessors.length;
   accessors.push({componentType:5126,count,type:'VEC'+size,...extra});
 }
 add('POSITION',D.POSITION,3,pos,near?15:13,{min,max});
 add('NORMAL',D.NORMAL,3,norm,near?10:8);
 if(far){
   const {data:rgb,info:{width:w,height:h}}=await sharp(images[0]).resize(512,512).removeAlpha().raw().toBuffer({resolveWithObject:true});
   const colour=new Float32Array(count*3);
   for(let i=0;i<count;i++) {
     const u=Math.min(w-1,Math.max(0,Math.floor(uv[2*i]*w)));
     const v=Math.min(h-1,Math.max(0,Math.floor(uv[2*i+1]*h)));
     for(let c=0;c<3;c++){
       const x=rgb[3*(v*w+u)+c]/255;
       colour[3*i+c]=x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
     }
   }
   add('COLOR_0',D.COLOR,3,colour,8);
 }else add('TEXCOORD_0',D.TEX_COORD,2,uv,near?14:12);
 e.SetSpeedOptions(5,5);
 e.SetEncodingMethod(D.MESH_EDGEBREAKER_ENCODING);
 const size=e.EncodeMeshToDracoBuffer(m,output);
 assert(size>0);
 const bits=Buffer.alloc(size);
 for(let i=0;i<size;i++)bits[i]=output.GetValue(i);
 [e,builder,m,output].forEach(o=>D.destroy(o));
 [count,length]=decodedLayout(bits,keys.POSITION,min,max);
 for(const a of accessors) a.count=count;
 const buffers=[],views=[];
 let bytes=0;
 function append(b){
    const idx=views.length;
    views.push({buffer:0,byteOffset:bytes,byteLength:b.length});
    buffers.push(b,Buffer.alloc(align(b.length)-b.length));bytes+=align(b.length);
    return idx;
 }
 const geo=append(bits);
 const ind=accessors.length;
 accessors.push({count:length,componentType:count<=65535?5123:5125,type:'SCALAR'});
 const mat={name:'fine_'+id,pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.77}};
 const doc={
   asset:{version:'2.0',generator:'Twin Cities | classroom LOD'},
   extensionsUsed:[ext],extensionsRequired:[ext],scene:0,scenes:[{nodes:[0]}],
   nodes:[{mesh:0,name:id,extras:{tier}}],meshes:[{primitives:[{attributes:attrs,indices:ind,material:0,extensions:{[ext]:{bufferView:geo,attributes:keys}}}]}],
   accessors,bufferViews:views,materials:[mat]
 };
 if(!far){
   doc.extensionsUsed.push(wext);doc.extensionsRequired.push(wext);
   doc.images=[];doc.textures=[];
   for(let k=0;k<(near?3:1);k++){
     const cap=near?(k===0?2048:k===1?1536:1024):640;
     const b=await sharp(images[k]).resize({width:cap,withoutEnlargement:true}).webp({quality:near?[90,86,80][k]:82,effort:4,smartSubsample:true}).toBuffer();
     doc.images.push({bufferView:append(b),mimeType:'image/webp'});
     doc.textures.push({extensions:{[wext]:{source:k}}});
   }
   mat.pbrMetallicRoughness.baseColorTexture={index:0};
   if(near){
     mat.normalTexture={index:1,scale:.78};
     mat.pbrMetallicRoughness.metallicRoughnessTexture={index:2};
     mat.pbrMetallicRoughness.metallicFactor=1;
     mat.pbrMetallicRoughness.roughnessFactor=1;
   }
 }
 doc.buffers=[{byteLength:bytes}];
 const js=Buffer.from(JSON.stringify(doc)),jlen=align(js.length);
 const head=Buffer.alloc(20),bh=Buffer.alloc(8);
 head.write('glTF');head.writeUInt32LE(2,4);head.writeUInt32LE(28+jlen+bytes,8);
 head.writeUInt32LE(jlen,12);head.write('JSON',16);
 bh.writeUInt32LE(bytes);bh.write('BIN\0',4);
 const result=Buffer.concat([head,js,Buffer.alloc(jlen-js.length,32),bh,...buffers]);
 fs.writeFileSync(path.join(out,id+'-'+tier+'.glb'),result);
 console.log(id,tier,length/3,count,result.length);
}
for(const id of process.argv.slice(2)){
 const images=grabImages(path.join(folder,models[id]+'.glb'));
 for(const tier of ['far','medium','close']) await create(id,tier,images);
}
