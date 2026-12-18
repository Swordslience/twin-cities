// Offline authoring only. Run with Node 24 + sharp from the project root.
// The input folder can be empty. Only CC0 material maps are fetched.
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const root=fileURLToPath(new URL('..',import.meta.url));
const cache=process.argv[2]||'surface-cache';
fs.mkdirSync(cache,{recursive:true});
sharp.concurrency(4);
async function source(id,map='diff',n=2) {
  const file=id+'_'+map+'_'+n+'k.jpg';
  const dst=path.join(cache,file);
  if(!fs.existsSync(dst))execFileSync('curl',['-fLsS','--retry','3','-o',dst,'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/'+n+'k/'+id+'/'+file]);
  return sharp(dst);
}
async function store(img,label,n,q=87){
  const name=label+'.webp';
  for(const dir of ['pbr','pbr_fast']){
    const size=dir==='pbr'?n:Math.min(768,n);
    await img.clone().resize(size,size).webp({quality:dir==='pbr'?q:80,effort:4}).toFile(path.join(root,'assets/textures',dir,name));
  }
}
async function surface(id,out){
  for(const [file,slot] of [['diff','diff'],['nor_gl','norm'],['rough','rough']]){
    const n=file==='rough'?1:2;
    const image=await source(id,file,n);
    await store(image,'fc_'+out+'_'+slot,1024*n,file==='nor_gl'?90:86);
  }
}
const clamp=x=>Math.max(0,Math.min(255,x));
function hash(a,b){
  let i=Math.imul(a+21,1537187)^Math.imul(b+55,73291117);
  i=Math.imul(i^(i>>>15),0x85ebca6b);
  return ((i^(i>>>16))>>>0)/4294967296;
}
function noise(x,y,size) {
  let i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
  i&=size-1;j&=size-1;
  u=u*u*(3-2*u); v=v*v*(3-2*v);
  const a=(i+1)&(size-1),b=(j+1)&(size-1);
  return (hash(i,j)*(1-u)+hash(a,j)*u)*(1-v)+(hash(i,b)*(1-u)+hash(a,b)*u)*v;
}
// Two independent runs of stonework. Interlock the joints, vary mineral
// inclusions per slab and compute normals from the same chipped edge profile.
async function pave(pale){
  const size=4096, mask=size-1, len=size*size;
  const sample=async(id,n)=> (await source(id,'diff',n)).resize(size,size).greyscale().raw().toBuffer();
  const base=await sample('rock_surface',2), wear=await sample('stone_pavers',4);
  const skin=await sample('plaster_grey_04',2);
  const avg=a=>a.reduce((x,y)=>x+y,0)/len;
  const a0=avg(base), b0=avg(wear), c0=avg(skin);
  const rows=pale?10:20,cols=pale?6:10;
  const h=new Float32Array(len),diff=Buffer.alloc(len*3),rough=Buffer.alloc(len);
  for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++,i++){
    const chips=(wear[i]-b0)*.036+(base[i]-a0)*.095;
    const crack=noise(x/32,y/32,128)-.5;
    const fy=(y+chips+crack*2.8)*rows/size;
    const j=Math.floor(fy),row=(j+rows)%rows;
    const fx=(x+chips*1.3+(noise(x/64,y/64,64)-.5)*3.7)*cols/size+(j&1)*.5;
    const ix=Math.floor(fx),col=(ix+cols)%cols;
    const u=fx-ix,v=fy-j;
    const off=hash(col+9,row),tone=hash(row+1,col);
    const k=(((y+Math.floor(off*size))&mask)*size+((x+Math.floor(tone*size))&mask));
    const b=(base[k]-a0),s=(skin[k]-c0),w=(wear[k]-b0);
    const patch=noise(x/256,y/256,16)-.5;
    const d0=Math.min(Math.min(u,1-u)*size/cols,Math.min(v,1-v)*size/rows);
    const d=Math.max(0,d0-Math.max(0,-w-11)*.125-1.1*crack);
    const joint=Math.max(0,1-d/(pale?4.7:3.95)),edge=Math.max(0,1-d/(pale?14:10));
    const stain=(noise(x/128,y/128,32)-.5)*12 + patch*17;
    const pit=Math.min(0,b+8);
    const delta=(off-.5)*18+(tone-.5)*12+stain+s*.60+w*.36+b*.68+pit*.94;
    const l=(pale?181:124)+delta*(pale?.81:1)-joint*(pale?71:51)-edge*14;
    diff[i*3]=clamp(l+(pale?7:3)+patch*8+tone*3);
    diff[i*3+1]=clamp(l+1);
    diff[i*3+2]=clamp(l-(pale?8:2)-patch*6-off*4);
    h[i]=-.97*edge-joint*1.45+off*.31+s*.006+b*.021+pit*.035+w*.008;
    rough[i]=clamp(180+edge*46-off*18+patch*49-b*.85+stain);
  }
  const norm=Buffer.alloc(len*3);
  for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++,i++){
    const a=(h[y*size+((x-1)&mask)]-h[y*size+((x+1)&mask)])*.63;
    const b=(h[((y+1)&mask)*size+x]-h[((y-1)&mask)*size+x])*.63;
    const z=127/Math.sqrt(1+a*a+b*b);
    norm[3*i]=128+a*z;norm[3*i+1]=128+b*z;norm[3*i+2]=128+z;
  }
  for (const [buf,suf,channels] of [[diff,'diff',3],[norm,'norm',3],[rough,'rough',1]]){
    await store(sharp(buf,{raw:{width:size,height:size,channels}}),'fc_'+(pale?'causeway':'court')+'_'+suf,channels===1?2048:size,90);
  }
}
for (const [id,name] of [['rock_face_04','rock'],['rock_surface','ashlar'],['red_plaster_weathered','wall'],['chinese_cedar_bark','bark'],['grass_path_2','grass'],['forest_floor','humus']]) await surface(id,name);
for(const pale of [false,true]){await pave(pale);console.log('Paving ready',pale);}
