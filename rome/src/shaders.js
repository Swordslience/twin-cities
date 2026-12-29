export const vert=`
attribute float mid;
uniform highp sampler2D palette;
varying vec4 tint;
varying vec4 props;
varying float cavity;
varying vec3 world;
varying vec2 st;
void main(){
 vec4 p=instanceMatrix*vec4(position,1.);
 world=p.xyz; st=uv;
 float code=mod(mid,256.);
 cavity=floor(mid/256.)/15.;
 tint=texelFetch(palette,ivec2(0,int(code+.5)),0);
 props=texelFetch(palette,ivec2(1,int(code+.5)),0);if(code==170.||code==3.||code==46.)tint.w=9.;
 gl_Position=projectionMatrix*viewMatrix*p;
}`;
export const frag=`
uniform highp sampler2D smA,smB,smC;
uniform highp sampler3D gi;
uniform mat4 localMatrix;
uniform float localOn;
uniform sampler2D t1,t2,t3,t4,t5,t6,t7,t8,t9,t10,t13;
uniform mat4 sunMatrix,sun2;
uniform vec3 sunDir;
uniform float hazePower,exposure,sunMode,hasRoof,coarse;
varying vec4 tint;
varying vec4 props;
varying float cavity;
varying vec3 world;
varying vec2 st;
float compareZ(highp sampler2D sm, vec3 v, vec2 offset){
 return step(v.z,texture2D(sm,v.xy+offset).x);
}
float nearVisibility(vec3 p,vec3 n,float cosine,out float weight){
 vec3 v=(localMatrix*vec4(p+n*.008,1.)).xyz*.5+.5;
 weight=(1.-smoothstep(.405,.498,max(abs(v.x-.5),abs(v.y-.5))))*localOn;
 if(weight<.001)return 1.;
 v.z-=.000003+.000010*(1.-cosine);
 vec2 f=fract(v.xy*2048.-.5),k=vec2(1./2048.),o=-f*k;
 float a=compareZ(smC,v,o),b=compareZ(smC,v,o+vec2(k.x,0)),c=compareZ(smC,v,o+vec2(0,k.y)),d=compareZ(smC,v,o+k);
 float v1=mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
 vec2 x=k*vec2(1.12,.4),y=vec2(-x.y,x.x);
 return .5*v1+.125*(compareZ(smC,v,x)+compareZ(smC,v,y)+compareZ(smC,v,-x)+compareZ(smC,v,-y));
}
float visibility(vec3 p,vec3 n,float cosine){
 vec3 v=(sunMatrix*vec4(p+n*.036,1.)).xyz*.5+.5;
 v.z-=.000011+.000032*(1.-cosine);
 float result=.84; if(max(abs(v.x-.5),abs(v.y-.5))>.498){
  v=(sun2*vec4(p+n*.24,1.)).xyz*.5+.5;
  if(max(abs(v.x-.5),abs(v.y-.5))<=.498){
  v.z-=.00025;
  vec2 dx=vec2(.00024,0.);
  result=.25*(compareZ(smB,v,dx)+compareZ(smB,v,-dx)+compareZ(smB,v,dx.yx)+compareZ(smB,v,-dx.yx));
 }}else{
 vec2 s=vec2(textureSize(smA,0));
 vec2 f=fract(v.xy*s-.5);
 vec2 k=1./s;
 vec2 o=-f*k;
 float a=compareZ(smA,v,o),b=compareZ(smA,v,o+vec2(k.x,0)),c=compareZ(smA,v,o+vec2(0,k.y)),d=compareZ(smA,v,o+k);
 float bxy=mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
 result=bxy; if(coarse<.5){
 vec2 x=k*vec2(1.28,.38),y=vec2(-x.y,x.x);
 result=.4*bxy+.15*(compareZ(smA,v,x)+compareZ(smA,v,y)+compareZ(smA,v,-x)+compareZ(smA,v,-y));}} return result;
}
vec3 grade(vec3 x){
 x=max(vec3(0.),x-.0025);
 x=x*(1.35*x+.24)/(x*(1.25*x+.79)+.115);
 x=mix(vec3(dot(x,vec3(.26,.61,.13))),x,1.065);
 return pow(clamp(x,.0,1.),vec3(.4545));
}
void main(){
 vec3 dx=dFdx(world),dy=dFdy(world);
 vec3 n=normalize(cross(dx,dy)+vec3(1e-18));
 vec3 v=cameraPosition-world;
 float dist=length(v);v/=dist;
 vec3 w=abs(n);
 vec2 uv=(w.z>max(w.x,w.y)?world.xy:w.x>w.y?world.yz:world.xz)*props.x;
 vec3 color=tint.rgb;
 int kind=int(tint.a+.5);
 float metal=props.y;
 float cloth=props.w;
 float rough=props.z;
 if(kind==0&&color.g>color.r*1.1&&color.g>color.b*1.34)color*=vec3(.465,.557,.616);
 if(kind==1){
  vec3 trav=texture2D(t1,uv).rgb;
  vec3 stain=texture2D(t9,uv*vec2(.43,.27)).rgb;
  float relief=texture2D(t9,uv).r;
  color*=vec3(1.005,.928,.982)*clamp((trav-.80)*1.46+.81,.15,1.15)*(.97+(.61-relief)*.91)*(.97-.185*stain.g);
  vec3 a=cross(dy,n),b=cross(n,dx);
  float det=max(abs(dot(dx,a)),.00000015);
  vec3 slope=(dFdx(relief)*a+dFdy(relief)*b)/det;
  n=normalize(n-clamp(slope,vec3(-18.),vec3(18.))*.011*(1.-smoothstep(18.,82.,dist)));
 }else if(kind==2)color*=texture2D(t2,uv).rgb*1.04;
 else if(kind==3)color*=1.24*texture2D(t3,uv).r;
 else if(kind==4)color*=texture2D(t4,uv).rgb;
 else if(kind==5)color*=texture2D(t5,uv).r*1.56;
 else if(kind==6)color*=texture2D(t6,uv).r*1.26;
 else if(kind==7){
  color*=vec3(.884,.762,.94)*texture2D(t7,uv).r*1.2*(texture2D(t10,world.xy/94.+.5).r*1.38);
  // Arena ellipse. World-locked scuffs and aggregate soften below pixel size.
  vec2 bed=world.xy;
  float px=max(length(dx),length(dy));
  float scale=1.-smoothstep(.006,.078,px);
  vec3 fines=texture2D(t9,bed*1.28).rgb;
  float grit=texture2D(t7,mat2(.92,-.39,.39,.92)*bed*1.92).r;
  float dragged=texture2D(t7,bed*vec2(.061,.33)+vec2(.17*fines.r,0.)).r;
  vec2 cell=bed*vec2(.78,1.22);
  cell.y+=floor(cell.x)*.357;
  vec2 id=floor(cell);
  float seed=fract(sin(dot(id,vec2(16.342,59.33)))*3479.65);
  vec2 pt=fract(cell)-vec2(.28+.41*fract(seed*5.),.25+.48*seed);
  float ca=6.28*seed;
  pt=mat2(cos(ca),-sin(ca),sin(ca),cos(ca))*(pt*vec2(1.28,.82));
  float mark=1.-smoothstep(.53,1.19,length(pt*vec2(7.,16.))+fines.g*.27);
  float height=(grit-.56)*.72+(fines.r-.56)*.65-.22*mark;
  color*=clamp(1.01+.52*(dragged-.58)+(height-.13*mark)*scale,.57,1.42);
  vec3 u=cross(dy,n),b=cross(n,dx);
  n=normalize(n-clamp((dFdx(height)*u+dFdy(height)*b)/max(abs(dot(dx,u)),1.e-7)*.0025,vec3(-.19),vec3(.19))*scale);
  rough=.89+.09*fines.g;
 }else if(kind==8){
  vec3 q=texture2D(t8,st).rgb;
  color=mix(vec3(.317,.006,.016),vec3(.87,.56,.216),q.r)*q.g*1.08;
  metal=q.r*.63;rough=.48;
 }
 if(kind==3&&cloth>.5&&world.z>31.){
  vec2 r=world.xy*vec2(1.,1.205);
  float arc=atan(r.y,r.x)*40.;
  float distR=length(r);
  float warp=arc+.49*sin(distR*.31+arc)+.15*sin(arc*2.-distR*.66);
  float folds=sin(warp*3.)+.44*sin(6.*warp+.13*distR);
  float seam=pow(max(.0,cos(arc)),18.);
  float tone=texture2D(t3,world.xy*.38).r;
  vec3 across=normalize(vec3(-r.y,r.x*1.205,.001));
  n=normalize(n+across*(.135*folds+.04*sin(10.*warp)));
  color*=clamp(.938+.39*(tone-.6)+.065*folds-.195*seam,.58,1.23);
  cloth*=.78+.21*folds+.33*tone;
 }
 if(kind==9){float rock=texture2D(t7,world.xy*.16).r;float brush=texture2D(t13,world.xy*.017).r;color=mix(color,vec3(.31,.232,.148),.27+.46*brush)*rock*(.76+.5*brush);} 
 float morning=step(.5,sunMode)*(1.-step(1.5,sunMode)),late=step(2.5,sunMode);
 vec3 sunlight=mix(vec3(1.665,1.178,.98),vec3(1.58,1.234,.905),morning);
 if(sunMode==2.)sunlight=vec3(1.4,1.33,1.23);
 sunlight=mix(sunlight,vec3(1.72,.842,.415),late);
 float nd=dot(n,sunDir),cosine=max(0.,nd);
 float vis=visibility(world,n,cosine);
 if(localOn>.5){
  float weight;float closeVis=nearVisibility(world,n,cosine,weight);
  vis=mix(vis,closeVis,weight);
 }
 vec3 probe=world+n*.64;
 float r=length(probe.xy*vec2(1.,94./78.));
 float radius=length(world.xy/vec2(94.,78.));
 float volume=1.;
 if(r<104.&&r>24.&&probe.z<54.){
  vec3 loc=vec3(atan(probe.y*94./78.,probe.x)*.15915494,(r-24.)/80.,(clamp(probe.z+2.,.5,55.5)+56.*hasRoof)/112.);
  float giValue=texture(gi,loc).r*4.0476;
  float edge=smoothstep(24.,37.,r)*(1.-smoothstep(95.,104.,r))*(1.-smoothstep(50.,54.,probe.z));
  volume=mix(1.,clamp(giValue*1.35,.055,1.2),edge);
 }
 float indoors=(1.-smoothstep(.96,1.04,radius))*(1.-smoothstep(42.,49.,world.z));
 float interior=smoothstep(.76,.89,radius)*(1.-smoothstep(.949,1.008,radius))*(1.-smoothstep(36.,46.,world.z));
 float base=clamp(.54+.46*n.z,.05,1.);
 vec3 bounce=mix(vec3(.205,.123,.08),vec3(.245,.24,.268),base);
 bounce=mix(bounce,vec3(.22,.141,.105),indoors*.68);
 bounce*=mix(.82,1.,vis)*volume*(1.-interior*.53)*(1.-.67*cavity);
 if(abs(world.y)<9.&&world.x< -62.&&world.x> -88.&&abs(world.z-20.)<8.){
  for(int i=0;i<4;i++){
   vec3 ld=vec3(-69.55-float(i)*3.441,.67,20.449)-world;
   bounce+=vec3(1.,.54,.243)*max(0.,dot(n,normalize(ld)))*((i==0?.46:.99)/(1.+dot(ld,ld)));
  }
 }
 float inner=indoors*(1.-smoothstep(.755,.939,radius));
 bounce+=vec3(.061,.050,.056)*inner*(1.-.66*cavity)*(1.-.87*vis)*smoothstep(-.2,7.,world.z);

 if(tint.w==7.)bounce*=.69;
 float lit=cosine*vis*(1.-.17*cavity);
 lit+=cloth*max(0.,-nd)*.44;
 vec3 spec=mix(vec3(.032),color,metal);
 float gloss=mix(105.,6.,rough);
 float h=max(dot(n,normalize(v+sunDir)),0.);
 vec3 glossLight=spec*pow(h,gloss)*(.38+gloss*.056)*lit;
 float cloud=texture2D(t13,world.xy*.00265+vec2(.16,.24)).r;
 vec3 res=color*bounce+sunlight*(lit*color*(1.-.45*metal)+glossLight)*(1.-.12*cloud);
 res+=metal*color*(.09+.3*pow(1.-max(0.,dot(n,v)),3.));
 res*=exposure*(1.-late*.10);
 vec3 rgb=grade(res);
 float fog=1.-exp(-pow(max(0.,dist-34.)*.00249,1.62));
 vec3 haze=mix(vec3(.496,.553,.638),vec3(.635,.665,.687),smoothstep(340.,1340.,dist));
 haze=mix(haze,vec3(.89,.695,.55),late);
 float depth=smoothstep(90.,345.,dist);
 rgb*=1.+depth*.107;
 fog=min(fog, .766+.102*smoothstep(1020.,1880.,dist))*hazePower;
 rgb*=mix(vec3(1.),vec3(.991,1.007,1.),inner);
 rgb=mix(rgb,haze,clamp(fog,0.,.985));
 rgb+=vec3(.011,.011,.018)*depth*hazePower*(1.-smoothstep(435.,850.,dist));
 gl_FragColor=vec4(rgb,1.);
}`;
export const post=`
uniform highp sampler2D zbuf;
uniform sampler2D source,t11;
uniform vec2 size,point;
uniform float near,far,sunMode,motion,pick;
uniform vec3 sunDir;
uniform mat4 invProj,eye;
varying vec2 vUv;
float linearZ(vec2 p){
 float v=texture2D(zbuf,p).r;
 return near*far/(far*(1.-v)+near*v);
}
vec3 sky(vec3 d){
 float late=step(2.5,sunMode);
 vec2 u=vec2(.5-atan(d.y,d.x)*.15915494,asin(clamp(d.z,0.,1.))*.63661977);
 vec3 col=texture2D(t11,u).rgb;
 col=mix(col,col*vec3(1.14,.892,.754),late);
 return col;
}
float obscurance(float z){
 vec2 pixel=1./size;
 float meter=clamp(.022*z,.42,2.8);
 vec2 axis=vec2(.8944,.4472);
 float r=clamp(size.y*meter/z*.62,3.,42.);
 float ao=0.;
 for(int i=0;i<6;i++){
  float t=(float(i)+1.)/6.;
  vec2 delta=axis*(r*t*t+1.)*pixel;
  vec2 gap=z-vec2(linearZ(vUv+delta),linearZ(vUv-delta));
  vec2 occ=smoothstep(vec2(.0035*z),vec2(.009*z+.02),gap)*(1.-smoothstep(vec2(meter*.3),vec2(2.2*meter),gap));
  ao+=max(0.,occ.x+occ.y-.6*step(min(gap.x,gap.y),-.004*z));
  axis=mat2(.377,.926,-.926,.377)*axis;
 }
 return clamp(1.-ao*.067,.57,1.);
}
void main(){
 if(pick>.5){
  float u=floor(clamp(linearZ(point)*4096.,0.,16777215.));
  gl_FragColor=vec4(floor(u/65536.),mod(floor(u/256.),256.),mod(u,256.),255.)/255.;return;
 }
 vec4 col=texture2D(source,vUv);
 float z=linearZ(vUv);
 vec3 d=normalize(mat3(eye)*(invProj*vec4(vUv*2.-1.,1.,1.)).xyz);
 vec3 rgb=col.rgb;
 if(motion<.5&&z<550.)rgb*=obscurance(z);
 if(col.a<.999)rgb+=sky(d)*(1.-col.a);
 else if(z>far*.995)rgb=sky(d);
 vec2 q=vUv-.5;rgb*=1.-.076*dot(q,q);
 gl_FragColor=vec4(rgb,1.);
}`;

