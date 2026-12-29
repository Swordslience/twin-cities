import * as T from 'three';
import {loadImage,pageIndex} from './stone.js';
// Original UVs, no text or relief generated. The two detail levels use 4 texels of gutter.
const declarations=`
uniform sampler2D marble,bands;uniform float carving;
uniform sampler2D cellMap, photoFine,photoMid,shapeFine,shapeMid;
`;
const sample=`
 if(objectP.z>1.05 && objectP.y> -1.53 && dist<32.){
  vec2 stDown=vec2(st.x,1.-st.y);
  vec2 block=stDown*128.;
  vec4 record=floor(texelFetch(cellMap,clamp(ivec2(block),ivec2(0),ivec2(127)),0)*255.+.5);
  if(record.b>.5){
   bool first=record.b<1.5;
   float size=first?64.:32.;
   vec2 delta=fract(block);
   vec2 tc=(record.rg*(size+8.)+4.+delta*size)/2048.;
   tc.y=1.-tc.y;
   vec2 sx=ax*(size*.0625),sy=ay*(size*.0625);
   float footprint=max(length(sx),length(sy))*2048.;
   vec4 gates=mod(floor(record.aaaa/vec4(1.,2.,4.,8.)),2.);
   vec4 margins=vec4(delta.x,1.-delta.x,delta.y,1.-delta.y);
   float edgeFade=1.-dot(gates,1.-smoothstep(vec4(0.),vec4(.070),margins));
   float closeup=(1.-smoothstep(17.,31.,dist))*(1.-smoothstep(2.15,5.6,footprint));
   float applyMask=clamp(edgeFade,0.,1.)*closeup*panels*smoothstep(1.05,1.33,objectP.z)*smoothstep(-1.53,-1.05,objectP.y);
   vec3 cA,vecDetail;
   if(first){
    cA=textureGrad(photoFine,tc,sx,sy).rgb;
    vecDetail=textureGrad(shapeFine,tc,sx,sy).rgb*2.-1.;
   }else{
    cA=textureGrad(photoMid,tc,sx,sy).rgb;
    vecDetail=textureGrad(shapeMid,tc,sx,sy).rgb*2.-1.;
   }
   vec3 mapped=normalize(mat3(tx*inv,ty*inv,normalize(unitN))*normalize(vec3(vecDetail.xy*.84,vecDetail.z)));
   n=normalize(mix(n,mapped,applyMask*.87));
   color=mix(color,cA,applyMask*(first?.97:1.-.76*layer));
  }
 }

 // Physical projection in the two facade frames. Slabs remain on the real surface.
 float sideF=sign(objectP.z);
 vec2 p2=vec2(sideF*objectP.x,objectP.y);
 vec2 dx2=dFdx(p2),dy2=dFdy(p2);
 if(carving>.5&&dist<53.&&panels>.5&&abs(objectP.z)>1.1){
  vec4 field=vec4(0.),windowPx=vec4(0.);
  bool photo=false;
  float adjusted=abs(objectP.z)-.02*p2.x-(sideF<0.?.783:0.);
  float clipDepth=0.;
  if(p2.y>3.8){
   clipDepth=1.-smoothstep(1.54,1.64,adjusted);
   if(sideF>0.){if(all(greaterThan(p2,vec2(-5.99000,3.89100)))&&all(lessThan(p2,vec2(-4.62000,5.74000)))){
   field=vec4(-5.99000,3.89100,1.37000,1.84900);windowPx=vec4(8.00000,8.00000,496.00000,720.00000);photo=true;
 }else if(all(greaterThan(p2,vec2(-4.50400,3.90000)))&&all(lessThan(p2,vec2(-3.30400,5.74400)))){
   field=vec4(-4.50400,3.90000,1.20000,1.84400);windowPx=vec4(520.00000,8.00000,496.00000,720.00000);photo=true;
 }else if(all(greaterThan(p2,vec2(3.20400,3.87200)))&&all(lessThan(p2,vec2(4.45500,5.71200)))){
   field=vec4(3.20400,3.87200,1.25100,1.84000);windowPx=vec4(1032.00000,8.00000,496.00000,720.00000);photo=true;
 }else if(all(greaterThan(p2,vec2(4.55700,3.88700)))&&all(lessThan(p2,vec2(5.83000,5.74900)))){
   field=vec4(4.55700,3.88700,1.27300,1.86200);windowPx=vec4(1544.00000,8.00000,496.00000,720.00000);photo=true;
 }}else{if(all(greaterThan(p2,vec2(-6.00200,3.86800)))&&all(lessThan(p2,vec2(-4.72200,5.74600)))){
   field=vec4(-6.00200,3.86800,1.28000,1.87800);windowPx=vec4(8.00000,744.00000,496.00000,720.00000);photo=true;
 }else if(all(greaterThan(p2,vec2(-4.60500,3.87900)))&&all(lessThan(p2,vec2(-3.33300,5.74600)))){
   field=vec4(-4.60500,3.87900,1.27200,1.86700);windowPx=vec4(520.00000,744.00000,496.00000,720.00000);photo=true;
 }else if(all(greaterThan(p2,vec2(3.24800,3.92600)))&&all(lessThan(p2,vec2(4.51000,5.78100)))){
   field=vec4(3.24800,3.92600,1.26200,1.85500);windowPx=vec4(1032.00000,744.00000,496.00000,720.00000);photo=true;
 }else if(all(greaterThan(p2,vec2(4.63100,3.91200)))&&all(lessThan(p2,vec2(5.90900,5.77900)))){
   field=vec4(4.63100,3.91200,1.27800,1.86700);windowPx=vec4(1544.00000,744.00000,496.00000,720.00000);photo=true;
 }}
  }else if(p2.y< -3.8){
   clipDepth=smoothstep(2.28,2.385,adjusted);
   if(sideF>0.){if(all(greaterThan(p2,vec2(-6.76600,-5.04000)))&&all(lessThan(p2,vec2(-6.22200,-3.96600)))){
   field=vec4(-6.76600,-5.04000,0.54400,1.07400);windowPx=vec4(8.00000,1480.00000,292.00000,560.00000);photo=true;
 }else if(all(greaterThan(p2,vec2(-3.19000,-5.06000)))&&all(lessThan(p2,vec2(-2.51000,-3.91700)))){
   field=vec4(-3.19000,-5.06000,0.68000,1.14300);windowPx=vec4(8.00000,1480.00000,334.00000,560.00000);photo=false;
 }else if(all(greaterThan(p2,vec2(2.29000,-5.03500)))&&all(lessThan(p2,vec2(2.99500,-3.95400)))){
   field=vec4(2.29000,-5.03500,0.70500,1.08100);windowPx=vec4(316.00000,1480.00000,304.00000,560.00000);photo=true;
 }else if(all(greaterThan(p2,vec2(6.08200,-5.03000)))&&all(lessThan(p2,vec2(6.72700,-3.94000)))){
   field=vec4(6.08200,-5.03000,0.64500,1.09000);windowPx=vec4(636.00000,1480.00000,310.00000,560.00000);photo=true;
 }}else{if(all(greaterThan(p2,vec2(-6.77900,-5.09000)))&&all(lessThan(p2,vec2(-6.10100,-3.90000)))){
   field=vec4(-6.77900,-5.09000,0.67800,1.19000);windowPx=vec4(358.00000,1480.00000,324.00000,560.00000);photo=false;
 }else if(all(greaterThan(p2,vec2(-3.17800,-5.09000)))&&all(lessThan(p2,vec2(-2.50000,-3.90000)))){
   field=vec4(-3.17800,-5.09000,0.67800,1.19000);windowPx=vec4(698.00000,1480.00000,324.00000,560.00000);photo=false;
 }else if(all(greaterThan(p2,vec2(2.46100,-5.09000)))&&all(lessThan(p2,vec2(3.13900,-3.90000)))){
   field=vec4(2.46100,-5.09000,0.67800,1.19000);windowPx=vec4(1038.00000,1480.00000,324.00000,560.00000);photo=false;
 }else if(all(greaterThan(p2,vec2(6.14900,-5.09000)))&&all(lessThan(p2,vec2(6.82700,-3.90000)))){
   field=vec4(6.14900,-5.09000,0.67800,1.19000);windowPx=vec4(1378.00000,1480.00000,324.00000,560.00000);photo=false;
 }}
  }else if(p2.y<0.){
   clipDepth=smoothstep(1.23,1.4,adjusted)*(1.-smoothstep(1.67,1.78,adjusted));
   if(sideF>0.){if(all(greaterThan(p2,vec2(-6.14600,-2.41300)))&&all(lessThan(p2,vec2(-3.10600,-0.34000)))){
   field=vec4(-6.14600,-2.41300,3.04000,2.07300);windowPx=vec4(8.00000,8.00000,1008.00000,720.00000);photo=false;
 }else if(all(greaterThan(p2,vec2(3.02500,-2.41300)))&&all(lessThan(p2,vec2(6.06500,-0.34000)))){
   field=vec4(3.02500,-2.41300,3.04000,2.07300);windowPx=vec4(1032.00000,8.00000,1008.00000,720.00000);photo=false;
 } if(length(p2-vec2(4.54,-2.35))>1.182){if(all(greaterThan(p2,vec2(3.02100,-2.28500)))&&all(lessThan(p2,vec2(4.24300,-1.07900)))){
   field=vec4(3.02100,-2.28500,1.22200,1.20600);windowPx=vec4(962.00000,1480.00000,558.00000,560.00000);photo=true;
 } if(photo)clipDepth*=smoothstep(1.182,1.275,length(p2-vec2(4.54,-2.35)));}}else{if(all(greaterThan(p2,vec2(-6.18600,-2.41300)))&&all(lessThan(p2,vec2(-3.14600,-0.34000)))){
   field=vec4(-6.18600,-2.41300,3.04000,2.07300);windowPx=vec4(8.00000,744.00000,1008.00000,720.00000);photo=false;
 }else if(all(greaterThan(p2,vec2(3.18000,-2.41300)))&&all(lessThan(p2,vec2(6.22000,-0.34000)))){
   field=vec4(3.18000,-2.41300,3.04000,2.07300);windowPx=vec4(1032.00000,744.00000,1008.00000,720.00000);photo=false;
 }}
  }
  if(windowPx.z>0.&&clipDepth>0.){
   vec2 rel=(p2-field.xy)/field.zw;
   vec2 lip=min(rel,1.-rel)*field.zw;
   float weight=smoothstep(.0,photo?.066:.08,min(lip.x,lip.y))*clipDepth*(1.-smoothstep(25.,53.,dist));
   weight*=smoothstep(-.13,.34,dot(normalize(unitN),sideF*vec3(.5311862,-.8472551,0.)));
   vec2 coord=(windowPx.xy+windowPx.zw*vec2(rel.x,1.-rel.y))/2048.;
   coord.y=1.-coord.y;
   vec2 sc=windowPx.zw/(field.zw*2048.);
   vec3 det=photo?textureGrad(marble,coord,dx2*sc,dy2*sc).rgb:textureGrad(bands,coord,dx2*sc,dy2*sc).rgb;
   vec3 f=(det-.502)*2.;
   float d=clamp(f.r*(photo?1.24:1.38),-.84,1.11);
   vec3 base=photo?mix(color,vec3(.307,.253,.212),.66):mix(color,vec3(.287,.231,.192),.22);
   color=mix(color,base*(1.+d+.16*d*d),weight*(photo?.94:.8));
   vec3 slope=vec3(.8472551,.5311862,0.)*sideF*f.g+vec3(0.,0.,f.b);
   n=normalize(n+slope*weight*(photo?.79:.71));
  }
 }
`;
// Start decoding only when the entry point already places the camera at the gate.
export function primeArch(R){
 const photos=Promise.all(['photo0','photo1','form0','form1'].map(k=>loadImage(k,R)).concat(pageIndex(R)));
 const detail=Promise.all([loadImage('marble',R),loadImage('bands',R)]).catch(e=>{console.warn('雕刻分包未就绪',e.message);return null});
 return Promise.all([photos,detail])
}
export function reliefKit(R,arch,primed){
 const old=arch.material;
 let precise,task;
 async function prepare(){
  if(task)return task;
  task=(async()=>{
   const batch=primed;primed=null;
   const [[photoFine,photoMid,shapeFine,shapeMid,cellMap],plates]=(await batch)||await primeArch(R);
   document.body.dataset.plates=plates?'ready':'fallback';
   const uniforms={...old.uniforms,carving:{value:1,available:!!plates},marble:{value:plates?.[0]||photoFine},bands:{value:plates?.[1]||photoMid}};
   for(const [k,value] of Object.entries({photoFine,photoMid,shapeFine,shapeMid,cellMap}))uniforms[k]={value};
   const fragmentShader=declarations+old.fragmentShader.replace('p+n*.008','p+n*.012').replace('.000003+.000010*(1.-cosine)', '.000006+.000017*(1.-cosine)').replace('float lum=',sample+'\n float lum=');
   precise=new T.ShaderMaterial({uniforms,vertexShader:old.vertexShader,fragmentShader});
  })().catch(e=>{task=null;throw e});return task;
 }
 return {prepare,set(on,enhanced=true){if(precise)precise.uniforms.carving.value=Number(enhanced&&precise.uniforms.carving.available);arch.renderOrder=on&&precise?-1:0;arch.material=on&&precise?precise:old}}
}

