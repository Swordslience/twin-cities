import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import sharp from 'sharp';import zlib from 'node:zlib'
const [src,out]=process.argv.slice(2)
// R31 packaging protocol:
//   R31_MODE=bin     -> online binary chunks (gzip6-or-raw group stream, split by R31_CHUNK)
//   R31_MODE=file    -> file:// package chunks (TC.receive + base64 JS, group codec still chosen per group)
//   R31_MODE=compat  -> file:// compatibility chunks without gzip (works without DecompressionStream)
//   R31_ONLY_EDITION -> only emit one upload edition in files.json (used for single-edition offline ZIP)
//   R31_ASSET_OVERLAY -> optional directory of replacement assets, relative to src
const MODE=process.env.R31_MODE||'bin';
const CHUNK=Math.max(262144,parseInt(process.env.R31_CHUNK||String(2*1024*1024),10));
const FILE_CHUNK=512*1024;
const PREFIX=process.env.R31_PACK_PREFIX||(MODE==='bin'?'packs/v31':MODE==='compat'?'packs/v31raw':'packs/v31file');
const ONLY=process.env.R31_ONLY_EDITION||'';
const AXIS_WEBP=process.env.R31_AXIS_WEBP==='1';
const overlay=process.env.R31_ASSET_OVERLAY?path.resolve(process.env.R31_ASSET_OVERLAY):'';
const bakedManifest=fs.existsSync(src+'/baked_manifest.json')?JSON.parse(fs.readFileSync(src+'/baked_manifest.json','utf8')):{};
const w=(p,x)=>{fs.mkdirSync(path.dirname(out+'/'+p),{recursive:true});fs.writeFileSync(out+'/'+p,x)};
const md=b=>crypto.createHash('sha256').update(b).digest('hex').slice(0,20);
const resolveFile=f=>{if(overlay){const p=overlay+'/'+f;if(fs.existsSync(p))return p}return src+'/'+f};
const read=f=>fs.readFileSync(resolveFile(f));
const map={},uploads={},levels=['fast','balanced','ultra'],written=new Set();
function archive(data){
 const id=md(data);
 if(map[id])return id;
 let codec='raw',stream=data;
 if(MODE!=='compat'){
  const zipped=zlib.gzipSync(data,{level:6});
  if(zipped.length<data.length){codec='gzip';stream=zipped}
 }
 const parts=[];
 const step=MODE==='bin'?CHUNK:FILE_CHUNK;
 for(let i=0;i<stream.length;i+=step){
  const piece=stream.subarray(i,i+step);
  if(MODE==='bin'){
   const h=md(piece),chunk=PREFIX+'/'+h+'.bin';
   if(!written.has(chunk)){w(chunk,piece);written.add(chunk)}
   parts.push([chunk,piece.length,h]);
  }else{
   const b64=piece.toString('base64'),idx=parts.length;
   const body='TC.receive("'+id+'",'+idx+',"'+b64+'");',bodyBytes=Buffer.from(body);
   const h=md(bodyBytes),chunk=PREFIX+'/'+h+'.js';
   if(!written.has(chunk)){w(chunk,body);written.add(chunk)}
   parts.push([chunk,bodyBytes.length,h]);
  }
 }
 map[id]={parts,codec,bytes:data.length,packed:stream.length};
 return id
}
const MIME_TYPES = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', mp3: 'audio/mpeg', wasm: 'application/wasm', js: 'text/javascript', hdr: 'application/octet-stream' };
function group(items){
 const sizes=[],body=[];let offset=0;
 for(const [fn,bytes,type] of items){sizes.push([fn,offset,bytes.length,type||MIME_TYPES[fn.split('.').pop()]]);body.push(bytes);offset+=bytes.length}
 return {id:archive(Buffer.concat(body)),items:sizes}
}
const lib='vendor/three/jsm/libs/draco/gltf/';
const common=group(['draco_decoder.wasm','draco_wasm_wrapper.js'].map(f=>[lib+f,read(lib+f)]))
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
 const audio=group(assets('audio').filter(n=>n.endsWith('.mp3')&&(/_rm_/.test(n)!==bj)&&!n.includes('compare')).map(n=>['assets/audio/'+n,read('assets/audio/'+n)]));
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
    const overlayOv=overlay&&fs.existsSync(overlay+'/'+ov)?overlay+'/'+ov:null;
    const file=overlayOv||(fs.existsSync(src+'/'+ov)?ov:key);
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
  if(bj)for(const n of assets('axis')){
   const f='assets/axis/'+n;
   if(high&&AXIS_WEBP){
    const bin=await sharp(read(f)).webp({lossless:true,effort:6,exact:true}).toBuffer();
    tex.push([f,bin,'image/webp']);
   }else{
    tex.push([f,high?read(f):await image(f,fast?384:1536,90),high?null:'image/webp']);
   }
  }
  const water='assets/textures/waternormals.jpg';tex.push([water,read(water)])
  let batch=[],total=0;
  for(const item of tex){
   batch.push(item);total+=item[1].length;
   if(total>3500000){cfg.start.push(group(batch));batch=[];total=0}
  }
  if(batch.length)cfg.start.push(group(batch));
  if((high||bakedTier)&&bj){const f='assets/textures/kloofendal_48d.hdr';cfg.sky=group([[f,read(f)]])}
  for(const kind of bj?['models_opt','fine']:['models_opt'])for(const n of assets(kind)){
   if(!n.endsWith('.glb')||(bj===n.startsWith('rm_')))continue;
   const file=kind+'/'+n,f='assets/'+file;
   // Each chapter has exactly one permanent geometry per building. R31 uses a frozen
   // override manifest so fast/baked stay byte-identical to R30.2.3 and no merged
   // low-poly model can leak into ultra / baked-hd.
   const useSource=high||!bj;
   if(fast&&n.endsWith('-close.glb')&&!n.startsWith('jialiang')&&!n.startsWith('chiwen'))continue;
   const ovr=(!useSource&&bakedManifest[tier])?bakedManifest[tier][f]:'';
   const bytes=useSource||!ovr?read(f):read(ovr);
   cfg.base[f]=archive(bytes);
  }
  const ids=new Set([...cfg.start.map(g=>g.id),...Object.values(cfg.base),...Object.values(cfg.near),cfg.sky?.id].filter(Boolean));
  console.log(city,tier,Math.round([...ids].flatMap(k=>map[k].parts).reduce((s,a)=>s+a[1],0)/1e4)/100,'MB',MODE,CHUNK);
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
let finalUploads=uploads,finalMap=map;
if(ONLY){
  if(!uploads[ONLY])throw Error('unknown R31_ONLY_EDITION '+ONLY);
  const cfg=uploads[ONLY],ids=new Set([...cfg.start.map(g=>g.id),...Object.values(cfg.base),...Object.values(cfg.near),cfg.sky?.id].filter(Boolean));
  finalUploads={[ONLY]:cfg};finalMap=Object.fromEntries([...ids].map(k=>[k,map[k]]));
}
fs.writeFileSync('files.json',JSON.stringify({map:finalMap,uploads:finalUploads}));
// R31 keeps old /packs/* URLs immutable; new binary chunks live under a versioned prefix with explicit MIME.
const headers=`/packs/*\n  Cache-Control: public, max-age=31536000, immutable\n/packs/v31/*\n  Content-Type: application/octet-stream\n  Cache-Control: public, max-age=31536000, immutable\n/atlas/view/*\n  Cache-Control: public, max-age=86400\n`;
fs.writeFileSync(out+'/_headers',headers);

