// Blender export in metres, Z up. Welded sculpt, separate level pier and plinth.
import * as T from 'three';
import {MeshoptDecoder as D} from 'meshoptimizer/decoder';
import {unpackScene} from './codec.js';
import {frag} from './shaders.js';
const vs=`
varying vec3 W,N,Q;attribute float relief;varying float cavity;
void main(){
 vec4 p=instanceMatrix*vec4(position,1.);
 cavity=relief;W=p.xyz;N=mat3(instanceMatrix)*normal;Q=position;
 gl_Position=projectionMatrix*viewMatrix*p;
}
`;
const shared=`
varying vec3 W,N,Q;
varying float cavity;
uniform highp sampler2D smA,smB,smC;
uniform mat4 sunMatrix,sun2,localMatrix;
uniform float exposure,localOn,sunMode,hazePower,coarse;
uniform vec3 sunDir;
uniform sampler2D t1,t2,t9,t11;
`+frag.slice(frag.indexOf('float compareZ('),frag.indexOf('void main(){'))+`
float shadowed(vec3 n){
 float l=max(.0,dot(n,sunDir)),s=visibility(W,n,l);
 if(localOn>.5){float q;float v=nearVisibility(W,n,l,q);s=mix(s,v,q);}
 return s;
}
vec3 sunTint(){return mix(sunMode==2.?vec3(1.06,1.04,1.):vec3(1.12,.969,.83),vec3(1.39,.76,.395),step(2.5,sunMode));}
vec4 finish(vec3 light){
 float d=distance(cameraPosition,W);
 float f=1.-exp(-pow(max(0.,d-34.)*.00249,1.62));
 vec3 haze=mix(vec3(.496,.553,.638),vec3(.635,.665,.687),smoothstep(340.,1340.,d));
 haze=mix(haze,vec3(.89,.695,.55),step(2.5,sunMode));
 return vec4(mix(grade(light*exposure),haze,clamp(f*hazePower,0.,.975)),1.);
}
`;
const bronze=shared+`

void main(){
 vec3 n0=normalize(N),v=normalize(cameraPosition-W);
 vec3 n=gl_FrontFacing?n0:-n0;
 float patina=smoothstep(.44,.96,cavity);
 vec3 base=mix(vec3(.301,.207,.142),vec3(.606,.425,.265),patina);
 float occlusion=cavity*mix(.72,1.,patina);
 float polish=mix(.42,.92,patina);
 float rough=.47-.15*patina;
 float vis=shadowed(n0);
 float cosine=max(dot(n,sunDir),0.);
 vec3 r=reflect(-v,n);

 vec3 dome=mix(vec3(.858,.867,.88),vec3(.445,.646,.886),smoothstep(.06,.91,r.z));
 float sky=smoothstep(.013,.25,r.z);
 float horizon=exp(-abs(r.z-.10)*7.);
 float fres=pow(1.-clamp(dot(v,n),0.,1.),4.);
 vec3 env=mix(vec3(.127,.104,.091),.74*dome*dome+vec3(.089,.111,.173),sky);
 float phi=atan(r.x,r.y);
 float rim=.13*cos(5.*phi+.12)+.06*cos(11.*phi);
 float horizonOcclusion=.85*smoothstep(.0,.12,r.z+.12)*(1.-smoothstep(.08+rim,.23+rim,r.z));
 env*=1.-.72*horizonOcclusion;
 env+=vec3(.10,.085,.061)*(1.-smoothstep(.08,.46,abs(r.z+.23)))*(.68+.32*cos(4.*phi));
 env*=mix(vec3(1.),vec3(1.06,.74,.51),step(2.5,sunMode));
 vec3 light=sunTint();
 vec3 metal=pow(max(base,.008),vec3(2.05));
 vec3 lit=metal*(vec3(.078,.092,.12)*(.79+.32*n.z)+light*cosine*vis*.372);
 float h=max(0.,dot(n,normalize(v+sunDir)));
 float spec=pow(h,mix(218.,38.,rough))*1.7+.33*pow(h,16.);
 lit+=mix(metal,vec3(.61,.65,.68),fres*.68)*env*(.44+.85*polish);
 lit+=(metal*.64+vec3(.36,.255,.13))*light*spec*vis*(.24+.81*cosine)*polish;
 lit+=metal*horizon*.039;
 lit*=occlusion*.79;

 lit*=.66+.34*smoothstep(4.945,5.34,Q.z);
 float shadeR=max(abs(Q.x-8.075),abs(Q.y+1.765));
 lit*=1.-.38*(1.-smoothstep(1.11,1.68,shadeR))*(1.-smoothstep(21.93,22.28,Q.z));
 gl_FragColor=finish(lit);
}
`;
const masonry=shared+`
float seam(float x,float width){float h=max(.001,fwidth(x));return (1.-smoothstep(width,width+h,abs(x)))*min(1.,width*2./h);}
void main(){
 vec3 n=normalize(N),v=normalize(cameraPosition-W);
 float vis=shadowed(n);
 float nd=max(0.,dot(n,sunDir));
 vec3 l=sunTint();
 float face=abs(n.z);
 vec2 q=face>.7?Q.xy:abs(n.x)>.7?Q.yz:Q.xz;

 float cool=step(4.95,Q.z);
 vec3 rgb=mix(vec3(.32,.274,.23),vec3(.407,.371,.322),cool);
 float course=0.;
 float strata=.5*sin(q.y*31.8+sin(q.x*2.2)+sin(q.x*5.1)*.21)+.5*sin(q.y*57.4+.28*cos(q.x*5.1)+sin(q.y*3.48));
 rgb*=1.+.026*strata*(1.-smoothstep(.012,.052,fwidth(q.y)))+.007*cos(q.x*7.7+2.74*q.y);
 
 if(Q.z<3.89&&Q.z>.06&&face<.22){
  float level=(Q.z-.06)/.95;
  course=max(seam((fract(level+.5)-.5)*.95,.006),seam((fract(q.x/3.38+.25+.5*mod(floor(level),2.))-.5)*3.38,.008));
 }
 rgb*=1.-.35*course;
 float trim=.86+.14*smoothstep(-.66,.025,n.z);
 
 float base=smoothstep(-.78,-.22,Q.z);
 float contact=1.-.47*(1.-smoothstep(.39,1.33,length(Q.xy-vec2(8.08,-1.70))))*(1.-smoothstep(.0,.10,abs(Q.z-21.958)));
 if(face>.76&&abs(Q.z-4.948)<.04){
   vec2 pt=Q.xy;
   float d=min(min(length((pt-vec2(-.84,.5))*vec2(1.23,.56)),length((pt-vec2(3.77,2.36))*vec2(1.20,.76))),length(pt-vec2(-2.55,1.11)));
   contact*=mix(.43,1.,smoothstep(.35,1.52,d));
   contact*=mix(.56,1.,smoothstep(1.27,2.26,max(abs(pt.x-8.08),abs(pt.y+1.765))));
 }
 float shade=clamp(.54+.5*base,.5,1.)*contact*trim;
 vec3 light=vec3(.305,.303,.32)*(.91+.26*n.z)+l*vis*nd*.88;
 float shine=.043*pow(max(0.,dot(n,normalize(sunDir+v))),35.)*vis;
 gl_FragColor=finish(shade*(rgb*light+shine*l));
}
`;
export async function installColossus(U,scene){
 const tag=document.getElementById('solMeta');
 if(!tag)return null;
 const meta=JSON.parse(tag.textContent),raw=await unpackScene(meta.parts);
 tag.remove();
 function get([start,len]){return raw.subarray(start,start+len)}
 function geometry({count,ni,vertices,faces}){
  let a=new Uint8Array(count*16),idx=count<65536?new Uint16Array(ni):new Uint32Array(ni);
  D.decodeVertexBuffer(a,count,16,get(vertices));D.decodeIndexBuffer(new Uint8Array(idx.buffer),ni,idx.BYTES_PER_ELEMENT,get(faces));
  let relief=new Float32Array(count),q=new Uint16Array(a.buffer),s=new Int16Array(a.buffer),p=new Float32Array(count*3),n=new Int16Array(count*3);
  for(let i=0;i<count;i++){
   for(let h=0;h<3;h++){p[i*3+h]=meta.min[h]+q[i*8+h]*(meta.max[h]-meta.min[h])/65535;n[i*3+h]=s[i*8+h+3]}
   relief[i]=q[i*8+6]/32000;
  }
  const g=new T.BufferGeometry();
  g.setAttribute('relief',new T.BufferAttribute(relief,1));g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(n,3,true));g.setIndex(new T.BufferAttribute(idx,1));g.computeBoundingSphere();return g;
 }
 const original=new T.ShaderMaterial({uniforms:U,vertexShader:vs,fragmentShader:bronze,side:T.DoubleSide});
 const base=new T.ShaderMaterial({uniforms:U,vertexShader:vs,fragmentShader:masonry,side:T.DoubleSide});
 const foot=new T.Matrix4().makeRotationZ(.205).setPosition(-126,32,0);
 function model(geo,mat,matrix,name){
  const ob=new T.InstancedMesh(geo,mat,1);ob.setMatrixAt(0,matrix);ob.name=name;ob.visible=false;ob.frustumCulled=false;ob.renderOrder=11;return ob
 }
 const lods=meta.lods.map((v,i)=>model(geometry(v),original,foot,'Sol '+i)),pedestal=model(geometry(meta.pier),base,foot,'Sol podium');
 scene.add(...lods,pedestal);document.body.dataset.colossus='ready';
 const box=new T.Box3(new T.Vector3(-139,23,-1.1),new T.Vector3(-113,41,33.9));
 const eye=new T.Vector3(-126,32,17);
 return function draw(cam,fr,pass,status){
  const on=status.city&&fr.intersectsBox(box);
  const full=pass>=2?pass===4:status.quality!==0&&cam.position.distanceTo(eye)<157;
  lods[0].visible=on&&full;lods[1].visible=on&&!full;
  pedestal.visible=on;
  return on?(pedestal.geometry.index.count+lods[full?0:1].geometry.index.count)/3:0
 };
}

