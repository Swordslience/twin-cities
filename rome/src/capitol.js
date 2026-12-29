import * as T from 'three';
import {MeshoptDecoder as decoder} from 'meshoptimizer/decoder';
import {bytes,profiles,loadImage} from './stone.js';
import {frag} from './shaders.js';

// Geometry is in the unchanged local coordinates of the podium. Only mesh 365
// gets alternative indices. Other city materials and depth programs stay intact.
const vs=`attribute vec4 finish;
varying vec4 surface;
varying vec2 st;
varying vec3 N,world;
void main(){
 world=(instanceMatrix*vec4(position,1.)).xyz;
 N=mat3(instanceMatrix)*normal; surface=finish;st=uv;
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`;
const fs=frag.slice(0,frag.indexOf('void main()'))+`
uniform sampler2D atlas;
uniform float artKind;
uniform sampler2D metalMap;
varying vec4 surface;
varying vec3 N;
void main(){
 vec3 v=normalize(cameraPosition-world);
 vec3 n=normalize(N+vec3(.0000001));
 if(dot(n,v)<0.)n=-n;
 float cosine=max(.0,dot(n,sunDir)),q=0.;
 float a=nearVisibility(world,n,cosine,q);
 float vis=mix(visibility(world,n,cosine),a,q);
 float grain=texture2D(t9,world.xz*1.97+world.y*.63).r-.51;
 float m=texture2D(t7,world.xz*.31+world.y*.376).r-.5;
 vec3 albedo=pow(surface.rgb,vec3(2.1));
 float ao=surface.a;
 float late=smoothstep(2.5,3.0,sunMode);
 vec3 sun=mix(vec3(1.08,.96,.82),vec3(1.3,.79,.45),late);
 float diffuse=cosine*vis;
 vec3 sky=mix(vec3(.31,.237,.195),vec3(.377,.439,.53),n.z*.5+.5);
 vec3 light=sky*(.64+.29*ao)+sun*diffuse*1.12;
 vec3 H=normalize(sunDir+v);
 float spec=clamp(dot(n,H),.0,1.);
 vec3 col;
 if(artKind<.5){
   vec3 marble=texture2D(atlas,vec2(st.x,1.-st.y)).rgb;
   float bias=dot(marble,vec3(.26,.56,.18));
   vec3 mineral=vec3(.872,.77,.648)*(marble*.85+.15);
   col=pow(mineral,vec3(2.03))*light*ao*(.96+grain*.24+m*.16);
   col+=.028*sun*pow(spec,18.)*vis*ao;
 }else if(artKind<1.5){
   bool hasDetail=st.y>.00001;
   float weight=hasDetail?smoothstep(.025,.72,surface.b):0.;
   if(hasDetail)albedo.b=pow(.493*surface.r,2.1);
   vec3 originalBronze=texture2D(metalMap,vec2(st.x,1.-st.y)).rgb;
   float carved=dot(originalBronze,vec3(.28,.52,.2));
   float relief=smoothstep(.009,.79,carved);
   albedo*=mix(1.,.52+relief*1.42,weight);

   float fre=pow(1.-max(dot(n,v),.0),3.);
   vec3 r=reflect(-v,n);
   float skyTone=smoothstep(-.32,.52,r.z);
   vec3 brass=mix(albedo,vec3(.024,.055,.045),.45*(1.-smoothstep(.61,.87,ao+.073*m)));
   vec3 horizon=mix(vec3(.124,.067,.036),vec3(.69,.81,1.),skyTone);
   col=brass*(.57*light+.26*horizon+.017)*ao*ao*(1.+grain*.125+m*.213);
   col+=ao*vec3(.96,.73,.447)*((.213*pow(spec,23.)+.48*pow(spec,110.))*vis+.065*fre+.033*skyTone);
   col+=vec3(.053,.062,.067)*skyTone*fre;
   col+=vec3(.32,.207,.109)*pow(carved,2.)*weight*ao*vis;

 }else col=albedo*light*ao*(.85+.39*grain+.29*m);
 vec3 rgb=grade(col*exposure);
 float dist=distance(cameraPosition,world);
 float fog=1.-exp(-pow(max(0.,dist-34.)*.00289,1.65));
 vec3 haze=mix(vec3(.496,.553,.638),vec3(.635,.665,.687),smoothstep(340.,1340.,dist));
 gl_FragColor=vec4(mix(rgb,mix(haze,vec3(.89,.695,.55),late),clamp(fog*hazePower,0.,.985)),1.);
}`;
// The high-resolution horse is stored once. Mirror selected strides and
// articulate poll / neck / leg placement once on decode, without a frame task.
function expandTeam(base){
 const a=base.attributes,p=a.position.array,n=a.normal.array,c=a.finish.array,idx=base.index.array,L=a.position.count;
 const P=new Float32Array(12*L),N=new Int8Array(12*L),C=new Uint8Array(16*L),I=new Uint32Array(4*idx.length);
 const poses=[[-2.98,-28.86,-.165,-.102,3.95],[-.96,-29.38,-.052,.048,4.19],[.97,-29.29,.106,-.041,4.10],[2.97,-28.87,.194,.095,4]];
 const soft=x=>x<0?0:x>1?1:x*x*(3-2*x);
 for(let j=0;j<4;j++){
  const [X,Y,angle,bend,h]=poses[j],cos=Math.cos(angle),sin=Math.sin(angle),m=j%2?-1:1;
  for(let i=0;i<L;i++){
   const q=3*i,k=3*(i+L*j),v=i*4,z=p[q+1],u=p[q+2],t=soft((z-.57)/.27);
   const x=(m*p[q]+.01*t)*1.22+bend*t*(.62-u);
   const y=u*1.09+(.05+.036*Math.cos(j*2.28))*t*(.89-z)*6+soft((.47-z)/.3)*Math.sign(x)*[.056,-.068,.049,-.066][j];
   P[k]=X+h*(cos*x-sin*y);P[k+1]=Y+h*(sin*x+cos*y);P[k+2]=33.943+h*(z+(z-.57)*t*[-.022,.056,-.092,.041][j]);
   const nx=n[q]*m/1.22,ny=n[q+2]/1.09,nz=n[q+1];
   const den=127/Math.max(1,Math.hypot(nx,ny,nz));
   N[k]=Math.round(den*(cos*nx-sin*ny));N[k+1]=Math.round(den*(sin*nx+cos*ny));N[k+2]=Math.round(den*nz);
   const w=(j*L+i)*4;C[w]=[109,119,115,110][j];C[w+1]=[80,88,85,81][j];C[w+2]=c[v+2];C[w+3]=c[v+3]
  }
  for(let f=0;f<idx.length;f+=3){
   let q=j*idx.length+f;
   I[q]=L*j+idx[f];I[q+1]=L*j+idx[f+(m===1?2:1)];I[q+2]=L*j+idx[f+(m===1?1:2)]
  }
 }
 const uv=new Uint16Array(8*L);for(let i=0;i<4;i++)uv.set(a.uv.array,i*2*L);
 const g=new T.BufferGeometry();
 for(let [key,d,size] of [['position',P,3],['normal',N,3],['uv',uv,2],['finish',C,4]])g.setAttribute(key,new T.BufferAttribute(d,size,key!=='position'));
 g.setIndex(new T.BufferAttribute(I,1));return g
}

