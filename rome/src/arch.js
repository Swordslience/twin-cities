import * as T from 'three';
import {MeshoptDecoder as D} from 'meshoptimizer/decoder';
import {unpackScene} from './codec.js';
import {faces,undoXor} from './lossless.js';
import {frag} from './shaders.js';
const vertexShader=`
 varying vec3 world; varying vec3 objectP;
 varying vec3 unitN;
 varying vec2 st;
 void main(){
  vec4 p=instanceMatrix*vec4(position,1.);
  objectP=position;world=p.xyz;unitN=normalize(mat3(instanceMatrix)*normal);st=uv;
  gl_Position=projectionMatrix*viewMatrix*p;
 }
`;
// Same light, shadows, ambient occlusion, sky and tone curve as the city.
const fragmentShader=frag.slice(0,frag.indexOf('void main(){')).replace('varying float cavity;','').replace('varying vec4 tint;','').replace('varying vec4 props;','')+`
uniform sampler2D baseColorMap,stoneNormal,reliefMap;
uniform float panels;
varying vec3 objectP;
varying vec3 unitN;
void main(){
 vec3 dx=dFdx(world),dy=dFdy(world);
 vec3 n=normalize(unitN);
 vec2 ax=dFdx(st),ay=dFdy(st);
 vec3 pa=cross(dy,n),pb=cross(n,dx);
 vec3 tx=pa*ax.x+pb*ay.x,ty=pa*ax.y+pb*ay.y;
 float inv=inversesqrt(max(max(dot(tx,tx),dot(ty,ty)),1.e-18));
 vec3 vecN=texture2D(stoneNormal,st).xyz*2.-1.;
 n=normalize(mat3(tx*inv,ty*inv,n)*normalize(vec3(vecN.xy*.67,vecN.z)));
 vec3 v=cameraPosition-world;float dist=length(v);v/=dist;
 vec3 color=texture2D(baseColorMap,st).rgb;
 // Project actual scan texels onto the inscription and the two pairs of medallions.
 bool inscription=objectP.y>2.65;
 vec2 tile=inscription?(objectP.xy-vec2(-2.55,3.56))/vec2(5.1,2.43)
                :(objectP.xy-vec2(objectP.x<0.?-6.06:3.21,-.77))/vec2(2.85,2.06);
 vec2 edge=min(tile,1.-tile);
 float layer=smoothstep(.005,.072,min(edge.x,edge.y))*smoothstep(1.15,1.37,objectP.z)
   *(1.-smoothstep(1.72,1.82,objectP.z))*(1.-smoothstep(22.,54.,dist))*panels;
 if(layer>.0){
  vec2 uvDetail=inscription?vec2(tile.x,(576.+720.*tile.y)/1296.)
                 :vec2(.5*tile.x+(objectP.x<0.?0.:.5),576.*tile.y/1296.);
  vec4 relief=texture2D(reliefMap,uvDetail);
  color=mix(color,relief.rgb,layer*smoothstep(.89,.996,relief.a));
 }
 // The capture contains baked shading. Preserve relief while compressing the darkest crevices.
 float lum=dot(color,vec3(.25,.65,.10));
 color*=vec3(1.03,1.,.95)*mix(1.36,.95,smoothstep(.0,.54,lum));
 vec3 mr=vec3(0.,.79,.01);
 float rough=mr.g,metal=mr.b,cloth=0.,cavity=0.;
 vec4 tint=vec4(1.);
`+frag.slice(frag.indexOf('float morning='));
export const archPose={x:-93,y:-67.3,angle:.56,k:1.71};
const {x,y,angle,k}=archPose,cs=Math.cos(angle),sn=Math.sin(angle);
export function occupied(g,X,Y,Z){
 if(Z>4||(g!==11&&g!==19&&g!==23))return false;
 const side=Math.abs((X-x)*cs+(Y-y)*sn),along=Math.abs(-(X-x)*sn+(Y-y)*cs);
 if(g===19)return side<15&&along<7.5;
 if(g===23)return side<14&&along<5.7;
 return along<5.85&&((side>2.45&&side<6.97)||(side>8.7&&side<13.6));
}
export async function readArch(){
 const spec=JSON.parse(document.getElementById('archmeta').textContent);
 const a=await unpackScene(spec.parts);
 const get=key=>{let [o,n]=spec.segments[key];return a.subarray(o,o+n)};
 const geo=new T.BufferGeometry();
 for(const [key,field,size] of [['pos','position',3],['normal','normal',3],['uv','uv',2]]){
  geo.setAttribute(field,new T.BufferAttribute(new Float32Array(undoXor(get(key),size).buffer),size));
 }
 geo.setIndex(new T.BufferAttribute(faces(get('faces'),get('rot'),spec.count,D),1));
 const loader=new T.TextureLoader();
 const [baseColorMap,stoneNormal,reliefMap]=await Promise.all(['albedo','bump','relief'].map(async key=>{
  const url=URL.createObjectURL(new Blob([get(key)],{type:'image/'+spec.images[key].format}));
  try{
   const t=await loader.loadAsync(url);
   t.flipY=true;t.anisotropy=8;
   if(key!=='bump')t.colorSpace=T.SRGBColorSpace;
   return {value:t};
  }finally{URL.revokeObjectURL(url)}
 }));
 return U=>{
  const mat=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{...U,baseColorMap,stoneNormal,reliefMap,panels:{value:1}}});
  const ob=new T.InstancedMesh(geo,mat,1);
  const matrix=new T.Matrix4().makeTranslation(x,y,-.825)
   .multiply(new T.Matrix4().makeRotationZ(angle))
   .multiply(new T.Matrix4().makeRotationX(Math.PI*.5))
   .multiply(new T.Matrix4().makeScale(k,k,k))
   .multiply(new T.Matrix4().makeTranslation(.036,5.565,.34));
  ob.setMatrixAt(0,matrix);ob.name='FUNES • Arch of Constantine';
  return ob;
 };
}



