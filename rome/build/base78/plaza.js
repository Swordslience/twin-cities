// Meta Sudans. The drum (#369) uses world Z, including its -0.725 m offset.
// Only the water group (#370) is replaced. Composite over the resolved city
// so the same depth and shadows are valid for every still-camera water frame.
import * as T from 'three';
import {frag} from './shaders.js';

const head=frag.slice(frag.indexOf('float compareZ('),frag.indexOf('void main(){'));
const common=`
uniform highp sampler2D smA,smB,smC,baseZ;
uniform sampler2D t11,back;
uniform mat4 sunMatrix,sun2,localMatrix;
uniform float seconds,sunMode,exposure,localOn,coarse;
uniform vec3 sunDir;
varying vec3 W;
`+head+`
const vec2 centre=vec2(-119.,-31.);
const float tau=6.28318530718;
float sat(float a){return clamp(a,0.,1.);}
float hash2(vec2 p){
 vec3 x=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 x+=dot(x,x.yzx+33.33);
 return fract((x.x+x.y)*x.z);
}
float noise2(vec2 p){
 vec2 b=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash2(b),hash2(b+vec2(1.,0.)),f.x),
            mix(hash2(b+vec2(0.,1.)),hash2(b+1.),f.x),f.y);
}
vec2 screenUV(){return gl_FragCoord.xy/vec2(textureSize(baseZ,0));}
void clipCity(){
 float z=texelFetch(baseZ,ivec2(gl_FragCoord.xy),0).r;
 if(gl_FragCoord.z>z+0.00000014)discard;
}
vec3 skyLight(vec3 d){
 vec2 q=vec2(.5-atan(d.y,d.x)*.15915494,asin(clamp(d.z,0.,1.))*.63661977);
 vec3 sky=texture2D(t11,q).rgb;
 sky=mix(vec3(.51,.435,.34),sky,smoothstep(-.13,.15,d.z));
 return sky*mix(vec3(1.),vec3(1.12,.85,.65),step(2.5,sunMode));
}
float shade(vec3 n){
 float l=max(0.,dot(n,sunDir)),s=visibility(W,n,l);
 if(localOn>.5){float w;float vis=nearVisibility(W,n,l,w);s=mix(s,vis,w);}
 return s;
}
vec3 lightColor(){return mix(vec3(1.,.97,.91),vec3(1.,.79,.57),step(2.5,sunMode));}
vec3 behind(vec2 offset){
 vec2 s=screenUV()+offset;
 if(texture2D(baseZ,s).r+.000004<gl_FragCoord.z)s=screenUV();
 vec4 b=texture2D(back,s);
 return b.rgb+(1.-b.a)*vec3(.69,.8,.91);
}
`;
const worldVS=`
 varying vec3 W;
 void main(){W=position+vec3(-119.,-31.,0.);gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);}
`;
// A pair of travelling wave trains from each nearby impact. The far arcs
// fade before a sector boundary, so loop cost stays independent of spout count.
const poolFS=common+`
void main(){
 clipCity();
 vec2 p=W.xy-centre;
 float rad=length(p),t=seconds;
 vec2 outward=p/max(rad,.001);
 vec3 v=normalize(cameraPosition-W);
 float dist=distance(cameraPosition,W);
 float fine=1.-smoothstep(25.,75.,dist);
 float px=max(length(dFdx(p)),length(dFdy(p)));
 float detail=1.-smoothstep(.024,.143,px);
 float visible=shade(vec3(0.,0.,1.));
 float a=atan(p.y,p.x)*1.909859317;
 float j=floor(a+.5);
 float foam=0.,whitewater=0.,crest=0.;
 vec2 slope=vec2(0.);
 vec2 warped=p+vec2(.082*sin(3.2*p.y-1.41*t),.068*cos(4.3*p.x+1.26*t));
 float swell=noise2(warped*2.3+vec2(.42,-.63)*t);
 float wind=noise2(warped.yx*4.1+vec2(-.69,.58)*t);
 float pattern=(swell-.5)*1.15+(wind-.5)*.7;
 for(int k=-1;k<=1;k++){
  float theta=(j+float(k))*.523598776;
  vec2 dir=vec2(cos(theta),sin(theta));
  float seed=dot(dir,vec2(11.4,19.1));
  vec2 rel=p-dir*5.64;
  float r=max(length(rel),.0001);
  float env=exp(-1.09*r)*(1.-smoothstep(2.1,3.9,r));
  float phase=22.6*r-10.6*t+seed+.45*sin(7.*r-3.2*t+seed)+.75*pattern;
  float wave=sin(phase)+.43*sin(phase*1.59+1.7*wind);
  slope+=rel/r*wave*env*(.128+.082*detail);
  crest+=env*cos(phase);
  if(k==0){
   float churn=noise2(14.*rel+vec2(-2.6*t,3.1*t)+swell);
   float froth=noise2(rel*34.+vec2(2.7,4.5)*t+wind);
   float wetR=r+.094*(swell-.5)+.063*(churn-.5);
   float lip=exp(-abs(wetR-.118)*22.);
   float speck=smoothstep(.48,.79,froth*.6+churn*.4);
   foam=clamp((1.-smoothstep(.01,.23,wetR))*(.46+.65*churn)
       +lip*.26+exp(-r*4.5)*(speck*1.22+.14*wave),0.,.93);
   whitewater=exp(-r*2.9)*(.77+.23*wind);
  }
 }
 float ph=dot(warped,vec2(7.1,3.8))-2.77*t+2.*swell;
 float ph2=dot(warped,vec2(-5.3,11.2))-3.8*t+wind*2.2;
 float ph3=dot(p,vec2(19.2,-6.3))+3.6*t+3.*swell;
 slope+=vec2(.032,.017)*cos(ph)+vec2(-.021,.043)*sin(ph2)
        +detail*(vec2(.035,-.012)*sin(ph3)+.093*vec2(swell-.5,wind-.5));
 slope*=.53+.47*detail;
 vec3 n=normalize(vec3(slope,1.));
 vec3 ray=reflect(-v,n);
 float edge=min(rad-4.686,7.258-rad);
 float shallow=1.-smoothstep(-.01,.56,edge);
 vec2 bedP=p+slope*.51;
 float rock=noise2(bedP*2.1)+.36*noise2(bedP*6.2)-.67;
 float l1=sin(dot(bedP,vec2(7.8,4.5))+1.14*t+2.8*wind);
 float l2=sin(dot(bedP,vec2(-5.6,8.7))-1.82*t+2.1*swell);
 float caustic=pow(max(0.,1.-abs(.59*l1+.41*l2)),5.)*detail;
 vec3 bottom=mix(vec3(.032,.098,.106),vec3(.132,.179,.153),.68*shallow+.17*swell);
 bottom*=.93+.17*rock+.17*pattern+.067*crest;
 bottom+=vec3(.033,.039,.031)*caustic*visible*(.38+.84*swell);
 bottom*=.56+.57*visible;
 vec3 water=grade(bottom*exposure);
 float incidence=sat(dot(n,v));
 float fres=.081+.79*pow(1.-incidence,4.);
 vec3 refl=skyLight(ray);
 vec2 dir=normalize(ray.xy+vec2(.00001));
 float approach=-dot(p,dir);
 float miss=length(p+dir*max(0.,approach));
 float height=max(0.,approach-sqrt(max(0.,18.6-miss*miss)))*max(ray.z,0.)/max(.02,length(ray.xy));
 float block=(1.-smoothstep(4.18,4.44,miss))*(1.-smoothstep(3.6,5.2,height));
 float alcove=smoothstep(.06,.24,cos(12.*atan(p.y+dir.y*1.25,p.x+dir.x*1.25)+slope.x*6.))*smoothstep(.47,.89,height)*(1.-smoothstep(2.6,3.1,height));
 vec3 warm=mix(vec3(.60,.496,.396),vec3(.095,.174,.144),alcove*.94);
 refl=mix(refl,warm,block);
 float sun=pow(sat(dot(ray,sunDir)),320.);
 float flashes=pow(sat(.5+.5*sin(ph2+ph3+pattern*5.)),5.)*smoothstep(.06,.23,length(slope));
 water=mix(water,refl*sqrt(exposure),fres);
 water+=vec3(.018,.022,.023)*crest+lightColor()*(.54*sun+.24*flashes*fine)*visible;
 water*=.80+.20*smoothstep(-.033,.115,edge);
 water+=vec3(.044,.088,.092)*whitewater;
 water=mix(water,vec3(.85,.928,.939)*(.82+.18*visible)*lightColor()*sqrt(exposure),foam);
 gl_FragColor=vec4(water,1.);
}
`;
// The film follows the stone profile, with no free-standing rods. Angular
// coordinates wrap at each octave. Long wet tracks carry faster wavelets.
const coneFS=common+`
float band(vec2 p,float turns){
 vec2 b=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 vec2 col=mod(b.xx+vec2(0.,1.),turns);
 return mix(mix(hash2(vec2(col.x,b.y)),hash2(vec2(col.y,b.y)),f.x),
            mix(hash2(vec2(col.x,b.y+1.)),hash2(vec2(col.y,b.y+1.)),f.x),f.y);
}
void main(){
 clipCity();
 vec2 p=W.xy-centre;
 vec2 radial=normalize(p);
 float z=W.z;
 float d=max(.0,14.16-z);
 float a=atan(radial.y,radial.x)/tau+.5;
 float t=seconds;
 float h=sqrt(.68+d)-.8246;
 float travel=1.52*h-t;
 float bend=band(vec2(a*17.,d*.64-.36*t),17.)-.5;
 float s=a+.0034*bend+.0015*sin(d*1.79+radial.y*6.-t);
 float streams=band(vec2(43.*s,d*.29-.18*t),43.);
 float runoff=band(vec2(105.*s,travel*1.68),105.);
 float folds=band(vec2(81.*s+.17*runoff,travel*3.35+.72*streams),81.);
 float lace=band(vec2(187.*s,travel*7.4+.56*folds),187.);
 float ridges=band(vec2(317.*s+.28*folds,travel*12.65),317.);
 float closeup=1.-smoothstep(10.,28.,distance(cameraPosition,W));
 float filigree=band(vec2(462.*s+.025*ridges+.35*bend,travel*18.4),462.);
 float fineWave=band(vec2(232.*s+.33*runoff,travel*29.+1.45*lace),232.);
 float widthFade=1.-smoothstep(.35,1.2,fwidth(s)*317.);
 float micro=mix(0.,filigree-.5,widthFade*(.54+.46*closeup));
 float ripple=mix(0.,fineWave-.5,widthFade);

 float vr=clamp(.52*streams+.32*runoff+.29*folds-.07,0.,1.);
 float top=1.-smoothstep(.01,2.6,d);
 float foot=1.-smoothstep(4.08,4.53,z);
 float film=smoothstep(.17,.71,vr+.21*top+.10*foot);
 float tiny=1.-smoothstep(30.,74.,distance(cameraPosition,W));
 float rip=sin(travel*17.+7.6*runoff+folds*4.+radial.y*8.);
 float thread=smoothstep(.53,.85,.42*lace+.35*ridges+.23*runoff+.30*micro);
 float rib=sin(s*tau*89.+.93*folds+2.7*runoff+.72*bend);
 float facingZ=mix(.252,.73,foot);
 vec3 wallNormal=normalize(vec3(radial,facingZ));
 vec3 side=vec3(-radial.y,radial.x,0.);
 vec3 up=cross(wallNormal,side);
 float lean=(folds-.5)*.64+(lace-.5)*.51+.115*rib+tiny*(ridges-.5)*.49+.60*micro;
 float slope=.117*rip+.40*(runoff-.5)+.28*(lace-.5)+.38*ripple;
 vec3 n=normalize(wallNormal+side*lean+up*slope);
 vec3 v=normalize(cameraPosition-W);
 vec3 r=reflect(-v,n);
 float vis=shade(wallNormal);
 float grazing=pow(1.-sat(dot(n,v)),3.);
 float lit=.74+.26*vis;
 vec3 sky=skyLight(r);
 float sh=smoothstep(-.035,.24,r.z);
 float sparkle=pow(sat(dot(r,sunDir)),94.)*vis;
 float slip=smoothstep(.55,.89,folds*.46+lace*.23+runoff*.24+.12*rip);
 float caustic=smoothstep(.59,.86,.5*filigree+.32*fineWave+.18*lace);
 float flash=thread*(.30+.70*sh)+slip*.53+widthFade*(.52*caustic+.17*ripple);
 vec3 bed=behind((side.xy*lean+vec2(slope*.62))*min(.007,.073/max(1.,length(cameraPosition-W))));
 vec3 wetStone=bed*vec3(.68,.78,.82);
 vec3 water=mix(wetStone,sky*lit*sqrt(exposure),.12+.27*sh+.34*grazing);
 water+=lightColor()*lit*(.35*flash+.11*thread+.069*max(0.,rip)+1.16*sparkle);
 float wet=.18+.53*film+.21*thread+.12*slip+.06*top;
 float rim=1.-smoothstep(.0,.115,abs(z-4.32));
 water+=vec3(.136,.155,.16)*rim*(.4+lace);
 float ends=smoothstep(4.016,4.20,z)*(1.-smoothstep(14.085,14.146,z));
 gl_FragColor=vec4(water,ends*sat(wet)*(.62+.38*tiny));
}
`;
const jetBase=`
uniform float seconds;
varying vec3 W;
const float tau=6.28318530718;
vec3 axisFor(vec2 u,float f,float seed){
 float beat=seconds-.606*f;
 float x=4.484+1.165*f+.021*f*f*sin(6.44*beat+seed);
 float z=1.936-.112*f-1.71*f*f;
 float drift=(sin(8.3*beat+seed)+.47*cos(12.6*beat+.44*seed))*.017*f;
 return vec3(u*x+vec2(-u.y,u.x)*drift,z+.012*f*sin(9.7*beat+1.7*seed));
}
`;
const jetVS=jetBase+`
varying vec3 N,sideJet;
varying vec2 parcel;
void main(){
 float f=position.x,phi=position.y,k=position.z;
 float a=k*tau/12.,seed=k*7.395;
 vec2 u=vec2(cos(a),sin(a));
 vec3 side=vec3(-u.y,u.x,0.);
 vec3 above=normalize(vec3(u*(.112+3.42*f),1.165));
 float s=seconds-.606*f;
 float flow=23.2*s+seed;
 float swell=.083*sin(flow)+.073*sin(1.74*flow+.83*sin(2.*phi-flow))+.058*sin(flow*2.54+phi);
 float body=.068*pow(1.+9.3*f*f,-.25);
 float rad=body*(1.+swell*smoothstep(.0,.64,f)+.18*f*f*cos(3.7*flow+phi*2.)+.042*f);
 N=side*cos(phi)+above*sin(phi);
 W=axisFor(u,f,seed)+N*rad+vec3(-119.,-31.,0.);
 sideJet=side;parcel=vec2(f,seed);
 gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
}
`;
const jetFS=common+`
varying vec3 N,sideJet;
varying vec2 parcel;
void main(){
 clipCity();
 float f=parcel.x,seed=parcel.y;
 vec3 v=normalize(cameraPosition-W),axis=normalize(N);
 vec2 radial=vec2(sideJet.y,-sideJet.x);
 vec3 above=normalize(vec3(radial*(.112+3.42*f),1.165));
 float time=seconds-.606*f;
 float u=dot(axis,sideJet),w=dot(axis,above);
 float stroke=time*12.6+seed;
 float glass=noise2(vec2(u*1.44+w*2.+seed,stroke));
 float streak=noise2(vec2(u*3.-w*2.3+seed,stroke*1.87+glass));
 float bubble=noise2(vec2(u*6.+seed+w*5.,stroke*4.2+streak*.72));
 float wave=sin(3.52*stroke+3.*glass+u*2.);
 float tail=smoothstep(.26,.98,f);
 vec3 n=normalize(axis+(.18+.29*f)*(sideJet*(streak-.5)+above*(glass-.5)+vec3(radial,.33)*(.58*wave+.60*(bubble-.5))));
 vec3 r=reflect(-v,n);
 float edge=pow(1.-sat(dot(n,v)),2.);
 float sky=smoothstep(-.12,.28,r.z);
 float lit=.74+.26*shade(normalize(vec3(radial,.33)));
 float bright=smoothstep(.40,.84,.43*glass+.37*streak+.20*bubble+.135*wave);
 float foam=smoothstep(.51,.86,.59*bubble+.41*streak)*(.28+.72*tail);
 float shine=pow(sat(dot(sunDir,r)),62.);
 vec3 bg=behind((n.xy+vec2(wave*.3,.4*glass))*.008);
 bg=mix(bg,vec3(.30,.45,.48),tail*.53);
 vec3 water=mix(bg*vec3(.67,.81,.85),skyLight(r)*lit*sqrt(exposure),.145+.224*sky+.32*edge);
 water+=vec3(.115,.137,.14)*(.26+.52*tail)+vec3(.87,.96,1.)*(.31*bright+.22*foam+.18*edge);
 water+=lightColor()*(1.48*shine+.14*smoothstep(.57,.84,bubble))*lit;
 gl_FragColor=vec4(water,clamp(.83-.24*tail+.28*bright+.27*edge,.0,1.));
}
`;
// Secondary drops travel away from the stream. Rebound spray has a
// gravity-driven rise and fall and resets only while its opacity is zero.
const dropsVS=jetBase+`
attribute vec4 seeds;
varying vec2 disc;
varying float strength;
void main(){
 vec2 u=vec2(cos(position.z),sin(position.z));
 vec2 side=vec2(-u.y,u.x);
 float k=position.z*12./tau;
 float seed=k*7.395;
 float h=seeds.x,a=seeds.y,b=seeds.z,c=seeds.w;
 float size=.0055+.011*b;
 disc=position.xy;
 vec3 v;
 vec2 stretch=vec2(1.);
 if(h<.0){
  float dt=.17+.26*a;
  float life=fract(seconds/dt+c);
  float age=life*dt;
  float r=(.021+.076*b)+age*(.19+.65*b);
  vec2 dir=vec2(cos(h),sin(h));
  v=vec3(u*5.639+dir*r+side*(.021*sin(seed+6.4*seconds)),.17+4.905*age*(dt-age));
  strength=(.53+.45*c)*smoothstep(.0,.13,life)*(1.-smoothstep(.82,1.,life));
  stretch.y=1.+1.48*abs(2.*life-1.);
 }else{
  float life=fract(seconds/(.606*(.66-.27*a))+c);
  float f=mix(.34+.27*a,1.,life);
  v=axisFor(u,f,seed);
  v.xy+=(side*cos(h)+u*sin(h))*(.034+life*(.018+.12*b));
  v.z+=.022*sin(h)*life;
  strength=(.58+.37*b)*smoothstep(0.,.19,life)*(1.-smoothstep(.87,1.,life));
  stretch.y=1.+2.05*f;size*=.81;
 }
 W=vec3(-119.,-31.,0.)+v;
 vec4 eye=viewMatrix*vec4(W,1.);
 float radius=max(size,-eye.z*.00046);
 strength*=min(1.,size/radius);
 eye.xy+=disc*radius*stretch;
 gl_Position=projectionMatrix*eye;
}
`;
const dropsFS=common+`
varying vec2 disc;
varying float strength;
void main(){
 clipCity();
 float r=length(disc);
 float alpha=(1.-smoothstep(.53,1.,r))*strength;
 float l=1.-smoothstep(.03,.80,length(disc-vec2(-.16,.27)));
 gl_FragColor=vec4(mix(vec3(.54,.71,.76),vec3(1.),.4+.6*l)*lightColor()*sqrt(exposure),alpha);
}
`;
function strip(){
 const points=[],idx=[],seeds=[];
 function grid(rows,cols,point){
  let base=points.length/3;
  for(let y=0;y<=rows;y++)for(let x=0;x<=cols;x++){
   points.push(...point(y,x));
   if(y<rows&&x<cols){let i=base+y*(cols+1)+x,j=i+cols+1;idx.push(i,i+1,j,j,i+1,j+1)}
  }
 }
 function finish(){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  if(seeds.length)g.setAttribute('seeds',new T.Float32BufferAttribute(seeds,4));
  g.setIndex(idx);return g;
 }
 return {grid,finish,seeds}
}
export function plazaKit(U,P,post,quadVS){
 const group=new T.Scene();
 const target=new T.WebGLRenderTarget(2,2,{depthBuffer:false});
 const time={value:0};
 const shared={...U,seconds:time,back:P.source,baseZ:P.zbuf};
 const overlay=new T.ShaderMaterial({uniforms:{...P,plazaLayer:{value:target.texture}},
  vertexShader:quadVS,fragmentShader:'uniform sampler2D plazaLayer;\n'+post.replace('vec2 q=vUv-.5;',`
   vec4 flowing=texture2D(plazaLayer,vUv);
   rgb=flowing.rgb+rgb*(1.-flowing.a);
   vec2 q=vUv-.5;`),depthTest:false,depthWrite:false});
 const meshes=[];
 function put(geo,vs,fs){
  const mat=new T.ShaderMaterial({uniforms:shared,vertexShader:vs,fragmentShader:fs,depthTest:false,depthWrite:false,transparent:true});
  const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;mesh.renderOrder=meshes.length;
  group.add(mesh);meshes.push(mesh);
  return mesh;
 }
 const tau=2*Math.PI;
 const pool=new T.RingGeometry(4.595,7.32,160);
 pool.translate(0,0,.176);put(pool,worldVS,poolFS);
 const film=strip();
 // Measured mouldings and 88-sided stone shell. Leave a 12 mm film
 // clearance, including over the lower bevel, to avoid z-fighting.
 const profile=[[3.521,4.025],[3.495,4.312],[3.329,4.495],[.906,14.098],[.933,14.144]];
 film.grid(profile.length-1,88,(i,j)=>{
  const [r,z]=profile[i],a=tau*j/88;
  return [r*Math.cos(a),r*Math.sin(a),z];
 });
 const cone=put(film.finish(),worldVS,coneFS);
 const arcs=strip(),drops=strip();
 let seed=370;
 function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 for(let k=0;k<12;k++){
  arcs.grid(76,12,(i,j)=>[i/76,tau*j/12,k]);
  for(let l=0;l<96;l++){
   const params=[(.0001+tau*rand())*(l<64?-1:1),rand(),rand(),rand()];
   drops.grid(1,1,(i,j)=>{drops.seeds.push(...params);return [2*j-1,2*i-1,k*tau/12]});
  }
 }
 put(arcs.finish(),jetVS,jetFS);
 const spray=put(drops.finish(),dropsVS,dropsFS);
 const boxTop=new T.Box3(new T.Vector3(-122.6,-34.6,4.),new T.Vector3(-115.4,-27.4,14.2));
 const boxBase=new T.Box3(new T.Vector3(-126.36,-38.36,.1),new T.Vector3(-111.64,-23.64,2.12));
 return {overlay,visible(fr,cam){
    cone.visible=fr.intersectsBox(boxTop);
    const low=fr.intersectsBox(boxBase);
    meshes[0].visible=meshes[2].visible=low;
    spray.visible=low&&Math.hypot(cam.position.x+119,cam.position.y+31,cam.position.z-1)<65;
    return low||cone.visible;
   },render(R,cam,t){
    time.value=t;
    target.setSize(P.size.value.x,P.size.value.y);
    R.setRenderTarget(target);R.render(group,cam);R.setRenderTarget(null);
   },release(){if(target.width>2)target.setSize(2,2)}
 };
}

