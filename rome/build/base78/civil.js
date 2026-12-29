// Local metric coordinates, Z up. Geometry is created once, on first inspection.
import * as T from 'three';
import {solidShader,waterShader} from './hydroShade.js';
const pi=Math.PI,rim=0xdcc6a3, ash=0xc5ac8c, brick=0xb76948, lime=0xe5d4b9, liner=0xc68c6e, lead=0x657570;
const sites={1:[30,-247.46,51.875],2:[0,-111,-.781],3:[-44,-93.55,-.785]};
function builder(fine=false){
 let pos=[],attr=[],seed=815992,random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 function color(hex,k=0,v=.093){
  const l=1-v+2*v*random();
  return [(hex>>16)*l/255,((hex>>8)&255)*l/255,(hex&255)*l/255,k]
 }
 function tri(a,b,c,t){pos.push(...a,...b,...c);attr.push(...t,...t,...t)}
 function quad(a,b,c,d,t){tri(a,b,c,t);tri(a,c,d,t)}
 function join(a,b,t){for(let j=0;j<a.length;j++){let k=(j+1)%a.length;quad(a[j],a[k],b[k],b[j],t)}}
 function box(x,y,z,w,d,h,c,e=.014,k=0,v=.09){
  const t=color(c,k,v);w/=2;d/=2;h/=2;e=Math.min(e,w*.52,h*.52,d*.52);
  const edge=(a,b,s,r)=>[[-a+r,-b],[a-r,-b],[a,-b+r],[a,b-r],[a-r,b],[-a+r,b],[-a,b-r],[-a,-b+r]].map(([u,q])=>[x+u,y+q,z+s]);
  if(!e){
   const rect=s=>[[-w,-d],[w,-d],[w,d],[-w,d]].map(([u,q])=>[x+u,y+q,z+s]);
   let a=rect(-h),b=rect(h);join(a,b,t);quad(...a,t);quad(...b,t);return
  }
  let bot=edge(w,d,-h+e,e),top=edge(w,d,h-e,e);
  join(bot,top,t);
  for(let m of [-1,1]){
   let a=edge(w-e,d-e,h*m,.27*e);
   join(m<0?bot:top,a,t);for(let j=1;j<7;j++)tri(a[0],a[j],a[j+1],t)
  }
 }
 function tube(a,b,r,c,k=2,N=32,hole=0){
  const d=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize(),u=new T.Vector3(0,0,1);
  if(Math.abs(d.z)>.8)u.set(1,0,0);
  const n=d.clone().cross(u).normalize(),m=n.clone().cross(d);
  const t=color(c,k,.035),ring=(p,r)=>Array.from({length:N},(_,i)=>new T.Vector3(...p).addScaledVector(n,r*Math.cos(i*2*pi/N)).addScaledVector(m,r*Math.sin(i*2*pi/N)).toArray());
  let r1=ring(a,r),r2=ring(b,r);join(r1,r2,t);
  if(hole){let r3=ring(a,hole),r4=ring(b,hole);join(r3,r4,t);join(r1,r3,t);join(r2,r4,t)}
  else for(let i=0;i<N;i++){tri(a,r1[i],r1[(i+1)%N],t);tri(b,r2[i],r2[(i+1)%N],t)}
 }
 // Masonry courses with alternating end joints. Keep a thin continuous mortar core.
 function course(x1,x2,y,z,d,h,l,c,k=0,alternate=false,axis=0){
  let x=x1,i=0;
  while(x<x2-.001){
   let w=Math.min(x2-x,(!i&&alternate?.48:1)*l*(.89+random()*.22));
   if(x2-x-w<l*.31)w=x2-x;
   const jitter=(random()-.5)*.008;
   if(axis)box(y+jitter,x+w*.5,z,d,w-.006,h-.006,c,.009,k);
   else box(x+w*.5,y+jitter,z,w-.006,d,h-.006,c,.009,k);
   x+=w;i++
  }
 }
 // Build individual tapered voussoirs around a semicylinder, including the cut face.
 function vault(x1,x2,y,z,ri,ro,N,c,rot=false,omit=0){
  const p=(x,a,r)=>rot?[y+r*Math.cos(a),x,z+r*Math.sin(a)]:[x,y+r*Math.cos(a),z+r*Math.sin(a)];
  for(let i=omit;i<N;i++){
   let a=pi*i/N+(N===23?0:.0014),b=pi*(i+1)/N-(N===23?0:.0014),r=ro+(random()-.5)*.01;
   const ring=x=>[p(x,a,ri),p(x,b,ri),p(x,b,r),p(x,a,r)];
   const A=ring(x1),B=ring(x2),t=color(c,0,.16);join(A,B,t);quad(...A,t);quad(...B,t)
  }
 }
 function elbow(x,y,z,r,c){
  const t=color(c,2,.01),N=36;
  let prev;
  for(let i=0;i<=14;i++){
   let a=pi*.5*i/14,R=.257;
   let row=Array.from({length:N},(_,j)=>{
    let b=j*pi*2/N;
    return [x+r*Math.cos(b),y-(R+r*Math.sin(b))*Math.sin(a),z+(R+r*Math.sin(b))*Math.cos(a)]
   });
   if(prev)join(prev,row,t);prev=row
  }
 }
 function spill(x,y,z,w,h,speed){
  let a;
  const tint=[1,1,1,9];
  if(fine){
   // Round the falling cross section and split its lip. The silhouette is fixed
   // for the existing depth-preserving water-only animation pass.
   let last;
   for(let j=0;j<=30;j++){
    const u=j/30,travel=speed*Math.sqrt(2*h/9.81),ring=[];
    for(let k=0;k<32;k++){
     const theta=k*pi/16,v=Math.cos(theta);
     const split=.025*Math.sin(v*14.+u*6.)+.019*Math.cos(29*v-5*u);
     const spread=1.-.196*u+.092*Math.pow(u,8)+u*split;
     const off=Math.sin(theta)*(.057-.025*u+.017*Math.cos(21*v)+.027*u*u);
     ring.push([x+v*w*.5*spread,y-travel*u+off*u+u*split,z-h*u*u+off*(1.-u)]);
    }
    if(last)join(last,ring,tint);last=ring
   }
   return
  }
  for(let j=0;j<=28;j++){
   const u=j/28,b=[-1,1].map(m=>[x+m*w*.5*(1-.14*u),y-speed*Math.sqrt(2*h/9.81)*u,z-h*u*u]);
   if(a)quad(a[0],a[1],b[1],b[0],tint);a=b
  }
 }
 function plane(x,y,z,w,d,k,slope=0){
  let p=(a,b)=>[x+a*w/2,y+b*d/2,z-slope*a*w/2];
  quad(p(-1,-1),p(1,-1),p(1,1),p(-1,1),[1,1,1,k])
 }
 function mesh(material){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('tone',new T.Float32BufferAttribute(attr,4));geo.computeBoundingSphere();
  const ob=new T.Mesh(geo,material);ob.frustumCulled=true;return ob
 }
 return {box,quad,color,tube,elbow,course,vault,plane,spill,mesh}
}
function conduit(g,w,r,ultra){
 const {box,course}=g;
 box(0,0,.097,10.04,3.37,.195,ash,.012);
 box(0,0,.204,10,1.68,.048,liner,.003,1);
 for(let m of [-1,1]){
  for(let [a,b] of (m>0?[[-5,5]]:[[-5,-3.48],[3.42,5]])){
   box((a+b)/2,m*1.17,1.079,b-a,.733,1.78,0x887254,0);
   for(let i=0;i<8;i++)course(a,b,m*1.17,.303+i*.222,.766,.222,i%2?.71:.91,i===0||i===7?ash:0xcb8058,0,!!(i%2));
   box((a+b)/2,m*.775,1.067,b-a,.067,1.78,liner,.005,1);
   course(a,b,m*1.173,1.953,.885,.118,1.02,rim)
  }
  box(0,m*.739,.259,9.98,.139,.19,0xab735a,.046,1)
 }
 course(-3.48,3.42,-1.166,.271,.792,.159,.76,0xc7986e);
 box(0,-.783,.288,6.9,.11,.204,liner,.007,1);
 for(let [a,b]of [[-5,-3.23],[3.23,5]]){
  let x=(a+b)/2;
  course(a,b,0,2.126,3.762,.23,.62,0xdfb787);
  box(x,0,2.005,b-a,3.436,.077,0xa97451,.013);
  box(x,0,1.926,b-a,1.57,.114,0x8a6750,.008,1)
 }
 for(let m of [-1,1])box(m*4.978,0,1.088,.042,1.51,1.76,0x191510,0);
 // Section plane through the front wall. Keep the water's own cross-section readable.
 (ultra?w:g).quad([-3.47,-.744,.355],[3.43,-.744,.355],[3.43,-.744,.589],[-3.47,-.744,.657],[.27,.5,.49,5]);
 w.plane(0,0,.623,9.94,1.49,6,.01)
}
function tank(g,w){
 const {box,course,vault,tube}=g;
 for(let i=0;i<3;i++)course(-3.14+i*.166,3.14-i*.166,0,.081+i*.159,4.41-i*.29,.16,1.05,i===1?ash:rim);
 box(0,0,.51,5.52,3.69,.18,liner,.02,1);
 for(let m of [-1,1]){
  for(let j=0;j<7;j++)course(-1.74,1.76,2.495*m,.56+j*.143,.428,.143,.414,brick,0,j%2,1);
  course(-1.86,1.84,2.486*m,1.607,.563,.18,.811,rim,0,false,1);
  box(2.251*m,0,1.01,.09,3.21,.92,liner,.016,1);
 }
 for(let j=0;j<7;j++)course(-2.32,2.32,1.535,.56+j*.143,.41,.143,.445,brick,0,j%2);
 for(let m of [-1,1]){
  for(let j=0;j<10;j++)course(.747*m-.518,.747*m+.518,1.589,1.571+j*.148,.672,.148,.402,0xac593a,0,j%2);
  box(.758*m,1.28,2.074,.347,.432,1.116,ash);
  for(let z of [1.549,2.66])box(.758*m,1.263,z,.475,.535,.171,rim)
 }
 box(0,1.82,2.32,2.18,.14,1.34,0x633e2e);
 box(0,1.524,2.947,2.435,.686,.4,brick);
 vault(.975,1.373,0,2.182,.498,.726,19,0xd89964,true);
 box(0,1.466,3.093,2.682,1.12,.168,rim);
 box(0,1.478,3.229,2.549,.921,.098,ash);
 box(0,1.38,2.166,1.004,.525,.318,0x291d15);
 box(0,1.191,1.903,1.02,.805,.153,rim);
 for(let x of [-.461,.461])box(x,1.19,2.018,.126,.804,.19,ash);
 w.plane(0,1.161,2.023,.795,.78,10);
 w.spill(0,.79,2.021,.792,.96,1.31);
 for(let j=0;j<5;j++)course(-2.344,2.344,-1.523,.553+j*.153,.396,.153,.538,brick,0,j%2);
 course(-2.289,2.289,-1.545,1.309,.517,.158,.783,rim);
 for(let x of [-1.43,0,1.43]){
  box(x,-1.735,.891,.65,.222,.68,ash,.027);
  tube([x,-1.818,.894],[x,-2.185,.894],.16,lead);
  g.elbow(x,-2.184,.637,.16,lead);
  for(let z of [.72,1.058])for(let s of [-1,1])tube([x+s*.183,-1.82,z],[x+s*.183,-1.91,z],.034,0x625a44,2,7);
  tube([x,-1.835,.894],[x,-1.967,.894],.246,0x9a7442);
  tube([x,-2.128,.894],[x,-2.19,.894],.189,0x666f65);
  tube([x,-2.441,-.025],[x,-2.441,.64],.16,lead);
  for(let z of [.13,.539])tube([x,-2.441,z],[x,-2.441,z+.075],.204,0xa67c42);
  box(x,-2.441,.032,.608,.592,.122,ash);
  for(let d of [-1,1])box(x+d*.294,-1.486,1.53,.08,.24,.555,0x996641,.008,2);
  box(x,-1.531,1.739,.667,.196,.079,0xb7926c);
  box(x,-1.517,1.401,.514,.084,.52,lead,.009,2)
 }
 w.plane(0,0,1.105,4.49,2.743,7);
}
function sewer(g,w,roof){
 const {box,course,vault}=g;
 // Excavation window. All layers terminate on the same XY boundary as the existing road.
 const half=4.55,dep=2.94;
 for(let m of [-1,1]){
  let y=dep*m;
  box(0,y,-1.939,9.14,.066,3.776,0x765037,0,3);
  box(m*half,0,-1.939,.066,5.89,3.776,0x6f4735,0,3);
  for(let j=0;j<4;j++){
   const h=[.19,.212,.188,.23][j],z=[-.10,-.301,-.501,-.71][j],c=[0xd3b48b,0xa88968,0x856049,0x93694b][j];
   course(-half,half,m*(dep-.05),z,.137,h,j===0?.82:.312,c,j===0?0:3,j%2);
   course(-dep,dep,m*(half-.052),z,.141,h,j===0?.97:.37,c,j===0?0:3,j%2,1)
  }
 }
 box(0,0,-3.805,9.14,5.91,.18,0x493627,0,3);
 // Arch springing, masonry and dark tunnel ends. Water flows towards +X.
 for(let m of [-1,1]){
  for(let j=0;j<7;j++)course(-4.508,4.508,m*1.213,-3.628+j*.189,.457,.189,.515,j%3===1?0xa27654:0x886249,0,j%2);
  course(-4.511,4.511,m*1.22,-2.306,.527,.161,.701,ash);
  for(let d=0;d<3;d++)vault(m<0?-4.513+d*.503:3.011+d*.503,m<0?-4.012+d*.503:3.512+d*.503,0,-2.228,.991,1.342,25,d===2&&m<0||d===0&&m>0?0xc08b5b:0xa86645);
  box(m*4.486,0,-2.398,.04,2.004,2.534,0x211b17,0);
  for(let i=0;i<30;i++){
   let t=i*2.399,t2=(.118+.137*Math.sin(4.3*t)**2);
   box(Math.sin(t)*4.24,m*(1.72+.95*Math.cos(t*4.1)),-3.699,t2,.24,t2,0x735a45,.054,3,.27)
  }
 }
 for(let j=0;j<12;j++)roof.vault(-3+j*.5,-2.503+j*.5,0,-2.228,.991,1.342,25,0x9e6242,false,j>=3&&j<=4?4:0);
 // Mortar backing prevents daylight shining through the joints.
 for(let j=0;j<3;j++){
  const spans=[-4.505,-1.507,-.49,4.505];
  roof.vault(spans[j],spans[j+1],0,-2.228,1.033,1.103,23,0x59372a,false,j===1?4:0);
 }
 roof.box(-.923,.713,-1.298,1.237,.71,.42,0x936346,.009);
 // A branch drain from the rear gutter. Slot stones cover the channel at street grade.
 for(let side of [-1,1]){
  let x=-.83+side*.505;
  for(let j=0;j<10;j++)course(1.23,2.941,x,-2.098+.204*j,.235,.204,.451,j>7?ash:0xad6942,0,j%2,1)
 }
 box(-.83,2.17,-2.158,1.21,1.974,.179,rim);
 box(-.83,1.208,-2.125,1.32,.212,.212,ash);
 for(let m of [-1,1])box(-.83+m*.533,2.128,-.035,.287,1.785,.14,ash);
 for(let j=0;j<6;j++)box(-.83,1.38+.274*j,-.037,.869,.141,.136,0xceb698,.018);
 // Feed the branch through a raised lip and a stone chute.
 // Side cheeks around the opening and a covered lintel, visible from inside.
 for(let j=0;j<4;j++){
  box(-.83,.83+j*.167,-1.253,.997,.169,.207,0x926a4c,.009)
 }
 for(let m of [-1,1]){
  for(let j=0;j<5;j++)box(-.83+m*.474,1.048,-1.304-j*.168,.181,.612,.171,0xa46e4f,.012)
 }
 // Slot with a rill on the existing surface
 for(let m of [-1,1]){
  course(2.913,4.641,-.83+m*.389,.014,.151,.09,.417,ash,0,false,1)
 }
 w.plane(-.83,3.773,.018,.639,1.824,11);
 const t=g.color(0x83583b,0,.03);
 for(let m of [-1,1]){
  let x=-.83+m*.372;
  g.quad([x,1.18,-2.05],[x,2.86,-2.05],[x,2.86,-.26],[x,2.37,-.26],t)
 }
 w.quad([-1.209,2.924,-.177],[-.451,2.924,-.177],[-.451,1.172,-1.992],[-1.209,1.172,-1.992],[1,1,1,9]);
 w.spill(-.83,1.173,-1.99,.75,1.49,1.69);
 w.plane(0,0,-3.336,8.945,2.02,8,.012);
}
export function civil(U){
 const units=new Map(),volume={value:1},now={value:0},trace={value:0},inside={value:0};
 let state,mode=0,rippleField;
 // One 64 KiB scalar field shared only by the Ultra cross sections.
 function field(){
  if(rippleField)return rippleField;
  const v=new Uint8Array(256*256);
  let seed=318271;
  for(let i=0;i<v.length;i++){
   seed=Math.imul(1664525,seed)+1013904223|0;v[i]=seed>>>24
  }
  const f=new T.DataTexture(v,256,256,T.RedFormat);
  f.wrapS=f.wrapT=T.RepeatWrapping;
  f.minFilter=f.magFilter=T.LinearFilter;f.generateMipmaps=false;f.needsUpdate=true;
  return rippleField={value:f}
 }
 function select(group,covered,arrows,t,rate,ultra){
  volume.value=rate;
  trace.value=+arrows;inside.value=+covered;now.value=t;
  if(!group){mode=0;state=null;return}
  const id=group+(ultra?3:0);if(!units.has(id)){
   const g=builder(),w=builder(ultra),r=builder();
   [null,conduit,tank,sewer][group](g,w,r,ultra);
   const body=new T.Scene(),flow=new T.Scene(),data={...U,second:now,site:{value:group},trace,inside,volume};
   if(ultra)data.rippleField=field();
   const mat=solidShader(data),ob=g.mesh(mat),water=w.mesh(waterShader(data,ultra));
   body.add(ob);flow.add(water);
   let lid;
   if(group===3){lid=r.mesh(mat);body.add(lid)}
   body.position.set(...sites[group]);flow.position.copy(body.position);
   units.set(id,{body,flow,lid,water})
  }
  mode=group;state=units.get(id);if(state.lid)state.lid.visible=covered
 }
 const clips=new Map();
 function material(i,m){
  if(!(mode===1&&(i===363||i===387)||mode===3&&(i===172||i===173)||mode===2&&i===173))return m;
  const key=mode+'-'+m.id;
  if(!clips.has(key)){
   const clip=mode===1?'if(abs(world.x-30.)<5.008&&abs(world.y+247.46)<2.05&&world.z>51.875)discard;':
   'if(abs(world.x+44.)<4.55&&abs(world.y+93.55)<2.94)discard;';
   // Project the chamber footprint onto the paving only while the teaching model is present.
   const fs=mode===2?m.fragmentShader.replace('gl_FragColor=vec4(rgb,1.);',`
    vec2 q=world.xy-vec2(0.,-111.);
    vec2 fall=sunDir.xy/max(.18,sunDir.z);
    vec2 sd=abs(q)-vec2(3.07,2.16);
    float contact=1.-smoothstep(.0,.36,length(max(sd,0.)));
    float shade=0.;
    for(int k=0;k<12;k++){
     float u=float(k)/11.;
     vec2 d=abs(q+fall*(u*1.56))-vec2(2.69,1.81);
     vec2 e=abs(q+fall*(u*1.57+1.54)-vec2(0.,1.52))-vec2(1.27,.55);
     shade=max(shade,1.-smoothstep(-.04,.13,min(max(d.x,d.y),max(e.x,e.y))));
    }
    gl_FragColor=vec4(rgb*(1.-.32*contact)*(1.-shade*vec3(.35,.32,.257)),1.);`):m.fragmentShader.replace(/void main\(\)\s*\{/,'void main(){'+clip);
   if(fs===m.fragmentShader)throw Error('Section material missing');
   clips.set(key,new T.ShaderMaterial({uniforms:m.uniforms,vertexShader:m.vertexShader,fragmentShader:fs,side:m.side}))
  }
  return clips.get(key)
 }
 function render(R,c,waterOnly,t){
  if(!state)return 0;
  now.value=t;
  if(!waterOnly)R.render(state.body,c);
  R.render(state.flow,c);
  const n=state.body.children.filter(a=>a.visible).reduce((s,a)=>s+a.geometry.attributes.position.count,0)+state.water.geometry.attributes.position.count;
  return n/3
 }
 return {select,material,render,get active(){return !!state}}
}


