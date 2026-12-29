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

