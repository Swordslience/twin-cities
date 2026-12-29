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
 float travel=1.32*h-t;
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
 vec3 wetStone=bed*vec3(.65,.745,.801);
 vec3 water=mix(wetStone,sky*lit*sqrt(exposure),.072+.14*sh+.30*grazing);
 water+=lightColor()*lit*(.066*flash+.023*thread+.012*max(0.,rip)+.58*sparkle);
 float wet=.26+.085*film+.035*thread+.03*slip+.03*top;
 float rim=1.-smoothstep(.0,.115,abs(z-4.32));
 water+=vec3(.136,.155,.16)*rim*(.4+lace);
 float ends=smoothstep(4.016,4.20,z)*(1.-smoothstep(14.085,14.146,z));
 gl_FragColor=vec4(water,ends*sat(wet)*(.62+.38*tiny));
}
`;
// The upper flow has independent geometry. Runoff accelerates to the
// surface of the stone. Pressure is sampled at the time of release.
const spillPhysics=`
uniform float seconds;
varying vec3 W;
const float z0=14.278;
const float g=9.81;
const float r0=.982;
float stoneRadius(float z){
 float shaft=.893+.25223*(14.098-z);
 float bead=3.316+.919*(4.492-z);
 float bottom=3.481+.087*(4.312-z);
 return z>4.492?shaft:z>4.312?bead:bottom;
}
float release(float age,float seed){
 float e=seconds-age;
 return .52*sin(7.5*e+seed)+.30*sin(12.6*e+seed*3.1)+.18*sin(24.*e-seed*2.63);
}
`;
const waterfallVS=spillPhysics+`
attribute vec4 seeds;
varying vec3 nStream;
varying vec3 eSide;
varying vec4 flowInfo;
varying float freeGap;
void main(){
 float a=position.x,phase=position.y;
 float speed=seeds.x,pressure=seeds.y,seed=seeds.z,branch=floor(seeds.w);
 float endT=(sqrt(.36+2.*g*10.197)-.60)/g;
 float age=position.z*endT;
 float t0=seconds-age;
 float drop=.60*age+.5*g*age*age;
 float z=z0-drop;
 float wave=release(age,seed);
 float crest=sin(29.*t0+seed+1.2*wave);
 float arc=speed*(1.+.097*wave)+.015*crest;
 float rr=r0+arc*age;
 float gap=rr-stoneRadius(z);
 float nearWall=1.-smoothstep(-.075,.068,gap);
 float landed=smoothstep(.0,.14,-gap);
 float slide=landed*max(.0,-gap)*.44;
 float localTime=t0-slide;
 float gather=sin(13.*localTime+seed*4.1)+.57*sin(18.4*localTime+seed);

 float width=pressure*(.95+.24*wave+.16*crest)*(1.+landed*.17*gather);
 float depth=fract(seeds.w)*(1.+.19*wave+.17*crest);
 float sway=(wave*.008+.013*sin(seed+5.3*age)+.012*gather)*smoothstep(.0,.5,age);
 a+=sway+branch*age*.035*sin(seed*.21+3.8*age);
 vec2 dir=vec2(cos(a),sin(a));
 vec3 side=vec3(-dir.y,dir.x,0.);
 float slope=mix(arc/(.60+g*age),z<4.49?.62:.252,nearWall);
 vec3 norm=normalize(vec3(dir,slope));
 float shell=stoneRadius(z)+.022+.011*wave+.009*gather;
 float radius=.5*(rr+shell+sqrt((rr-shell)*(rr-shell)+.0032));
 float l=-sin(phase),h=cos(phase);
 float corrugation=sin(49.*localTime+seed+3.7*l+1.4*wave);
 float split=sin(24.*localTime+seed+3.1*wave);
 float spread=smoothstep(.025,.58,age);
 float swell=.23*split+.14*corrugation+.23*gather;
 width*=1.+spread*clamp(swell,-.55,.72);
 depth*=1.+.31*spread*corrugation;

 
 vec3 centre=vec3(dir*radius,z);
 centre+=norm*(.005*gather+wave*.006)*smoothstep(0.,.42,age);
 centre+=side*spread*(.012*crest+.01*split+.014*gather)*(.7+landed);
 vec3 pos=centre+side*l*width+norm*(depth*h+.005*corrugation*spread);
 W=pos+vec3(-119.,-31.,0.);
 nStream=normalize(side*l*(depth/max(width,.0001))+norm*h);
 eSide=side;
 flowInfo=vec4(localTime,seed,l,branch);
 freeGap=gap;
 gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
}
`;
const waterfallFS=common+`
varying vec3 nStream;
varying vec3 eSide;
varying vec4 flowInfo;
varying float freeGap;
void main(){
 clipCity();
 float t=flowInfo.x,s=flowInfo.y,x=flowInfo.z,branch=flowInfo.w;
 vec3 view=normalize(cameraPosition-W);
 vec2 dir=normalize(W.xy-centre);
 vec3 norm=normalize(nStream),along=normalize(cross(norm,eSide)+vec3(.000001));
 float k=noise2(vec2(8.2*t+s,x*.92+5.4*s));
 float lane=noise2(vec2(15.6*t+3.1*s,x*2.8+.81*k));
 float fleck=noise2(vec2(33.4*t+lane+.63*x,5.3*x+s));
 float roll=sin(31.*t+1.7*x+3.9*k+s);
 float stria=sin(13.4*x+2.73*lane+.92*roll);
 float laminar=1.-smoothstep(12.,14.22,W.z);
 float hit=exp(-abs(freeGap)*14.);
 float wet=1.-smoothstep(-.3,.12,freeGap);
 float solid=1.-smoothstep(14.215,14.292,W.z);
 float small=1.-smoothstep(25.,63.,distance(cameraPosition,W));
 float fold=(.23*stria+.54*(lane-.5)+.36*(k-.5))*(.58+.42*laminar);
 float turbulent=(.135*roll+.31*(fleck-.5)+.38*(lane-.5))*(.71+.31*hit);
 float swell=noise2(vec2(17.3*t+.9*k+s*3.9,x*1.38+.8*lane));
 float crimp=noise2(vec2(54.*t+s+1.3*lane,7.8*x+1.55*swell));
 float eddy=crimp-.5;
 vec3 n=normalize(norm+eSide*(fold+.38*eddy)+along*(turbulent+.46*eddy+.26*(swell-.5))*(1.+.61*laminar));
 vec3 r=reflect(-view,n);
 float fres=pow(1.-abs(clamp(dot(n,view),-1.,1.)),3.);
 float ray=pow(max(0.,dot(r,sunDir)),155.);
 float R=smoothstep(-.22,.32,r.z);
 float vis=shade(normalize(vec3(dir,.38)));
 vec2 offset=(eSide.xy*(fold+.29*x)+vec2(turbulent,-turbulent)*.68+n.xy*.20);
 vec3 src=behind(offset*min(.019,.13/max(1.,distance(cameraPosition,W))));
 vec3 reflection=skyLight(r);
 vec3 through=mix(src*vec3(.71,.807,.821),vec3(.32,.38,.395)*sqrt(exposure),.21+.13*(1.-R));
 vec3 light=through*(.68+.32*vis);
 float rim=smoothstep(.62,.992,abs(x));
 float gloss=.084+.35*R+.24*fres+.11*rim;
 light=mix(light,reflection*sqrt(exposure),gloss);
 float bright=smoothstep(.525,.965,lane*.42+fleck*.36+k*.22+.095*roll+.068*stria+.22*eddy);
 float froth=hit*smoothstep(.37,.87,fleck+.18*roll);
 light+=lightColor()*(.065*rim+.35*bright+.158*froth+1.24*ray*vis)*(.72+.28*small);
 float fractured=clamp(.11+.78*k+.78*lane+.46*roll+.53*(swell-.5),.0,1.);
 float thin=mix(.98,.21+.76*fractured,laminar);
 float opacity=mix(.74,.53,wet)*mix(thin,fractured,branch*.8);
 opacity+=.082*rim+.36*bright+.15*hit;
 opacity*=smoothstep(4.08,4.38,W.z)*solid;
 float gaps=smoothstep(.17,.56,.47*lane+.41*k+.26*fleck+.15*roll);
 opacity*=mix(1.,gaps,laminar*(1.-.62*wet)*(.45+.54*branch));
 opacity*=mix(1.,.22+.89*smoothstep(.18,.55,swell+.18*eddy),laminar*(.50+.48*branch));
 opacity*=1.-wet*(.16+.23*branch);
 light+=vec3(.20,.235,.237)*wet*bright;
 light+=vec3(.24,.26,.27)*smoothstep(.52,.85,.28*crimp+.28*lane+.44*swell)*(.32+.46*laminar+.21*hit);
 light+=vec3(.50,.57,.59)*wet*exp(-abs(W.z-4.31)*4.7)*smoothstep(.32,.83,.46*fleck+.54*crimp);
 light+=vec3(.14,.19,.20)*wet*exp(-abs(W.z-4.34)*7.)*fleck;
 gl_FragColor=vec4(light,clamp(opacity,.0,.94));
}
`;
const mistVS=spillPhysics+`
 attribute vec4 seeds;
 varying vec2 disc;
 varying float strength;
 void main(){
  float angle=position.z,rnd=seeds.x,speed=seeds.y,k=seeds.z,b=seeds.w;
  float life=fract(seconds/(1.425+.13*rnd)+k);
  float age=life*(1.425+.13*rnd);
  float fall=.60*age+4.905*age*age;
  float z=z0-fall;
  float v=speed*(1.+.083*release(age,b));
  float rad=r0+v*age;
  float gap=rad-stoneRadius(z);
  float r=.0045+.009*rnd*rnd;
  float h=smoothstep(.0,.23,age)*(1.-smoothstep(1.30,1.48,age));
  float alpha=h*smoothstep(.005,.072,gap);
  float axisZ=.60+g*age;
  float swing=(rnd-.5)*age*.15+.018*sin(b+age*1.2);
  if(speed<.0){
   float span=.131+.182*rnd;
   age=fract(seconds/span+k)*span;
   float centerH=speed< -2.?4.11:14.278-(.60*(-speed)+4.905*speed*speed);
   z=centerH+4.905*age*(span-age)-age*.36;
   rad=stoneRadius(centerH)+.026+(.20+.68*k)*age;
   swing=.08*age*sin(b*20.);
   axisZ=.36-4.905*(span-2.*age);
   v=.2+.68*k;
   r=.006+.009*rnd;
   alpha=sin(3.14159*age/span)*.87;
  }
  angle+=swing;
  vec2 dir=vec2(cos(angle),sin(angle));
  W=vec3(dir*rad,z)+vec3(-119.,-31.,0.);
  disc=position.xy;
  vec4 eye=viewMatrix*vec4(W,1.);
  vec2 vel=(mat3(viewMatrix)*vec3(dir*v,-axisZ)).xy;
  float speedPx=length(vel);
  vec2 t=vel/max(speedPx,.0001);
  float size=max(r,-eye.z*.00051);
  strength=alpha*min(1.,r/size)*(.52+.34*k);
  eye.xy+=vec2(t.y,-t.x)*disc.x*size+t*disc.y*(size+min(.034,speedPx*.0032));
  gl_Position=projectionMatrix*eye;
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
 // Blender cross sections, resampled along the travel time of each stream.
 const rivulets=strip(),mist=strip();
 let state=373139232;
 function pick(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
 function particle(angle,speed){
  const data=[pick(),speed,pick(),pick()*71.];
  mist.grid(1,1,(i,j)=>{mist.seeds.push(...data);return [j*2-1,i*2-1,angle]});
 }
 const spillProfiles=[[0.593055,4.00274,0,[-404,11168,3600,-466,9957,3398,-510,8879,3217,-494,7881,3054,-386,7079,2907,-174,6591,2774,129,6446,2652,485,8451,2093,838,12473,1170,1127,12547,1125,1306,12215,1083,1351,11537,1044,1277,10768,1007,1132,10218,974,995,10084,942,959,10351,912,1110,10803,885]],[0.60599,4.31274,1,[-9372,5020,2396,-9450,4490,2261,-9515,3910,2141,-9531,3352,2033,-9475,2948,1935,-9349,2789,1846,-9182,2866,1765,-9020,3830,1439,-8921,5901,823,-8937,6090,749,-9100,5776,721,-9409,5232,695,-9830,4709,671,-10294,4445,648,-10717,4543,627,-11010,4916,607,-11105,5336,589]],[1.388222,38.76067,0,[17842,6968,3600,17912,6036,3398,17964,5912,3217,17957,6154,3054,17866,6357,2907,17687,6246,2774,17444,5766,2652,17180,5076,2540,16955,4453,2438,16823,4143,2343,16821,4232,2256,16959,4609,2174,17207,5023,2099,17505,6313,1771,17767,9417,942,17905,8591,912,17842,7626,885]],[1.511331,39.07067,1,[10788,2520,2396,10865,2296,2261,10920,2106,2141,10921,1950,2033,10853,1844,1935,10727,1796,1846,10580,1798,1765,10462,1823,1691,10429,1838,1622,10525,1820,1560,10770,1766,1501,11148,1694,1447,11612,1634,1397,12088,1608,1350,12487,1903,1170,12731,3093,607,12765,3165,589]],[1.675288,39.42067,1,[24374,2383,2396,24450,2213,2261,24506,2141,2141,24521,2100,2033,24495,2049,1935,24455,1971,1846,24445,1876,1765,24519,1789,1691,24724,1734,1622,25086,1724,1560,25601,1748,1501,26232,1782,1447,26913,1798,1397,27563,1778,1350,28102,1727,1306,28471,1665,1265,28648,3013,589]],[1.199733,38.7108,0,[33804,9608,3600,33869,8425,3398,33911,7707,3217,33887,7240,3054,33772,6898,2907,33559,6613,2774,33268,6350,2652,32944,6107,2540,32644,5899,2438,32423,5743,2343,32324,5643,2256,32356,5586,2174,32497,8981,1313,32687,10221,974,32842,10082,942,32873,9904,912,32700,9720,885]],[1.09368,39.0208,1,[42118,4187,2396,42198,3775,2261,42262,3720,2141,42278,3792,2033,42229,3810,1935,42123,3672,1846,41995,3383,1765,41895,3042,1691,41880,2779,1622,41995,2688,1560,42262,2779,1501,42672,4452,1010,43179,5830,671,43710,5890,648,44178,5644,627,44500,5199,607,44620,4768,589]],[1.001919,75.15711,0,[49609,9571,3600,49613,7824,3398,49655,6786,3217,49709,6356,3054,49735,6358,2907,49687,6534,2774,49527,6620,2652,49242,6451,2540,48844,6026,2438,48373,5491,2343,47894,6619,1834,47477,9083,1044,47183,9304,1007,47048,9850,974,47071,10351,942,47207,10479,912,47376,10115,885]],[1.014378,75.46711,1,[41555,3632,2396,41609,2998,2261,41744,2680,2141,41929,2628,2033,42117,2739,1935,42268,2873,1846,42359,2907,1765,42390,2787,1691,42389,2547,1622,42412,2289,1560,42524,2649,1277,42789,3934,695,43252,4179,671,43924,4522,648,44777,4756,627,45746,4736,607,46735,4459,589]],[1.260485,7.1361,0,[65075,12776,3600,65138,11415,3398,65187,10132,3217,65180,8903,3054,65084,7903,2907,64887,7308,2774,64601,7163,2652,64265,7340,2540,63935,7596,2438,63670,7683,2343,63518,7472,2256,63503,7004,2174,63612,8135,1771,63795,11307,974,63975,11148,942,64060,11530,912,63961,12163,885]],[1.461617,7.4461,1,[55068,5078,2396,55139,4529,2261,55185,4066,2141,55168,3673,2033,55067,3386,1935,54881,3234,1846,54640,3206,1765,54390,3249,1691,54189,3288,1622,54090,3264,1560,54123,3158,1501,54290,3000,1447,54556,2850,1397,54854,2765,1350,55098,4203,898,55201,5290,607,55093,5454,589]],[0.888128,9.21814,0,[79732,7022,3600,79718,7007,3398,79653,6862,3217,79563,6344,3054,79489,5516,2907,79477,4646,2774,79562,4045,2652,79758,3901,2540,80050,4183,2438,80395,5743,2014,80729,9347,1083,80982,9383,1044,81094,8706,1007,81033,7627,974,80803,6670,942,80449,6286,912,80055,6622,885]],[0.86018,9.52814,1,[73208,2206,2396,73163,1818,2261,73060,1641,2141,72932,1658,2033,72824,1795,1935,72777,1940,1846,72812,1992,1765,72928,1907,1691,73093,1716,1622,73252,2047,1223,73340,2573,721,73293,2592,695,73069,2834,671,72659,3153,648,72094,3367,627,71443,3353,607,70801,3112,589]],[0.856769,51.87632,0,[98362,11986,3600,98426,10152,3398,98441,8487,3217,98382,7185,3054,98245,6462,2907,98051,6359,2774,97844,6689,2652,97677,7107,2540,97599,7279,2438,97644,9646,1816,97814,11961,1083,98080,10662,1044,98381,9756,1007,98636,9609,974,98761,10192,942,98692,11105,912,98394,11791,885]],[0.985891,52.18632,1,[89391,4261,2396,89461,3978,2261,89513,3914,2141,89530,3867,2033,89524,3725,1935,89528,3468,1846,89589,3159,1765,89758,2902,1691,90076,2778,1622,90556,2809,1560,91183,4083,1149,91907,5717,695,92656,5794,671,93349,5628,648,93916,5277,627,94311,4903,607,94534,4677,589]],[0.730864,52.53632,1,[107279,2550,2396,107295,2424,2261,107219,2376,2141,107051,2320,2033,106813,2217,1935,106550,2075,1846,106309,1933,1765,106134,1835,1691,106047,2387,1308,106042,3434,749,106081,3556,721,106099,3641,695,106021,3622,671,105774,3495,648,105309,3312,627,104612,3157,607,103715,3101,589]],[0.785811,1.56531,0,[114391,5729,3600,114466,4973,3398,114516,4298,3217,114513,3761,3054,114451,3444,2907,114350,3370,2774,114252,3474,2652,114209,3625,2540,114273,4070,2286,114480,6075,1368,114835,6258,1083,115311,5738,1044,115850,5358,1007,116371,5272,974,116791,5480,942,117040,5832,912,117081,6109,885]],[0.815517,1.87531,1,[109395,1619,2396,109435,1631,2261,109389,1741,2141,109243,1830,2033,109004,1817,1935,108704,1688,1846,108389,1492,1765,108113,1319,1691,107916,1244,1622,107816,2015,1036,107799,2668,721,107818,2935,695,107803,3059,671,107673,2964,648,107353,2696,627,106797,2391,607,105998,2204,589]],[1.396911,27.36481,0,[124435,11626,3600,124476,9215,3398,124466,7366,3217,124406,6306,3054,124317,6094,2907,124240,6510,2774,124226,7115,2652,124319,7452,2540,124542,7253,2438,124891,6553,2343,125331,5659,2256,125800,4977,2174,126220,4797,2099,126519,5941,1840,126644,10767,942,126577,11781,912,126348,12022,885]],[1.290081,27.67481,1,[133129,2571,2396,133160,2619,2261,133165,2684,2141,133153,2629,2033,133160,2422,1935,133230,2124,1846,133410,1855,1765,133732,1720,1691,134204,1760,1622,134803,1929,1560,135477,2118,1501,136156,2214,1447,136768,2333,1327,137253,3621,663,137581,3236,627,137766,2955,607,137861,2948,589]],[1.367705,19.19458,0,[148268,9366,3600,148329,8380,3398,148443,7654,3217,148569,7031,3054,148665,6495,2907,148698,6083,2774,148655,5827,2652,148552,5719,2540,148431,5703,2438,148352,5698,2343,148379,5637,2256,148565,5492,2174,148936,5292,2099,149482,6841,1609,150151,9247,942,150863,9196,912,151521,9293,885]],[1.35158,19.50458,1,[140281,2587,2396,140327,2214,2261,140349,2122,2141,140304,2212,2033,140154,2354,1935,139879,2422,1846,139481,2348,1765,138991,2147,1691,138460,1903,1622,137950,1726,1560,137519,1689,1501,137200,1794,1447,136997,1972,1397,136875,3058,986,136764,3980,627,136574,3770,607,136210,3405,589]],[1.2282,19.85458,1,[155960,2735,2396,156045,2538,2261,156146,2287,2141,156223,2014,2033,156247,1794,1935,156213,1690,1846,156141,1718,1765,156074,1832,1691,156070,1951,1622,156186,1995,1560,156461,1930,1501,156909,1782,1447,157504,2348,1017,158190,2828,648,158883,2845,627,159492,3038,607,159937,3290,589]],[0.764855,40.69649,0,[161506,7241,3600,161489,6379,3398,161423,5826,3217,161338,5446,3054,161275,5172,2907,161280,4964,2774,161385,4797,2652,161601,4658,2540,161909,5379,2164,162264,7896,1236,162601,8080,1083,162851,7946,1044,162957,7838,1007,162891,7749,974,162662,7670,942,162323,7592,912,161957,7514,885]],[0.884931,41.00649,1,[167997,2456,2396,167955,2470,2261,167871,2391,2141,167780,2182,2033,167727,1899,1935,167750,1648,1846,167870,1525,1765,168079,1565,1691,168346,1722,1622,168612,2363,1327,168812,3686,721,168884,3582,695,168792,3256,671,168531,2870,648,168137,2616,627,167683,2616,607,167264,2856,589]],[0.668824,41.35649,1,[155675,3411,2396,155612,3028,2261,155521,2818,2141,155443,2712,2033,155419,2658,1935,155476,2610,1846,155617,2543,1765,155819,2522,1661,156033,3683,1067,156198,4223,749,156253,4142,721,156155,4138,695,155890,4181,671,155483,4222,648,154995,4217,627,154513,4148,607,154134,4037,589]],[0.734167,44.13449,0,[174129,10797,3600,174172,9934,3398,174261,9179,3217,174361,8343,3054,174427,7483,2907,174421,6769,2774,174322,6352,2652,174135,6273,2540,173893,8409,1985,173653,12347,1125,173481,12461,1083,173439,12128,1044,173564,11426,1007,173862,10635,974,174298,10089,942,174801,9994,912,175275,10321,885]],[0.79003,44.44449,1,[165099,4619,2396,165162,4180,2261,165262,3854,2141,165357,3574,2033,165406,3336,1935,165381,3158,1846,165274,3053,1765,165107,3014,1691,164927,3271,1538,164795,5025,928,164772,5539,721,164906,5407,695,165213,5231,671,165674,5069,648,166231,4974,627,166798,4966,607,167276,5022,589]],[1.460208,57.73129,0,[193997,9554,3600,194076,8391,3398,194146,7660,3217,194169,7161,3054,194123,6792,2907,194012,6497,2774,193863,6249,2652,193725,6037,2540,193654,5862,2438,193702,5723,2343,193901,5619,2256,194248,5539,2174,194709,5471,2099,195215,5403,2028,195681,8140,1337,196018,9775,912,196160,9643,885]],[1.554956,58.04129,1,[185762,3582,2396,185840,3162,2261,185895,2741,2141,185900,2381,2033,185844,2166,1935,185745,2128,1846,185642,2232,1765,185587,2380,1691,185635,2467,1622,185822,2425,1560,186161,2261,1501,186629,2048,1447,187171,1884,1397,187709,1843,1350,188158,1933,1306,188442,3581,722,188521,4152,589]],[0.95869,18.63154,0,[206057,5152,3600,206081,4993,3398,206181,4827,3217,206330,4500,3054,206487,4028,2907,206606,3540,2774,206651,3195,2652,206609,3092,2540,206493,3217,2438,206346,3450,2343,206232,5528,1542,206221,6755,1044,206373,6386,1007,206721,5804,974,207264,5282,942,207954,5060,912,208711,5220,885]],[0.944459,18.94154,1,[211107,2152,2396,211159,2135,2261,211289,2074,2141,211462,1933,2033,211633,1739,1935,211762,1561,1846,211825,1463,1765,211826,1474,1691,211793,1569,1622,211783,1683,1560,211860,2782,962,212089,3191,695,212512,2980,671,213139,2718,648,213940,2532,627,214848,2511,607,215767,2656,589]],[1.240678,68.83856,0,[229092,11655,3600,229094,10333,3398,229135,9466,3217,229191,8801,3054,229222,8244,2907,229182,7778,2774,229033,7418,2652,228758,7174,2540,228368,7032,2438,227903,6950,2343,227425,6877,2256,227004,6774,2174,226704,9122,1621,226564,12017,974,226584,11732,942,226723,11542,912,226905,11469,885]],[1.329805,69.14856,1,[238890,4456,2396,238933,3669,2261,239046,3261,2141,239195,3167,2033,239336,3269,1935,239427,3408,1846,239442,3441,1765,239381,3305,1691,239271,3032,1622,239164,2734,1560,239128,2536,1501,239226,2513,1447,239506,2650,1397,239982,4522,872,240629,5566,627,241382,5552,607,242150,5250,589]],[1.19791,69.49856,1,[219149,2135,2396,219206,1793,2261,219301,1677,2141,219392,1741,2033,219437,1887,1935,219405,2001,1846,219286,1999,1765,219096,1865,1691,218880,1656,1622,218698,1470,1560,218613,1392,1501,218677,1451,1447,218912,2616,865,219304,3279,648,219802,3413,627,220321,3307,607,220765,3011,589]],[1.357189,20.13725,0,[238555,8659,3600,238628,7615,3398,238678,6924,3217,238667,6433,3054,238580,6073,2907,238423,5809,2774,238228,5616,2652,238047,5468,2540,237934,5345,2438,237938,5230,2343,238084,5118,2256,238363,5012,2174,238732,4919,2099,239118,6832,1526,239436,8919,942,239602,8854,912,239555,8798,885]],[1.45771,20.44725,1,[231046,2499,2396,231110,2380,2261,231124,2471,2141,231064,2594,2033,230926,2611,1935,230729,2469,1846,230516,2208,1765,230341,1936,1691,230253,1769,1622,230287,1768,1560,230447,1913,1501,230703,2108,1447,230995,2237,1397,231242,2222,1350,231362,3187,876,231286,3422,607,230982,3093,589]],[1.2471,20.79725,1,[245651,2383,2396,245708,2213,2261,245719,2124,2141,245670,2062,2033,245574,1997,1935,245463,1920,1846,245387,1840,1765,245397,1774,1691,245529,1737,1622,245798,1730,1560,246185,1744,1501,246640,1759,1447,247091,2353,1111,247455,3224,648,247665,3145,627,247677,3063,607,247493,3011,589]],[1.384757,76.46672,0,[261180,9011,3600,261246,7870,3398,261287,7361,3217,261263,7161,3054,261147,7023,2907,260937,6789,2774,260657,6418,2652,260350,5976,2540,260075,5587,2438,259888,5362,2343,259824,5337,2256,259892,5456,2174,260063,5599,2099,260276,6954,1744,260446,10284,942,260482,9826,912,260311,9313,885]],[1.590524,76.77672,1,[269348,2907,2396,269427,2626,2261,269490,2383,2141,269504,2182,2033,269455,2046,1935,269354,1989,1846,269237,1998,1765,269157,2037,1691,269167,2060,1622,269312,2038,1560,269611,1967,1501,270048,1872,1447,270576,1793,1397,271120,1760,1350,271592,1781,1306,271912,2656,924,272029,3517,589]],[0.917402,8.29235,0,[274132,5218,3600,274179,4561,3398,274168,4095,3217,274087,3777,3054,273950,3590,2907,273793,3506,2774,273665,3479,2652,273615,3455,2540,273680,3395,2438,273867,3623,2199,274156,5458,1263,274493,5662,1044,274803,5538,1007,275008,5526,974,275040,5593,942,274864,5669,912,274485,5685,885]],[0.966597,8.60235,1,[279013,2232,2396,279022,2068,2261,278929,1967,2141,278735,1893,2033,278467,1829,1935,278167,1770,1846,277886,1718,1765,277663,1680,1691,277519,1657,1622,277444,1647,1560,277398,2439,1062,277315,3047,695,277119,3023,671,276741,2985,648,276132,2940,627,275286,2903,607,274237,2883,589]],[1.331633,66.32214,0,[284800,5717,3600,284738,5350,3398,284622,4947,3217,284493,4447,3054,284394,3933,2907,284357,3537,2774,284394,3356,2652,284490,3398,2540,284602,3573,2438,284671,3738,2343,284632,3769,2256,284433,3620,2174,284048,3347,2099,283487,4834,1324,282802,5424,942,282074,5473,912,281401,5794,885]],[1.327553,66.63214,1,[279579,3055,2396,279529,2878,2261,279497,2650,2141,279526,2372,2033,279652,2109,1935,279898,1939,1846,280259,1903,1765,280706,1982,1691,281185,2107,1622,281637,2190,1560,282003,2173,1501,282250,2053,1447,282375,1882,1397,282412,2789,860,282432,3157,627,282526,3276,607,282786,3517,589]],[1.507239,66.98214,1,[289053,3225,2396,288991,2940,2261,288959,2684,2141,288999,2449,2033,289137,2266,1935,289380,2164,1846,289706,2146,1765,290074,2184,1691,290424,2228,1622,290701,2234,1559,290864,2180,1501,290902,2081,1447,290838,1976,1397,290730,1910,1350,290663,2288,1147,290727,3637,607,291001,3765,589]],[1.198763,59.88893,0,[305157,4885,3600,305105,4078,3398,304996,3681,3217,304866,3593,3054,304760,3674,2907,304716,3764,2774,304752,3739,2652,304859,3556,2540,305004,3266,2438,305127,2983,2343,305165,2819,2256,305056,2826,2174,304765,4827,1305,304292,5860,974,303674,6048,942,302986,5960,912,302324,5620,885]],[1.292007,60.19893,1,[309977,2181,2396,309896,1840,2261,309749,1748,2141,309577,1837,2033,309421,1994,1935,309309,2099,1846,309244,2070,1765,309202,1905,1691,309137,1677,1622,308986,1491,1560,308688,1431,1501,308200,1516,1447,307507,1809,1337,306634,3380,673,305641,3539,627,304616,3384,607,303656,3047,589]],[1.024899,76.71181,0,[-311142,9613,3600,-311066,8397,3397,-311011,7329,3217,-311011,6436,3054,-311084,5828,2907,-311220,5566,2774,-311387,5597,2652,-311533,5763,2540,-311602,5874,2438,-311549,5796,2343,-311349,6585,1989,-311013,9512,1044,-310586,8874,1007,-310141,8585,974,-309764,8717,942,-309538,9128,912,-309522,9540,885]],[1.104617,77.02181,1,[-303415,3860,2396,-303359,3396,2261,-303369,2996,2141,-303468,2685,2033,-303660,2504,1935,-303922,2460,1846,-304213,2515,1765,-304478,2594,1691,-304668,2621,1622,-304752,2557,1560,-304725,2416,1501,-304620,3246,1062,-304497,3982,671,-304438,3943,648,-304526,4069,627,-304825,4270,607,-305368,4420,589]],[1.15973,77.37181,1,[309808,3176,2396,309870,2896,2261,309899,2733,2141,309882,2618,2033,309833,2516,1935,309785,2416,1846,309787,2321,1765,309890,2244,1691,310131,2194,1622,310521,2174,1560,311040,2171,1501,311637,2475,1325,312238,4011,673,312764,3960,648,313145,3880,627,313342,3800,607,313359,3747,589]],[1.261582,74.33659,0,[-288421,6151,3600,-288465,5917,3398,-288448,5985,3217,-288364,5964,3054,-288229,5662,2907,-288080,5096,2774,-287967,4451,2652,-287938,3965,2540,-288026,3801,2438,-288235,3967,2343,-288538,4312,2256,-288879,4606,2174,-289184,5833,1779,-289373,8215,974,-289385,7414,942,-289189,6646,912,-288798,6273,885]],[1.226377,74.64659,1,[-294734,2828,2396,-294753,2589,2261,-294701,2439,2141,-294581,2329,2033,-294423,2236,1935,-294271,2153,1846,-294173,2082,1765,-294168,2030,1691,-294271,1998,1622,-294469,1982,1560,-294718,1973,1501,-294950,1962,1447,-295090,2838,1007,-295071,3560,648,-294851,3502,627,-294428,3455,607,-293846,3429,589]],[1.126885,10.32769,0,[-278529,9940,3600,-278594,8474,3398,-278643,8042,3217,-278634,8143,3054,-278536,8313,2907,-278339,8209,2774,-278058,7715,2652,-277734,6953,2540,-277422,6206,2438,-277181,5755,2343,-277058,5735,2256,-277072,7999,1756,-277206,12097,1007,-277408,12572,974,-277599,12381,942,-277685,11564,912,-277583,10496,885]],[1.246075,10.63769,1,[-287774,4412,2396,-287846,3943,2261,-287894,3571,2141,-287882,3270,2033,-287788,3052,1935,-287617,2931,1846,-287398,2893,1765,-287179,2903,1691,-287018,2912,1622,-286966,2880,1560,-287050,2797,1501,-287270,2685,1447,-287585,3470,1106,-287928,4693,648,-288211,4694,627,-288349,4777,607,-288276,4871,589]],[1.270847,10.98769,1,[-269274,2140,2396,-269341,2027,2261,-269363,2066,2141,-269316,2136,2033,-269191,2146,1935,-269010,2052,1846,-268813,1879,1765,-268653,1694,1691,-268583,1575,1622,-268636,1567,1560,-268821,1657,1501,-269109,1786,1447,-269441,2243,1231,-269739,3474,648,-269918,3282,627,-269908,3002,607,-269674,2774,589]],[0.966784,71.31183,0,[-254568,7659,3600,-254541,6330,3398,-254594,5326,3217,-254730,4716,3054,-254929,4519,2907,-255149,4635,2774,-255341,4862,2652,-255460,4986,2540,-255479,4875,2438,-255401,4535,2343,-255260,6083,1597,-255115,6991,1044,-255045,6781,1007,-255123,7035,974,-255405,7554,942,-255910,8010,912,-256614,8123,885]],[0.89668,71.62183,1,[-260893,3628,2396,-260863,3152,2261,-260869,2831,2141,-260901,2645,2033,-260926,2575,1935,-260898,2576,1846,-260771,2592,1765,-260512,2574,1691,-260110,2499,1622,-259587,2845,1377,-258992,4144,748,-258394,4067,695,-257868,4043,671,-257475,4122,648,-257247,4238,627,-257175,4308,607,-257206,4278,589]],[0.958072,71.97183,1,[-248943,2859,2396,-248936,2588,2261,-248952,2414,2141,-248969,2297,2033,-248945,2215,1935,-248835,2155,1846,-248601,2107,1765,-248224,2065,1691,-247716,2026,1622,-247116,1989,1560,-246485,2989,1024,-245896,3599,695,-245411,3569,671,-245068,3548,648,-244871,3530,627,-244779,3510,607,-244715,3484,589]],[1.393284,63.77571,0,[-242829,9431,3600,-242761,8278,3398,-242704,7553,3217,-242701,7059,3054,-242781,6698,2907,-242953,6413,2774,-243199,6173,2652,-243478,5967,2540,-243734,5792,2438,-243907,5652,2343,-243955,5545,2256,-243860,5463,2174,-243643,5397,2099,-243357,6279,1811,-243085,9796,942,-242917,9663,912,-242938,9534,885]],[1.291352,64.08571,1,[-234691,4366,2396,-234615,3898,2261,-234556,3492,2141,-234550,3147,2033,-234616,2903,1935,-234749,2788,1846,-234918,2786,1765,-235073,2844,1691,-235156,2888,1622,-235120,2863,1560,-234938,2758,1501,-234615,2607,1447,-234192,2655,1334,-233740,4402,670,-233346,4503,627,-233094,4656,607,-233048,4820,589]],[0.841641,13.08445,0,[-229172,12847,3600,-229108,11943,3398,-229014,10780,3217,-228930,9341,3054,-228898,7941,2907,-228945,6968,2774,-229073,6650,2652,-229260,6933,2540,-229456,7500,2438,-229601,11421,1721,-229633,14742,1083,-229509,13793,1044,-229217,12313,1007,-228780,10984,974,-228259,10402,942,-227744,10770,912,-227330,11793,885]],[0.813584,13.39445,1,[-239183,4511,2396,-239096,3811,2261,-238972,3696,2141,-238853,3906,2033,-238773,4155,1935,-238746,4209,1846,-238760,3974,1765,-238777,3522,1691,-238742,3043,1622,-238596,4291,1027,-238287,5087,721,-237793,5549,695,-237124,6181,671,-236327,6605,648,-235479,6565,627,-234673,6058,607,-233997,5333,589]],[1.555954,70.69423,0,[-210216,7452,3600,-210158,6494,3398,-210159,5753,3217,-210246,5196,3054,-210423,4840,2907,-210671,4680,2774,-210949,4659,2652,-211202,4685,2540,-211379,4665,2438,-211448,4550,2343,-211401,4351,2256,-211267,4130,2174,-211105,3964,2099,-210996,3907,2028,-211024,3956,1963,-211257,6905,1094,-211729,7685,885]],[1.498994,71.00423,1,[-216608,2351,2396,-216559,2346,2261,-216575,2498,2141,-216671,2614,2033,-216839,2572,1935,-217047,2352,1846,-217246,2038,1765,-217386,1766,1691,-217426,1650,1622,-217348,1727,1560,-217169,1933,1501,-216934,2144,1447,-216715,2236,1397,-216593,2152,1350,-216642,2430,1102,-216907,3133,607,-217393,2856,589]],[1.118913,61.24988,0,[-192908,10571,3600,-192968,9028,3398,-192975,7628,3217,-192901,6515,3054,-192739,5868,2907,-192508,5735,2774,-192251,5972,2652,-192021,6307,2540,-191868,6459,2438,-191828,6273,2343,-191908,5789,2256,-192082,7093,1699,-192290,8902,1007,-192453,8727,974,-192486,9163,942,-192321,9900,912,-191919,10483,885]],[1.27869,61.55988,1,[-201026,2978,2396,-201079,2737,2261,-201075,2613,2141,-200996,2530,2033,-200851,2443,1935,-200672,2338,1846,-200505,2227,1765,-200403,2132,1691,-200406,2076,1622,-200533,2063,1560,-200771,2080,1501,-201073,2103,1447,-201368,2421,1270,-201576,3856,648,-201623,3749,627,-201460,3634,607,-201080,3557,589]],[1.079089,61.90988,1,[-185053,2581,2396,-185083,2523,2261,-185041,2549,2141,-184925,2533,2033,-184757,2415,1935,-184579,2209,1846,-184439,1986,1765,-184383,1832,1691,-184434,1799,1622,-184591,1881,1560,-184817,2014,1501,-185051,3338,941,-185217,3937,671,-185240,3742,648,-185067,3437,627,-184680,3170,607,-184106,3069,589]],[1.412645,63.12493,0,[-172294,10451,3600,-172247,8325,3398,-172168,7423,3217,-172097,7417,3054,-172076,7842,2907,-172140,8198,2774,-172304,8122,2652,-172555,7533,2540,-172853,6639,2438,-173139,5815,2343,-173348,5398,2256,-173425,5517,2174,-173339,6030,2099,-173099,6949,1964,-172750,12780,946,-172370,12444,912,-172057,11346,885]],[1.30916,63.43493,1,[-181518,5235,2396,-181458,4459,2261,-181389,4144,2141,-181351,4115,2033,-181385,4188,1935,-181514,4201,1846,-181736,4061,1765,-182025,3778,1691,-182329,3448,1622,-182587,3196,1560,-182740,3111,1501,-182750,3199,1447,-182611,3378,1397,-182353,6065,763,-182043,6602,627,-181770,6347,607,-181631,5909,589]],[1.168504,72.87395,0,[-161470,9254,3600,-161531,7681,3398,-161602,7118,3217,-161640,7176,3054,-161608,7431,2907,-161482,7511,2774,-161263,7218,2652,-160981,6589,2540,-160686,5852,2438,-160440,5301,2343,-160301,5136,2256,-160306,5853,2054,-160461,10455,1077,-160734,11431,974,-161057,11525,942,-161341,10949,912,-161490,9960,885]],[1.276362,73.18395,1,[-152949,3688,2396,-153003,3389,2261,-153014,3045,2141,-152944,2683,2033,-152760,2384,1935,-152453,2227,1846,-152041,2231,1765,-151563,2347,1691,-151077,2481,1622,-150642,2535,1560,-150301,2464,1501,-150072,2290,1447,-149938,2434,1258,-149844,3645,648,-149710,3631,627,-149444,3832,607,-148961,4119,589]],[1.166756,73.53395,1,[-169825,2271,2396,-169884,2090,2261,-169889,2102,2141,-169805,2187,2033,-169613,2236,1935,-169322,2183,1846,-168962,2028,1765,-168583,1828,1691,-168243,1669,1622,-167989,1614,1560,-167846,1676,1501,-167807,1990,1359,-167830,3497,708,-167842,3649,648,-167758,3512,627,-167492,3234,607,-166985,2954,589]],[0.92177,46.63612,0,[-147570,5532,3600,-147561,4651,3398,-147608,4079,3217,-147693,3787,3054,-147781,3721,2907,-147825,3778,2774,-147781,3835,2652,-147622,3794,2540,-147347,3628,2438,-146986,3660,2227,-146592,5375,1293,-146239,5619,1044,-145996,5638,1007,-145916,5855,974,-146019,6112,942,-146283,6239,912,-146643,6139,885]],[1.054537,46.94612,1,[-152656,2263,2396,-152659,1872,2261,-152687,1648,2141,-152711,1605,2033,-152692,1700,1935,-152582,1842,1846,-152349,1930,1765,-151979,1900,1691,-151490,1755,1622,-150926,1561,1560,-150350,1479,1457,-149833,2347,824,-149433,2704,671,-149180,2988,648,-149069,3237,627,-149049,3309,607,-149039,3158,589]],[0.838053,47.29612,1,[-143484,2948,2396,-143517,2855,2261,-143575,2720,2141,-143620,2501,2033,-143610,2237,1935,-143504,2009,1846,-143285,1890,1765,-142957,1906,1691,-142556,2018,1622,-142138,3119,1130,-141769,4091,721,-141510,3989,695,-141398,3714,671,-141436,3396,648,-141588,3186,627,-141782,3178,607,-141920,3359,589]],[0.815131,20.53398,0,[-127738,5741,3600,-127667,5001,3398,-127625,4414,3217,-127637,3978,3054,-127702,3718,2907,-127797,3629,2774,-127876,3653,2652,-127887,3702,2540,-127782,3695,2438,-127532,5594,1554,-127138,6345,1083,-126636,5986,1044,-126089,5739,1007,-125580,5687,974,-125188,5812,942,-124975,6010,912,-124967,6143,885]],[0.887933,20.84398,1,[-132886,1685,2396,-132834,1681,2261,-132832,1751,2141,-132893,1798,2033,-133002,1762,1935,-133125,1638,1846,-133213,1474,1765,-133215,1339,1691,-133097,1292,1622,-132846,1657,1340,-132485,2710,721,-132067,2908,695,-131664,2976,671,-131358,2871,648,-131215,2640,627,-131272,2402,607,-131526,2274,589]],[1.392722,71.6113,0,[-111708,9990,3600,-111698,9650,3398,-111765,9523,3217,-111899,9124,3054,-112068,8329,2907,-112226,7310,2774,-112328,6397,2652,-112337,5892,2540,-112246,5904,2438,-112072,6301,2343,-111867,6776,2256,-111698,7008,2174,-111641,6823,2099,-111757,7414,1807,-112079,10456,942,-112599,9601,912,-113266,9484,885]],[1.375687,71.9213,1,[-102541,5638,2396,-102548,4991,2261,-102613,4576,2141,-102717,4291,2033,-102818,4087,1935,-102872,3933,1846,-102837,3812,1765,-102694,3709,1691,-102451,3618,1622,-102145,3538,1560,-101836,3470,1501,-101595,3415,1447,-101488,3371,1397,-101558,4307,1113,-101811,6152,627,-102211,6097,607,-102683,6039,589]],[1.300126,72.2713,1,[-120866,3645,2396,-120885,2952,2261,-120926,2602,2141,-120957,2556,2033,-120934,2706,1935,-120815,2890,1846,-120573,2959,1765,-120206,2842,1691,-119741,2574,1622,-119229,2271,1560,-118738,2069,1501,-118332,2052,1447,-118059,2256,1378,-117936,4319,716,-117938,4825,627,-118003,4833,607,-118039,4527,589]],[0.650043,49.80739,0,[-93290,7466,3600,-93295,7124,3398,-93242,6897,3217,-93149,6511,3054,-93053,5922,2907,-92999,5258,2774,-93032,4720,2652,-93178,4883,2396,-93434,7418,1494,-93772,8883,1125,-94134,9353,1083,-94448,9484,1044,-94646,9138,1007,-94676,8442,974,-94521,7710,942,-94207,7275,912,-93798,7313,885]],[0.621238,50.11739,1,[-86354,3560,2396,-86315,3019,2261,-86184,2704,2141,-85988,2585,2033,-85772,2603,1935,-85578,2669,1846,-85441,2697,1765,-85371,3143,1493,-85349,4355,882,-85331,4276,749,-85252,4015,721,-85042,3931,695,-84645,4035,671,-84031,4241,648,-83211,4415,627,-82235,4445,607,-81189,4300,589]],[0.5814,50.46739,1,[-99676,2260,2396,-99628,1957,2261,-99532,1813,2141,-99425,1798,2033,-99351,1856,1935,-99347,1916,1846,-99431,1920,1765,-99597,2457,1352,-99808,3192,779,-100007,2952,749,-100127,2817,721,-100110,2835,695,-99920,2979,671,-99557,3155,648,-99058,3258,627,-98498,3222,607,-97975,3059,589]],[1.387397,40.32068,0,[-75415,6968,3600,-75419,6536,3398,-75508,6269,3217,-75667,5930,3054,-75860,5462,2907,-76042,4941,2774,-76167,4508,2652,-76207,4277,2540,-76160,4277,2438,-76051,4433,2343,-75937,4603,2256,-75887,4653,2174,-75973,4521,2099,-76250,5161,1765,-76740,7346,942,-77424,6991,912,-78241,6974,885]],[1.562195,40.63068,1,[-68902,2163,2396,-68922,2033,2261,-69007,1944,2141,-69131,1862,2033,-69251,1777,1935,-69323,1698,1846,-69312,1640,1765,-69202,1611,1691,-69010,1610,1622,-68777,1623,1560,-68568,1632,1501,-68453,1623,1447,-68491,1594,1397,-68717,1552,1350,-69125,1515,1306,-69670,2477,763,-70269,2792,589]],[0.9566,22.62749,0,[-64167,5209,3600,-64243,4835,3398,-64356,4388,3217,-64464,3866,3054,-64528,3381,2907,-64527,3063,2774,-64463,2982,2652,-64365,3102,2540,-64285,3304,2438,-64284,3439,2343,-64420,5224,1528,-64729,5950,1044,-65215,5407,1007,-65845,4955,974,-66550,4797,942,-67240,4978,912,-67820,5370,885]],[1.024591,22.93749,1,[-59428,1757,2396,-59498,1569,2261,-59557,1592,2141,-59566,1730,2033,-59493,1864,1935,-59330,1896,1846,-59095,1792,1765,-58830,1592,1691,-58591,1390,1622,-58436,1279,1560,-58409,1564,1323,-58526,2692,695,-58768,3008,671,-59080,3198,648,-59381,3154,627,-59578,2893,607,-59588,2547,589]],[0.822769,37.52055,0,[-44058,7152,3600,-44039,5922,3398,-43960,5202,3217,-43850,4906,3054,-43751,4903,2907,-43707,5010,2774,-43753,5046,2652,-43901,4905,2540,-44135,4593,2438,-44411,6425,1602,-44663,7299,1083,-44823,7102,1044,-44833,7274,1007,-44660,7655,974,-44312,7983,942,-43838,8040,912,-43322,7758,885]],[0.914147,37.83055,1,[-37713,3317,2396,-37686,3180,2261,-37640,3020,2141,-37611,2783,2033,-37643,2504,1935,-37775,2260,1846,-38029,2126,1765,-38401,2127,1691,-38858,2227,1622,-39345,2620,1450,-39795,4191,826,-40147,4372,695,-40360,4100,671,-40427,3777,648,-40382,3556,627,-40296,3531,607,-40263,3698,589]],[0.609444,71.99328,0,[-37452,9684,3600,-37465,8742,3398,-37537,8103,3217,-37644,7540,3054,-37746,6994,2907,-37796,6501,2774,-37757,6131,2652,-37612,7314,2180,-37374,10575,1257,-37082,10972,1125,-36799,11005,1083,-36597,10883,1044,-36537,10574,1007,-36656,10157,974,-36956,9776,942,-37393,9561,912,-37890,9563,885]],[0.607839,72.30328,1,[-29080,3773,2396,-29122,3460,2261,-29225,3236,2141,-29357,3033,2033,-29473,2842,1935,-29533,2682,1846,-29511,2573,1765,-29406,3131,1445,-29247,4562,830,-29086,4722,749,-28991,4720,721,-29026,4651,695,-29236,4520,671,-29635,4368,648,-30197,4251,627,-30856,4208,607,-31521,4241,589]],[0.549326,72.65328,1,[-45623,2771,2396,-45687,2682,2261,-45800,2524,2141,-45921,2281,2033,-46008,2012,1935,-46029,1807,1846,-45976,1731,1765,-45867,2583,1238,-45744,3583,779,-45670,3811,749,-45707,3867,721,-45905,3701,695,-46287,3385,671,-46837,3073,648,-47502,2913,627,-48200,2975,607,-48830,3210,589]],[1.24033,51.7645,0,[-17561,10838,3600,-17487,9476,3397,-17442,8542,3217,-17454,7869,3054,-17532,7393,2907,-17660,7076,2774,-17798,6872,2652,-17893,6728,2540,-17892,6595,2438,-17757,6442,2343,-17477,6267,2256,-17075,6091,2174,-16606,8196,1619,-16149,10891,974,-15789,10822,942,-15599,10810,912,-15623,10794,885]],[1.430409,52.0745,1,[-8521,2784,2396,-8461,2540,2261,-8448,2393,2141,-8502,2292,2033,-8616,2211,1935,-8762,2138,1846,-8894,2072,1765,-8958,2016,1691,-8911,1975,1622,-8731,1951,1560,-8429,1939,1501,-8046,1931,1447,-7651,1920,1397,-7326,1900,1350,-7148,3250,727,-7169,3437,607,-7402,3398,589]]];
 for(let [speed,id,small,track] of spillProfiles){
  const rows=small?64:96,cols=small?6:10,sections=track.length/3-1;
  const a=track[0]*.00001,width=track[1]*.00001;
  function profile(index){
   let j=Math.min(sections-1,Math.floor(index)),f=index-j;
   let angle=track[j*3]*.00001,delta=track[j*3+3]*.00001-angle;
   delta-=tau*Math.round(delta/tau);
   return [angle+f*delta,(track[j*3+1]*(1-f)+track[j*3+4]*f)*1.e-5,
           (track[j*3+2]*(1-f)+track[j*3+5]*f)*1.e-5]
  }
  rivulets.grid(rows,cols,(i,j)=>{
   const [yaw,w,d]=profile(i*sections/rows);
   rivulets.seeds.push(speed,w,id,small+d);
   return [yaw,tau*j/cols,i/rows]
  });
  if(small)continue;
  const u=speed-.60*.25223;
  const hitTime=(u+Math.sqrt(u*u+4*1.237*.1344))/(2*1.237);
  for(let j=0;j<32;j++)particle(a+(pick()-.5)*width*2.6,speed+.008+.24*pick());
  if(hitTime<1.34)for(let j=0;j<11;j++)particle(profile(hitTime*sections/1.382)[0]+.082*(pick()-.5),-hitTime);
  for(let j=0;j<19;j++)particle(profile(sections)[0]+.105*(pick()-.5),-3.);
 }
 const veil=put(rivulets.finish(),waterfallVS,waterfallFS);
 const beads=put(mist.finish(),mistVS,dropsFS);


 const boxTop=new T.Box3(new T.Vector3(-123.1,-35.1,3.8),new T.Vector3(-114.9,-26.9,14.35));
 const boxBase=new T.Box3(new T.Vector3(-126.36,-38.36,.1),new T.Vector3(-111.64,-23.64,2.12));
 return {overlay,visible(fr,cam){
    veil.visible=cone.visible=fr.intersectsBox(boxTop);beads.visible=cone.visible&&Math.hypot(cam.position.x+119,cam.position.y+31,cam.position.z-9)<62;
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

