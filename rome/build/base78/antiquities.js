import * as T from 'three';
import {MeshoptDecoder as decoder} from 'meshoptimizer/decoder';
import {bytes,profiles,loadImage} from './stone.js';
import {frag} from './shaders.js';
const vert=`attribute vec3 lightness;
varying vec3 world,normalW,scalar;
varying vec2 st;
void main(){
 world=(instanceMatrix*vec4(position,1.)).xyz;
 normalW=mat3(instanceMatrix)*normal;
 scalar=lightness;st=uv;
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`;
const fs=frag.slice(0,frag.indexOf('void main()'))+`
varying vec3 normalW,scalar;
uniform sampler2D original;
uniform float temple;
void main(){
 vec3 v=normalize(cameraPosition-world),n=normalize(normalW+vec3(.00001));
 if(dot(n,v)<0.)n=-n;
 float l=max(.0,dot(n,sunDir)),q=0.;
 float a=nearVisibility(world,n,l,q);
 float vis=mix(visibility(world,n,l),a,q);
 vec3 c=texture2D(original,vec2(st.x,1.-st.y)).rgb;
 float luminance=dot(c,vec3(.27,.55,.18));
 float value=mix(scalar.x,luminance,smoothstep(.025,.77,scalar.y));
 float grain=texture2D(t9,world.xz*1.85+world.y*.74).r-.5;
 float dim=mix(1.,1.27,temple);
 float vein=texture2D(t7,world.xz*.61+world.y*.257).g-.56;
 float worn=texture2D(t1,world.yz*.79+world.x*.43).r-.52;
 float warm=clamp(luminance,.02,.89);
 vec3 tone=mix(vec3(.606,.518,.46),vec3(.693,.601,.487),temple);
 float level=.955+dim*(value-.52)+grain*.284+vein*.146+worn*.139;
 vec3 stone=tone*clamp(level,.315,1.42);
 stone*=mix(vec3(1.),vec3(.887,.896,.942),smoothstep(.44,.56,scalar.x)*(1.-smoothstep(.52,.58,scalar.x))*.25);
 if(temple<.5){
   float deposit=texture2D(t9,world.xz*vec2(.74,.29)+world.y*.18).g;
   float foot=1.-smoothstep(14.91,15.39,world.z);
   float joints=1.-smoothstep(14.82,15.02,world.z);
   stone*=1.-.102*joints-.044*foot*(1.-max(0.,n.z));
   float weather=clamp(.36+deposit*.59-grain*.81+foot*.26,.0,1.);
   stone*=1.+(.37*grain+.115*vein+.169*worn-.05)*weather;
   stone=mix(stone,vec3(.331,.265,.203),.158*foot*weather);
 }
 stone+=.13*(c-luminance)*scalar.y;
 vec3 light=mix(vec3(.226,.182,.16),vec3(.394,.438,.495),n.z*.5+.5);
 vec3 sun=mix(vec3(1.04,.95,.82),vec3(1.3,.79,.45),smoothstep(2.5,3.,sunMode));
 vec3 col=pow(max(stone,vec3(.02)),vec3(2.14))*(light+sun*l*vis)*scalar.z;
 col+=mix(.014,.024,temple)*sun*pow(max(0.,dot(n,normalize(v+sunDir))),23.)*vis;
 vec3 rgb=grade(col*exposure);
 float dist=distance(cameraPosition,world);
 float haze=1.-exp(-pow(max(0.,dist-34.)*.00289,1.65));
 gl_FragColor=vec4(mix(rgb,vec3(.496,.553,.638),clamp(haze*hazePower,0.,.98)),1.);
}`;
export function antiquities(R,U,id,scene,root){
 let ready=null,ob=null,old,cut,active=false;
 const temple=id==='votive';
 async function load(){
  const [buf,atlas]=await Promise.all([bytes(profiles[id]),loadImage(id+'Map',R)]);
  let t=4;const take=n=>{let x=buf.subarray(t,t+n);if(x.length!==n)throw Error('incomplete sculpture');t+=n;return x};
  const {n,ni,min,max,v,f,cut:len}=JSON.parse(new TextDecoder().decode(take(new DataView(buf.buffer,buf.byteOffset,4).getUint32(0,true))));
  let a=new Uint8Array(n*16),b=n<65536?new Uint16Array(ni):new Uint32Array(ni);
  decoder.decodeVertexBuffer(a,n,16,take(v));decoder.decodeIndexBuffer(new Uint8Array(b.buffer),ni,b.BYTES_PER_ELEMENT,take(f));
  const geom=new T.BufferGeometry(),P=new Float32Array(n*3),Q=new Uint16Array(a.buffer),S=new Int8Array(a.buffer),N=new Int8Array(n*3),UV=new Float32Array(n*2),C=new Uint8Array(n*3);
  for(let i=0;i<n;i++){
   for(let d=0;d<3;d++){P[i*3+d]=min[d]+Q[i*8+d]*(max[d]-min[d])/65535;N[i*3+d]=S[16*i+8+d]}
   UV[2*i]=Q[8*i+6]/16383;UV[2*i+1]=Q[8*i+7]/16383;
   C[i*3]=Math.round(a[16*i+6]*255/63);C[i*3+1]=a[16*i+7]*17;C[i*3+2]=Math.round(a[16*i+11]*255/31)
  }
  for(let [k,arr,size] of [['position',P,3],['normal',N,3],['uv',UV,2],['lightness',C,3]])geom.setAttribute(k,new T.BufferAttribute(arr,size,arr===N||arr===C));
  geom.setIndex(new T.BufferAttribute(b,1));geom.computeBoundingSphere();
  if(!temple){
    const A=root.geometry.index.array,mask=take(len);
    if(len!==Math.ceil(A.length/24))throw Error('arch revision mismatch');
    const C=new A.constructor(A.length);let j=0;
    for(let i=0;i<A.length/3;i++)if(!(mask[i>>3]&(1<<(i&7)))){C[j++]=A[3*i];C[j++]=A[3*i+1];C[j++]=A[3*i+2]}
    old=root.geometry.index;cut=new T.BufferAttribute(C.slice(0,j),1)
  }
  if(t!==buf.length)throw Error('unexpected sculpture length');
  const mat=new T.ShaderMaterial({uniforms:{...U,original:{value:atlas},temple:{value:Number(temple)}},side:T.DoubleSide,vertexShader:vert,fragmentShader:fs});
  const mx=new T.Matrix4();
  if(temple)mx.set(.7731521726,-.6342204809,0,-667,.6342204809,.7731521726,0,371,0,0,1,59.4,0,0,0,1);
  else root.getMatrixAt(0,mx);
  ob=new T.InstancedMesh(geom,mat,temple?2:1);ob.setMatrixAt(0,mx);
  if(temple)ob.setMatrixAt(1,mx.clone().multiply(new T.Matrix4().makeRotationZ(Math.PI)));
  ob.matrixAutoUpdate=false;ob.visible=false;ob.computeBoundingSphere();ob.name=id;scene.add(ob);document.body.dataset[id]='ready';
 }
 return {prepare(){return ready??=load().catch(e=>{ready=null;document.body.dataset[id]='original';console.warn(e.message)})},
  get visible(){return active},
  update(enabled,cam,height){
   if(!ob)return false;
   if(!temple){
    const pixels=height*3./(Math.tan(cam.fov*Math.PI/360)*2.*Math.max(1.,cam.position.distanceTo(ob.boundingSphere.center)));
    enabled=enabled&&pixels>(active?28:39)
   }
   enabled=!!enabled;if(active===enabled)return false;
   active=enabled;ob.visible=active;
   if(!temple)root.geometry.setIndex(active?cut:old);
   return true
  },
  count(stats,fr){if(active&&fr.intersectsObject(ob)){stats.tri+=ob.count*ob.geometry.index.count/3;stats.draws++}}
 }
}