// An independent recessed insert covers the unrecorded interior at roof level.
export function addLiner(ob,material){
 const root=new T.Matrix4();ob.getMatrixAt(0,root);
 const shape=new T.BoxGeometry(1,1,1);
 shape.setAttribute('mid',new T.BufferAttribute(new Float32Array(shape.attributes.position.count).fill(28),1));
 const inset=new T.InstancedMesh(shape,material,39);
 const slab=(i,p,h,q,w,d,b)=>inset.setMatrixAt(i,root.clone().multiply(new T.Matrix4().makeTranslation(p,h,q)).multiply(new T.Matrix4().makeScale(w,d,b)));
 slab(0,-.04,6.079,-.374,15.14,.19,4.24);
 for(let i=0;i<12;i++)for(let j=0;j<3;j++)slab(1+i*3+j,-.04+(i-5.5)*1.26,6.191,-.374+(j-1)*1.405,1.248,.062,1.396);
 // Recessed backing behind the scanned cornice. No change to its surface or inscription.
 slab(37,-.04,3.064,-.374,14.35,1.565,3.33);
 slab(38,.94,2.654,1.507,.58,.16,.18);
 inset.name='Surface infill • illustrative';ob.add(inset);
}
// Preserve the original index buffer and swap only the intersecting section when the arch is shown.
export function clearCippi(geo,matrices){
 const mx=new T.Matrix4().fromArray(matrices),v=new T.Vector3();
 const orig=geo.index,inside=new Uint8Array(geo.attributes.position.count);
 for(let i=0;i<inside.length;i++){
  v.fromBufferAttribute(geo.attributes.position,i).applyMatrix4(mx);
  const along=-(v.x-x)*sn+(v.y-y)*cs,side=(v.x-x)*cs+(v.y-y)*sn;
  inside[i]=Number(Math.abs(along)<7.4&&Math.abs(side)<14.5);
 }
 const keep=[],a=orig.array;
 for(let i=0;i<a.length;i+=3)if(!(inside[a[i]]||inside[a[i+1]]||inside[a[i+2]]))keep.push(a[i],a[i+1],a[i+2]);
 const part=new T.BufferAttribute(new a.constructor(keep),1);
 return show=>geo.setIndex(show?part:orig);
}


