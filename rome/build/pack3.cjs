const fs=require('fs'),z=require('zlib'),sharp=require('sharp'),{MeshoptEncoder:E}=require('meshoptimizer'),{pos:p,uv,norm:n,meta,data}=require('./raw.cjs');
const min=meta.accessors[0].min,max=meta.accessors[0].max;
const zstd=b=>z.zstdCompressSync(b,{params:{[z.constants.ZSTD_c_compressionLevel]:14}});
let buffers=[],pixels;
function put(b){let i=buffers.reduce((n,x)=>n+x.length,0);buffers.push(b);return [i,b.length]}
function geo(goal){
 let f=fs.readFileSync('indices'+goal+'.bin'),idx=new Uint32Array(f.buffer,f.byteOffset,f.byteLength/4);
 let flags=new Uint8Array(p.length/3).fill(255);
 let seams=0;
 for(let i=0;i<idx.length;i+=3){
  for(let a=0;a<3;a++){let j=idx[i+a],k=idx[i+(a+1)%3];
   const scale=Math.hypot(p[3*j]-p[3*k],p[3*j+1]-p[3*k+1],p[3*j+2]-p[3*k+2]);
   if(Math.hypot(uv[2*j]-uv[2*k],uv[2*j+1]-uv[2*k+1])>Math.max(.009,3.4*scale)){
    flags[idx[i]]=flags[idx[i+1]]=flags[idx[i+2]]=0;seams++;break;
   }
  }
 }
 console.log('seam triangles',seams);
 let [remap,count]=E.reorderMesh(idx,true,true);
 let v=Buffer.alloc(count*20),q=new Uint16Array(v.buffer,v.byteOffset,count*10),s=new Int16Array(v.buffer,v.byteOffset,count*10);
 let low=[1,1,1],high=[0,0,0],bottom=1;
 for(let i=0;i<remap.length;i++){
  let j=remap[i];if(j>=count)continue;
  for(let a=0;a<3;a++){
   q[j*10+a]=Math.round((p[3*i+a]-min[a])*65535/(max[a]-min[a]));
   s[j*10+3+a]=Math.round(n[3*i+a]*32767);
  }
  for(let a=0;a<2;a++)q[j*10+6+a]=Math.round(uv[2*i+a]*65535);
  const x0=uv[2*i]*2048-.5,y0=uv[2*i+1]*2048-.5,xx=Math.max(0,Math.min(2046,Math.floor(x0))),yy=Math.max(0,Math.min(2046,Math.floor(y0)));
  const u=x0-xx, vv=y0-yy;
  for(let d=0;d<3;d++){
   let t=(xx+yy*2048)*3+d;
   v[j*20+16+d]=Math.max(0,Math.min(255,Math.round((pixels[t]*(1-u)+pixels[t+3]*u)*(1-vv)+(pixels[t+6144]*(1-u)+pixels[t+6147]*u)*vv)));
  }
  v[j*20+19]=flags[i];
  let x=p[3*i],y=p[3*i+1],zz=p[3*i+2];
  if(y<.1){let k=x<-.051?0:x<.085?1:2;low[k]=Math.min(low[k],y)}
  if(x>.21&&y>.414&&y<.56){bottom=Math.min(bottom,y);for(let a=0;a<3;a++)high[a]=Math.max(high[a],p[3*i+a])}
 }
 for(let a=0;a<count;a++)if(Math.hypot(...s.subarray(a*10+3,a*10+6))<32000)throw Error('Bad normal '+a);console.log('count',count,'feet',low,'pillar crop',bottom,high);
 let vertices=put(E.encodeVertexBuffer(v,count,20)),faces=put(E.encodeIndexBuffer(new Uint8Array(idx.buffer,idx.byteOffset,idx.byteLength),idx.length,4));
 return {count,ni:idx.length,vertices,faces}
}
(async()=>{
 await E.ready; pixels=await sharp(data(5)).raw().toBuffer();
 for(let edition of ['ultra','hd']){
  buffers=[];
  const full=edition==='ultra';
  let info={min,max,source:meta.asset,lods:[geo(full?255000:121000),geo(26000)],maps:[]};
  for(let [i,w,quality] of [[5,full?2048:1536,full?93:89],[4,full?2048:1024,full?89:84],[6,full?1024:768,85]]){
   let map=await sharp(data(i)).resize(w,w).webp({quality,effort:5,smartSubsample:true}).toBuffer();
   info.maps.push(put(map));
  }
  let raw=Buffer.concat(buffers),b=zstd(raw);
  info.parts=[['solBody',b.length,raw.length]];
  fs.writeFileSync('sol-'+edition+'.bin',b);fs.writeFileSync('sol-'+edition+'.json',JSON.stringify(info));
  console.log(edition,info.lods,info.maps,info.parts)
 }
})().catch(e=>{console.error(e);process.exitCode=1})
