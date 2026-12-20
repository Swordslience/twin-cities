import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import sharp from 'sharp';import zlib from 'node:zlib'
const [src,out]=process.argv.slice(2),w=(p,x)=>{fs.mkdirSync(path.dirname(out+'/'+p),{recursive:true});fs.writeFileSync(out+'/'+p,x)};
const md=b=>crypto.createHash('sha256').update(b).digest('hex').slice(0,20);
const read=f=>fs.readFileSync(src+'/'+f);
const map={},uploads={},levels=['fast','balanced','ultra'];
function archive(data,original=false){
 const id=md(data);if(!map[id]||original&&map[id].gzip){
  const zipped=original?data:zlib.gzipSync(data,{level:3});
  const stream=zipped.length<data.length*.92?zipped:data;
  const parts=[];
  for(let i=0;i<stream.length;i+=512*1024){
   const code=stream.subarray(i,i+512*1024).toString('base64');
   const chunk='packs/'+id+'-'+parts.length+'.js',body='TC.receive("'+id+'",'+parts.length+',"'+code+'");';
   w(chunk,body);parts.push([chunk,body.length]);
  }
  map[id]={parts,gzip:stream!==data,bytes:data.length}
 }
 return id
}
const mime={'webp':'image/webp',png:'image/png',jpg:'image/jpeg',mp3:'audio/mpeg',wasm:'application/wasm',js:'text/javascript',hdr:'application/octet-stream'};
function group(items,original=false){
 const sizes=[],body=[];let offset=0;
 for(const [fn,bytes,type] of items){sizes.push([fn,offset,bytes.length,type||mime[fn.split('.').pop()]]);body.push(bytes);offset+=bytes.length}
 return {id:archive(Buffer.concat(body),original),items:sizes}
}
const lib='vendor/three/jsm/libs/draco/gltf/';
const common=group(['draco_decoder.wasm','draco_wasm_wrapper.js'].map(f=>[lib+f,read(lib+f)]),true)
const assets=fn=>fs.readdirSync(src+'/assets/'+fn);
const bakedHero=/^(bj_imperial_tile_diff|baked_(dougong|screen|geshan_door|lacquer|wuying)_diff|fc_(court|causeway|ashlar|wall|grass|rock|mosaic|plaques_atlas_diff|danbi_dragon_diff))/;
const bakedLeaf=/^(fc_(willow|scale_leaf|spray_juniper|spray_pine)|foliage_)/;
const bakedDim=n=>bakedHero.test(n)?2048:bakedLeaf.test(n)?1536:1024;
const imageCache=new Map();
async function image(file,size,quality){
 const key=file+size+quality;
 if(!imageCache.has(key))imageCache.set(key,await sharp(read(file)).resize(size,size,{fit:'inside',withoutEnlargement:true}).webp({quality,effort:3}).toBuffer())
 return imageCache.get(key)
}
for(const city of ['beijing','rome']){
 const bj=city==='beijing';
 const audio=group(assets('audio').filter(n=>n.endsWith('.mp3')&&(/_rm_/.test(n)!==bj)&&!n.includes('compare')).map(n=>['assets/audio/'+n,read('assets/audio/'+n)]),bj);
 const tierLevels=bj?[...levels,'baked']:levels;
 for(const tier of tierLevels){
  const fast=tier==='fast',high=tier==='ultra',bakedTier=tier==='baked',cfg=uploads[city+'-'+tier]={start:[common,audio],base:{},near:{}};
  const tex=[],pbrNames=new Set();
  for(const n of assets('textures/pbr')){
   if(!/\.(webp|png)$/.test(n))continue;
   if(bj?/^rm_/.test(n):!(/^(rm_|shared_|bj_pine_bark|fc_spray_pine|foliage_)/.test(n)))continue;
   pbrNames.add(n);
   let key='assets/textures/pbr/'+n;
   if(bakedTier){
    if(/_(norm|rough)\d*\.(webp|png)$/.test(n))continue;
    const ov='assets/textures/baked_src/'+n;
    const file=fs.existsSync(src+'/'+ov)?ov:key;
    const d=bakedDim(n);
    const bin=await image(file,d,d>=2048?88:91);
    tex.push([key,bin,'image/webp']);continue;
   }
   let dim=fast?384:bj?1152:574;
   if(/_photo|_portrait|d_|fc_spray|_leaf|_pine|foliage/.test(n))dim=fast?512:bj?1536:856;
   if(fast&&/_norm|_rough/.test(n))dim=128;
   let file=key;
   if(fast&&fs.existsSync(src+'/assets/textures/pbr_fast/'+n))file='assets/textures/pbr_fast/'+n;
   const bin=high?read(key):await image(file,dim,fast?74:bj?91:77);
   tex.push([key,bin,high?null:'image/webp'])
  }
  if(bakedTier&&fs.existsSync(src+'/assets/textures/baked_src')){
   for(const n of assets('textures/baked_src')){
    if(!/\.(webp|png)$/.test(n)||pbrNames.has(n)||n==='seal_roundel.png'||n.endsWith('.orig'))continue;
    const d=bakedDim(n),key='assets/textures/pbr/'+n;tex.push([key,await image('assets/textures/baked_src/'+n,d,d>=2048?88:91),'image/webp']);
   }
  }
  if(bj)for(const n of assets('axis')){let f='assets/axis/'+n;tex.push([f,high?read(f):await image(f,fast?384:1536,90),high?null:'image/webp'])}
  const water='assets/textures/waternormals.jpg';tex.push([water,read(water)])
  let batch=[],total=0;
  for(const item of tex){
    batch.push(item);total+=item[1].length;
    if(total>3500000){cfg.start.push(group(batch,high));batch=[];total=0}
  }
  if(batch.length)cfg.start.push(group(batch,high));
  if((high||bakedTier)&&bj){let f='assets/textures/kloofendal_48d.hdr';cfg.sky=group([[f,read(f)]],true)}
  for(const kind of bj?['models_opt','fine']:['models_opt'])for(const n of assets(kind)){
   if(!n.endsWith('.glb')||(bj===n.startsWith('rm_')))continue;
   const file=kind+'/'+n,f='assets/'+file,baked=t=>'baked/'+t+'/'+file;
   // Each chapter has exactly one permanent geometry per building.
   const useSource=high||!bj||(tier==='balanced'&&/sq_plaza_monument|stoneguardian|xiezhi/.test(n));
   if(fast&&n.endsWith('-close.glb')&&!n.startsWith('jialiang')&&!n.startsWith('chiwen'))continue;
   const type=n==='jialiang-close.glb'?'balanced':tier;
   const bytes=useSource||!fs.existsSync(baked(type))?read(f):fs.readFileSync(baked(type));
   cfg.base[f]=archive(bytes,high);
  }
  const ids=new Set([...cfg.start.map(g=>g.id),...Object.values(cfg.base),...Object.values(cfg.near),cfg.sky?.id].filter(Boolean));
  console.log(city,tier,Math.round([...ids].flatMap(k=>map[k].parts).reduce((s,a)=>s+a[1],0)/1e4)/100,'MB');
 }
}
// R29 desktop archive references existing, hash-addressed ultra models. Never copy pack bytes.
const desktop=uploads['beijing-baked'],ultra=uploads['beijing-ultra'];
if(desktop&&ultra){
  const base={...desktop.base};
  for(const [file,key] of Object.entries(ultra.base)){
    if(file.startsWith('assets/fine/')||file.endsWith('/sq_memorial_zhengyang.glb'))base[file]=key;
  }
  uploads['beijing-baked-hd']={...desktop,base};
}
fs.writeFileSync('files.json',JSON.stringify({map,uploads}));