export function capitol(R,U,scene,chunk){
 let request=null,parts=null,indices=null,active=false,prev=-1;
 const centre=new T.Vector3(-648.61,348.58,90.8),span=new T.Sphere(centre,41);
 const fr=new T.Frustum(),pm=new T.Matrix4();
 async function load(){
  const [src,tex,metal]=await Promise.all([bytes(profiles.capitol),loadImage('triad',R),loadImage('bronze',R)]);
  let offset=4;
  function take(n){const r=src.subarray(offset,offset+n);offset+=n;if(r.length!==n)throw Error('incomplete temple asset');return r}
  const data=JSON.parse(new TextDecoder().decode(take(new DataView(src.buffer,src.byteOffset,4).getUint32(0,true))));
  const masks=data.cuts.map((n,k)=>{
    const geom=chunk.lod[k].ob.geometry,old=geom.index,A=old.array,cut=take(n),b=new A.constructor(A.length);
    let to=0;for(let j=0;j<A.length/3;j++)if(!(cut[j>>3]&(1<<(j&7)))){b[to++]=A[j*3];b[to++]=A[j*3+1];b[to++]=A[j*3+2]}
    if(!to||to>=A.length)throw Error('Temple index mask mismatch');
    return {geom,old,clean:new T.BufferAttribute(b.slice(0,to),1)}
  });
  const mats=[0,1,2].map(kind=>new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...U,metalMap:{value:metal},atlas:{value:tex},artKind:{value:kind}},vertexShader:vs,fragmentShader:fs}));
  const transform=new T.Matrix4().set(.7731521726,-.6342204809,0,-667,.6342204809,.7731521726,0,371,0,0,1,59.4,0,0,0,1);
  let arr=data.pieces.map(({l,kind,n,ni,min,max,v,f})=>{
    const A=new Uint8Array(n*20),I=n<65536?new Uint16Array(ni):new Uint32Array(ni);
    decoder.decodeVertexBuffer(A,n,20,take(v));decoder.decodeIndexBuffer(new Uint8Array(I.buffer),ni,I.BYTES_PER_ELEMENT,take(f));
    const P=new Float32Array(n*3),N=new Int8Array(n*3),UV=new Uint16Array(n*2),C=new Uint8Array(n*4),Q=new Uint16Array(A.buffer),S=new Int8Array(A.buffer);
    for(let j=0;j<n;j++){
     for(let d=0;d<3;d++){P[3*j+d]=min[d]+Q[10*j+d]/65535*(max[d]-min[d]);N[3*j+d]=S[20*j+8+d]}
     UV[j*2]=Q[j*10+6];UV[j*2+1]=Q[j*10+7];C.set(A.subarray(j*20+16,j*20+20),j*4)
    }
    // The driver is the only UV-mapped figure in the bronze assembly.
    // Anchor at the footplate. Compress the lower moulding, not the chassis.
    if(kind===1)for(let j=0;j<n;j++){
     const h=3*j,c=4*j;
     if(C[c]===126&&C[c+1]===94){
       // Shift the weight towards the horses. Keep the soles on the footplate.
       const rise=P[h+2]-35.47,lean=Math.max(0,rise-1.28)*.063;
       P[h]*=.91;P[h+1]=-25.24+.91*(P[h+1]+25.24)-lean;P[h+2]=35.47+.91*rise;
       if(lean>0)N[h+2]=Math.max(-127,Math.min(127,Math.round(N[h+2]+.069*N[h+1])));
     }
     P[h+2]-=.31*Math.max(0,Math.min(1,(P[h+2]-32.07)/2.18));
    }
    let geo=new T.BufferGeometry();
    for(let [key,buf,size] of [['position',P,3],['normal',N,3],['uv',UV,2],['finish',C,4]])geo.setAttribute(key,new T.BufferAttribute(buf,size,key!=='position'));
    geo.setIndex(new T.BufferAttribute(I,1));if(kind===3)geo=expandTeam(geo);geo.computeBoundingSphere();
    let ob=new T.InstancedMesh(geo,mats[kind===3?1:kind],kind===1||kind===3?1:2);
    ob.setMatrixAt(0,transform);if(ob.count>1)ob.setMatrixAt(1,transform.clone().multiply(new T.Matrix4().makeRotationZ(Math.PI)));
    ob.computeBoundingSphere();ob.visible=false;ob.matrixAutoUpdate=false;return {ob,l,ni}
  });
  if(offset!==src.length)throw Error('unexpected temple asset length');
  for(const a of arr)scene.add(a.ob);indices=masks;parts=arr;document.body.dataset.capitol='ready'
 }
 return {
  prepare(){return request??=load().catch(e=>{request=null;document.body.dataset.capitol='original';throw e})},
  update(on,cam,height){
   if(!parts)return false;
   const enabled=!!on,changed=enabled!==active;
   if(changed){active=enabled;for(const {geom,old,clean} of indices)geom.setIndex(active?clean:old)}
   const pixels=7.7*height/(2*Math.tan(cam.fov*Math.PI/360)*Math.max(1,cam.position.distanceTo(centre)));
   let l=pixels>(prev===0?84:103)?0:pixels>(prev===1?23:31)?1:2;
   if(!enabled)l=-1;
   for(const p of parts)p.ob.visible=p.l===l;
   const dirty=prev!==l;prev=l;return changed||dirty
  },
  count(cam,stats){
   if(!active)return;
   fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
   for(let {ob,ni} of parts)if(ob.visible&&fr.intersectsObject(ob)){stats.tri+=ob.count*ob.geometry.index.count/3;stats.draws++}
  }
 }
}


