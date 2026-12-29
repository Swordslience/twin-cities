import {basin} from './basin.js';
import * as T from 'three';
import {MeshoptDecoder as D} from 'meshoptimizer/decoder';
import {unpackScene} from './codec.js';
import {normals,faces,undoXor} from './lossless.js';
import {frag} from './shaders.js';
const vertexShader=`
 varying vec3 world;
 varying vec3 unitN;
 varying vec2 st;
 void main(){
  vec4 p=instanceMatrix*vec4(position,1.);
  world=p.xyz;unitN=normalize(mat3(instanceMatrix)*normal);st=uv;
  gl_Position=projectionMatrix*viewMatrix*p;
 }
`;
// Same light, shadows, ambient occlusion, sky and tone curve as the city.
const fragmentShader=frag.slice(0,frag.indexOf('void main(){')).replace('varying float cavity;','').replace('varying vec4 tint;','').replace('varying vec4 props;','')+`
uniform sampler2D baseColorMap,roughnessMap,stoneNormal;
varying vec3 unitN;
void main(){
 vec3 dx=dFdx(world),dy=dFdy(world);
 vec3 n=normalize(unitN);
 vec2 ax=dFdx(st),ay=dFdy(st);
 vec3 pa=cross(dy,n),pb=cross(n,dx);
 vec3 tx=pa*ax.x+pb*ay.x,ty=pa*ax.y+pb*ay.y;
 float inv=inversesqrt(max(max(dot(tx,tx),dot(ty,ty)),1.e-18));
 vec3 vecN=texture2D(stoneNormal,st).xyz*2.-1.;
 n=normalize(mat3(tx*inv,ty*inv,n)*vecN);
 vec3 v=cameraPosition-world;float dist=length(v);v/=dist;
 vec3 color=texture2D(baseColorMap,st).rgb;
 vec3 mr=texture2D(roughnessMap,st).rgb;
 float rough=mr.g,metal=mr.b,cloth=0.,cavity=0.;
 vec4 tint=vec4(1.);
`+frag.slice(frag.indexOf('float morning='));
export async function makeFountain(U){
 const spec=JSON.parse(document.getElementById('fmeta').textContent);
 const a=await unpackScene(spec.parts);
 function get(key){const [k,n]=spec.segments[key];return a.subarray(k,k+n)}
 const geometry=new T.BufferGeometry();
 if(spec.q){
  const n=spec.count,a=new Uint8Array(n*16),p=new Float32Array(3*n),ind=new Uint32Array(spec.indexCount);
  D.decodeVertexBuffer(a,n,16,get('v'));D.decodeIndexBuffer(new Uint8Array(ind.buffer),ind.length,4,get('f'));
  const v=new Uint16Array(a.buffer),N=new Int16Array(n*3),tex=new Uint16Array(n*2);
  for(let i=0;i<n;i++){
   for(let k=0;k<3;k++){p[3*i+k]=spec.min[k]+v[8*i+k]/65535*(spec.max[k]-spec.min[k]);N[3*i+k]=v[8*i+3+k]}
   tex[2*i]=v[8*i+6];tex[2*i+1]=v[8*i+7];
  }
  geometry.setAttribute('position',new T.BufferAttribute(p,3));geometry.setAttribute('normal',new T.BufferAttribute(N,3,true));geometry.setAttribute('uv',new T.BufferAttribute(tex,2,true));geometry.setIndex(new T.BufferAttribute(ind,1))
 }else{
 const lut=get('lut');
 geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(undoXor(get('pos'),3).buffer),3));
 geometry.setAttribute('uv',new T.BufferAttribute(new Float32Array(undoXor(get('uv'),2).buffer),2));
 geometry.setAttribute('normal',new T.BufferAttribute(normals(get('nid'),new Uint32Array(lut.buffer,lut.byteOffset,lut.length/4)),3));
 geometry.setIndex(new T.BufferAttribute(faces(get('faces'),get('rot'),spec.indexCount,D),1));
 }
 const loader=new T.TextureLoader();
 const [baseColorMap,roughnessMap,stoneNormal]=await Promise.all([0,1,2].map(async i=>{
  const url=URL.createObjectURL(new Blob([get('map'+i)],{type:'image/webp'}));
  try{
   const t=await loader.loadAsync(url);
   t.flipY=false;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;
   if(i===0)t.colorSpace=T.SRGBColorSpace;
   return {value:t};
  }finally{URL.revokeObjectURL(url)}
 }));
 const mat=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{...U,baseColorMap,roughnessMap,stoneNormal}});
 const ob=new T.InstancedMesh(geometry,mat,1);
 const mx=new T.Matrix4().makeRotationZ(-1.95).multiply(new T.Matrix4().makeRotationX(Math.PI*.5)).scale(new T.Vector3(2.35,2.35,2.35));
 mx.setPosition(116.45,32.61,-.832);ob.setMatrixAt(0,mx);
 ob.name='RM08';ob.frustumCulled=true;ob.visible=false;
 basin(ob,mx,U);return ob;
}

