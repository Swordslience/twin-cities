// Local preprocessing of Poly Haven's CC0 pine_sapling_small 1k glTF.
// node scripts/garden_saplings.cjs <path-to-gltf> <path-to-twig-diff>
const fs=require('node:fs'), path=require('node:path'), sharp=require('sharp');
const {MeshoptSimplifier:S}=require('meshoptimizer');
const base=path.resolve(__dirname,'../assets/textures');
const g=JSON.parse(fs.readFileSync(process.argv[2]));
const b=fs.readFileSync(path.join(path.dirname(process.argv[2]),g.buffers[0].uri));
function data(n){
 const a=g.accessors[n],v=g.bufferViews[a.bufferView];
 const type={5126:Float32Array,5125:Uint32Array,5123:Uint16Array}[a.componentType];
 return new type(b.buffer,b.byteOffset+(a.byteOffset||0)+(v.byteOffset||0),a.count*({SCALAR:1,VEC3:3,VEC2:2}[a.type]));
}
(async()=>{
 await S.ready;
 const out=[];
 for (const m of g.meshes)for(const p of m.primitives){
  let index=new Uint32Array(data(p.indices)),pos=data(p.attributes.POSITION),uv=data(p.attributes.TEXCOORD_0);
  if (p.material) [index]=S.simplify(index,pos,3,Math.floor(index.length*.27/3)*3,.012,['Prune']);
  const [map,count]=S.compactMesh(index);
  let arr=new Float32Array(5*count);
  for(let i=0;i<map.length;i++) if(map[i]<count)arr.set([pos[3*i],-pos[3*i+2],pos[3*i+1],uv[i*2],1-uv[i*2+1]],map[i]*5);
  out.push(Buffer.from(new Uint32Array([count,index.length]).buffer),Buffer.from(arr.buffer),Buffer.from(index.buffer,index.byteOffset,index.byteLength));
  console.log(m.name,count,index.length/3);
 }
 fs.writeFileSync(path.join(__dirname,'sapling.mesh'),Buffer.concat(out));
 for(const [folder,w] of [['pbr',1024],['pbr_fast',512]])await sharp(process.argv[3]).resize(w).webp({quality:95}).toFile(path.join(base,folder,'fc_sapling.webp'));
})();
