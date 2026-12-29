import * as T from 'three';
const vert=`
attribute vec4 tone;
uniform float volume,site;
varying vec3 p,W;
varying vec4 tint;
void main(){
 p=position;tint=tone;
 if(site>2.5&&tone.w>7.5){
  if(tone.w==9.||tone.w==11.)p.x=-.83+(p.x+.83)*volume;
  if(tone.w==8.)p.z+=.185*(volume-.64);
 }
 W=(modelMatrix*vec4(p,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
}`;
const header=`
varying vec4 tint;varying vec3 p,W;
uniform sampler2D t1,t2,t7,t9,t11,t13;
uniform float volume,second,trace,site,sunMode,exposure,inside;
uniform vec3 sunDir;
float sat(float x){return clamp(x,0.,1.);}
vec3 daylight(){
 return mix(mix(vec3(1.,.979,.948),vec3(1.,.909,.79),step(.5,sunMode)),vec3(1.,.838,.69),step(2.5,sunMode));
}
float shadow(vec3 q){
 if(site<1.5){
  float k=smoothstep(2.4,4.98,abs(q.x));
  float shell=smoothstep(.73,1.41,abs(q.y));
  float exposed=max(shell,smoothstep(1.4,2.185,q.z));
  return mix(mix(1.,.19,k),.974,exposed)*(.78+.22*smoothstep(.15,.83,q.z));
 }
 if(site<2.5){
  float side=1.-smoothstep(.0,.24,abs(abs(q.y)-1.29));
  float sideX=1.-smoothstep(.0,.23,abs(abs(q.x)-2.21));
  float edge=max(sideX,side)*(1.-smoothstep(1.14,1.32,q.z));
  return (.72+.28*smoothstep(.04,.39,q.z))*(1.-.29*edge)*(.84+.16*smoothstep(1.485,1.638,q.z));
 }
 float e=smoothstep(2.75,4.49,abs(q.x));
 float roof=mix(1.,.37,inside);
 float beam=1.-smoothstep(.17,1.4,length((q.xy-vec2(-.81,.42))*vec2(1.,.57)));
 float depth=mix(.48+.43*beam,1.,smoothstep(-3.49,.06,q.z));
 return (1.-.89*e*(1.-smoothstep(-2.,-.89,q.z)))*mix(depth*roof+beam*inside*.35,1.,smoothstep(-1.16,0.,q.z));
}`;
function build(uniforms,fs){
 return new T.ShaderMaterial({uniforms,vertexShader:vert,fragmentShader:header+fs,side:T.DoubleSide})
}
export function solidShader(U){return build(U,`
void main(){
 vec3 v=normalize(cameraPosition-W),n=normalize(cross(dFdx(p),dFdy(p)));
 vec3 an=abs(n);
 vec2 uv=an.z>.61?p.xy:an.x>.66?p.yz:p.xz;
 vec2 a=uv*vec2(.67,.77);
 float k=tint.w;
 float stone=texture2D(t1,a*.72).g;
 float stain=texture2D(t2,a*.39+vec2(.325,.4)).r;
 float coarse=texture2D(t7,mat2(.8,-.6,.6,.8)*a*.32).r;
 float grain=texture2D(t9,a*1.21).r;
 float pits=texture2D(t7,uv*3.04).r;
 float film=texture2D(t13,uv*.61).r;
 float lift=(stone-.71)*.48+(grain-.58)*.55+(pits-.5)*.41+(coarse-.55)*.57;
 float rough=lift+.3*(stain-.7);
 vec3 bump=vec3(dFdx(rough),dFdy(rough),0.);
 vec3 axis=normalize(dFdx(p)),axis2=normalize(dFdy(p));
 n=normalize(n-.95*(axis*bump.x+axis2*bump.y));
 float wall=sat(.15+.85*dot(n,sunDir)),shade=shadow(p);
 float oc=1.;
 if(site<1.5&&abs(p.y)<.83)oc=.81+.19*smoothstep(.52,.78,p.z);
 if(site>2.5&&p.z< -2.28)oc*=.86+.14*smoothstep(-3.58,-2.77,p.z);
 vec3 c=tint.rgb*(.956+rough*.6);
 c*=1.-.18*smoothstep(.35,.83,film+.19*grain);
 if(k>.5&&k<1.5)c=mix(c,c*vec3(.84,.86,.78),.63)+vec3(.075*lift);
 if(k>2.5&&k<3.5){
  float bands=sin(p.z*8.+coarse*1.92+.66*sin(dot(p.xy,vec2(1.75))))*.058;
  c*=vec3(.97,.99,1.)*(1.+bands+(coarse-.48)*.77);
  c+=smoothstep(.65,.79,pits*.6+coarse*.38)*.12;
 }
 float wet=0.;
 if(site<1.5&&abs(p.y)<.854)wet=1.-smoothstep(.56,.837,p.z+.068*lift);
 if(site>2.5)wet=1.-smoothstep(-3.42,-3.02,p.z+.107*rough);
 if(site>1.5&&site<2.5&&abs(p.y)<1.368)wet=1.-smoothstep(1.1,1.26,p.z+.06*coarse);
 c*=mix(vec3(1.),vec3(.53,.62,.57),wet);
 vec3 l=vec3(.606,.61,.63)+vec3(.398,.383,.355)*wall;
 if(site>2.5)l+=vec3(.27,.24,.23)*inside;
 if(site<2.5)c=mix(c,c*vec3(.94,.872,.85),.38);
 if(site>2.5)l+=vec3(.15,.112,.087)*(1.-smoothstep(-3.31,-1.18,p.z));
 c*=l*daylight()*shade*oc;
 if(k>1.5&&k<2.5)c+=vec3(.88,.77,.59)*pow(sat(dot(n,normalize(sunDir+v))),23.)*.42;
 if(k>4.5)c=mix(vec3(.122,.247,.222),vec3(.298,.57,.55),smoothstep(.31,.623,p.z))*(.92+rough*.19)*shade;
 gl_FragColor=vec4(c*sqrt(exposure),1.);
}`)}
function legacy(U){return build(U,`
vec3 env(vec3 d){
 vec2 uv=vec2(.5-atan(d.y,d.x)*.15915494,asin(clamp(d.z,0.,1.))*.63661977);
 return texture2D(t11,uv).rgb;
}
float wave(vec2 u,float t){
 float a=texture2D(t9,u*vec2(.35,.57)+vec2(-.16*t,.006*t)).r;
 float b=texture2D(t7,mat2(.88,-.48,.48,.88)*u*.546-vec2(.122*t,.041*t)).r;
 return .38*a+.43*b+.043*sin(34.*u.x+9.*u.y-6.*t+b*21.)+.019*cos(18.*u.x-30.*u.y-3.2*t);
}
void main(){
 float kind=tint.w,t=second;bool fall=kind>8.5&&kind<9.5;
 vec3 v=normalize(cameraPosition-W);
 if(site>2.5)t*=.61+.62*volume;
 vec2 u=kind==7.||kind>9.5?vec2(-p.y,p.x):p.xy;
 vec2 splash=site<2.5?vec2(0.,.224):vec2(-.83,.282);
 float r=length((p.xy-splash)*vec2(.76,1.));
 float zone=site<1.5||kind>9.5?0.:1.-smoothstep(.02,site>2.5?.98*volume:.986,r);
 float shade=shadow(p);if(site>2.5)shade*=1.+.33*inside;
 float f=wave(u,t);
 float h=wave(u+vec2(.018,0.),t)-f;
 float g=wave(u+vec2(0.,.018),t)-f;
 vec2 grad=vec2(h,g)*1.23;
 if(kind==7.||kind>9.5)grad=vec2(grad.y,-grad.x);
 grad+=normalize(p.xy-splash+vec2(.0001))*zone*.226*sin(29.*r+6.*f-9.6*t);
 vec3 n=normalize(vec3(grad,1.));
 vec3 refl=reflect(-v,n);
 float fres=.08+.86*pow(1.-sat(dot(v,n)),3.4);
 float gap=site<1.5?.745-abs(p.y):site>2.5?1.01-abs(p.y):min(1.367-abs(p.y),2.24-abs(p.x));
 vec3 sky=env(refl);
 vec3 reflected=mix(vec3(.338,.249,.159),sky,smoothstep(.06,.44,refl.z*max(.08,gap)));
 if(site>2.5)reflected=mix(vec3(.269,.172,.108),sky,.33*zone);
 vec3 c=site>2.5?vec3(.121,.187,.171):vec3(.176,.434,.448);
 vec2 ca=u*1.56+grad*.61+v.xy*.135;
 float caustic=.5+.5*sin(12.*ca.x+7.*sin(ca.y*5.+t)+f*12.-2.*t);
 c+=vec3(.12,.123,.091)*(f+.79*pow(caustic,4.)+.31*texture2D(t1,ca*.51).r);
 c=mix(c,reflected,site>2.5?.19+fres*.67:.155+fres*.69);
 c*=.65+.35*smoothstep(.0,.26,gap);
 if(site>2.5)c+=vec3(.028,.04,.035);
 float glitter=pow(sat(dot(n,normalize(v+sunDir))),146.);
 c+=vec3(1.,.94,.761)*(glitter*.95+smoothstep(.148,.268,abs(g)+abs(h))*.42);
 float white=texture2D(t13,u*vec2(.502,1.2)-vec2(.266*t,0.)+grad).r;
 float foam=(zone*(.29+.79*smoothstep(.02,.72,white+.14*caustic))+.56*white*(1.-smoothstep(0.,.045,gap)))*(site>2.5?.72:1.);
 c=mix(c,vec3(.853,.928,.901),sat(foam));
 if(fall){
  vec2 uv=vec2(3.7*p.x,.51*p.z+1.13*t);
  float strands=texture2D(t9,uv).r,foam2=texture2D(t13,uv*.79).r;
  float s=.5+.5*sin(p.x*218.+strands*5.+cos(t*3.+2.*p.z));
  float edge=abs(p.x+(site>2.5?.83:0.))/(site>2.5?.375*volume:.396);
  if(edge>.905+.036*sin(p.z*23.)+.024*sin(p.z*46.))discard;
  c=mix(vec3(.214,.4,.389),vec3(.94,.97,.944),sat(.053+.245*strands+.181*s+.62*foam2+.16*sin(6.*strands+2.+p.z*17.+t*9.)+.26*edge*edge));
 }
 if(kind>10.5)c=mix(vec3(.507,.466,.387),c,.43)+vec3(.085)*sin(34.*p.y+f*7.+t*8.);
 if(!fall&&kind<9.5&&zone>.0){
  float ring=.5+.5*cos(r*46.-t*10.+f*5.);
  c+=vec3(.23)*ring*zone;
 }
 c*=mix(.98,shade,.91)*daylight();
 if(trace>.5&&!fall&&(kind<9.5||kind>10.5)){
  float along=(kind==7.||kind>10.5)?-p.y:p.x;
  float across=kind==7.?abs(abs(p.x)-1.43):abs(p.y);
  if(kind==7.)across=min(across,abs(p.x));
  if(kind>10.5)across=abs(p.x+.83)/volume;
  float arrow=abs(fract((along+across*.88-t*.58)/1.58)-.5);
  float ink=(1.-smoothstep(.021,.028,arrow))*(1.-smoothstep(.165,.19,across));
  c=mix(c,vec3(1.,.928,.616),ink*.97);
 }
 gl_FragColor=vec4(c*sqrt(exposure),1.);
}`)}


function upgraded(U){return build(U,`
vec3 env(vec3 d){
 vec2 uv=vec2(.5-atan(d.y,d.x)*.15915494,asin(clamp(d.z,0.,1.))*.63661977);
 return texture2D(t11,uv).rgb;
}
// Flow in local metres. Reduce high-frequency ripples at grazing angles.
float seed(vec2 v){
 vec3 k=fract(v.xyx*vec3(.1619,.1381,.1254));
 k+=dot(k,k.yzx+19.19);
 return fract((k.x+k.y)*k.z);
}
uniform sampler2D rippleField;
float turbulence(vec2 q){
 vec2 a=floor(q),s=fract(q);
 return texture2D(rippleField,(a+s*s*(3.-2.*s)+.5)/256.).r;
}
vec2 eddies(vec2 q,float t){
 mat2 turn=mat2(.8,-.6,.6,.8);
 vec2 s=q*vec2(5.73,9.7)-vec2(t*2.23,.08*t);
 float a=turbulence(turn*s*.58+vec2(t*.27,.06));
 float b=turbulence(s*1.27+vec2(.148,.45*t)+a*.98);
 vec2 fine=vec2(turbulence(s*2.95+2.9*b-.32*t),turbulence(turn*s*4.16+.56*t+1.43*a))-.5;
 float c=turbulence(turn*s.yx*.25+vec2(.4,t*.17));
 return vec2(a-.5,b-.5)*vec2(.151,.132)+fine*.122+.061*(c-.5);
}
float caustics(vec2 q,float t){
 vec2 d=q*vec2(11.,15.)+2.2*sin(q.yx*vec2(6.,4.1)+vec2(t,-1.14*t));
 float a=sin(d.x-2.76*t+1.7*sin(d.y*.78-.5*t))+.79*cos(1.11*d.y+t);
 float b=cos(.86*d.x+d.y*.5-2.54*t)+.57*sin(d.y-t-d.x*.22);
 return .55/(1.+12.*a*a)+.55/(1.+9.*b*b);
}
vec3 bed(vec2 uv,float t,float wet){
 float grain=turbulence(uv*23.13);
 float variation=turbulence(uv*3.37);
 float s=turbulence(uv*51.26);
 float c=caustics(uv,t);
 vec3 rock=mix(vec3(.434,.375,.268),vec3(.61,.478,.32),variation);
 return rock*(.67+.29*grain+.34*(s-.48)+.46*(variation-.5))+
   wet*vec3(.239,.225,.137)*c*c;
}
void main(){
 float kind=tint.w,t=second;
 vec3 v=normalize(cameraPosition-W);
 bool drain=site>2.5,slot=kind>10.5,fall=kind>8.5&&kind<9.5;
 if(drain)t*=.61+.62*volume;
 float shade=shadow(p);if(drain)shade*=1.+.33*inside;
 if(kind<5.5){
  // A section through the same flow, not a saturated blue side wall.
  float h=.623-.01*p.x-p.z;
  vec2 uv=p.xz;
  vec2 d=eddies(vec2(p.x-.17*h,-.741+h*.56),t);
  d*=.37+.59*exp(-12.*h);
  vec3 ray=refract(-v,vec3(0.,-sign(v.y),0.),.75);
  float path=clamp(min(1.48/max(.05,abs(ray.y)),(p.z-.231)/max(.02,-ray.z)),.01,2.);
  vec2 under=p.xy+ray.xy*path+.31*d+vec2(.15*h,h*1.96);
  under+=.028*sin(9.*under.yx+vec2(12.*h,2.*h)-t);
  vec3 shore=bed(under,t,1.2);
  float g=turbulence(uv*vec2(4.2,6.)-vec2(1.54*t,0.));
  vec3 transmit=exp(-vec3(1.16,.72,.68)*(.16+path*.68+.33*g+.23*h));
  vec3 c=mix(vec3(.205,.336,.311),shore,transmit);
  float depth=smoothstep(.0,.33,h);
  c*=vec3(.87,.98,1.02)*(.794+.37*g+.12*sin(6.*h+.56*d.x))*(1.-.33*depth);
  float raylight=caustics(under*vec2(.85,.49)+d*.26,t);
  c+=vec3(.129,.147,.097)*raylight*(.86-.37*depth);
  vec2 bubble=uv*vec2(119.,173.)-vec2(42.*t,9.*t)+vec2(8.*g,1.58*g);
  vec2 a=floor(bubble);float speck=seed(a);
  float dots=(1.-smoothstep(.03,.23,length(fract(bubble)-.5)))*smoothstep(.956,1.,speck);
  c+=vec3(.46,.5,.43)*dots*(1.-.71*depth);
  float glint=pow(sat(.5+5.5*d.y),4.);
  c+=vec3(.164,.151,.126)*glint*(1.-depth);
  c*=.52+.48*smoothstep(0.,.085,p.z-.356);
  c+=vec3(.39,.455,.41)*(1.-smoothstep(.0,.011,h))*(.65+2.*d.y);
  c=mix(c,vec3(.39,.55,.485)+.32*env(vec3(d,.5)),(.23+1.6*abs(d.x))*exp(-21.*h));
  gl_FragColor=vec4(c*shade*daylight()*sqrt(exposure),1.);return;
 }
 bool lateral=kind==7.||kind>9.5;
 vec2 u=lateral?vec2(-p.y,p.x):p.xy;
 float lod=1.-smoothstep(.015,.116,length(fwidth(u)));
 vec2 grad=eddies(u,t);
 if(lateral)grad=vec2(grad.y,-grad.x);
 vec2 source=drain?vec2(-.83,.282+.056*(volume-.64)):vec2(0.,.226);
 vec2 delta=p.xy-source;
 float width=drain?volume:1.;
 vec2 ell=vec2(delta.x/(width+.36),delta.y*1.17);
 float r=length(ell),core=site<1.5||kind>9.5?0.:1.-smoothstep(.07,.53,r);
 float zone=site<1.5||kind>9.5?0.:exp(-2.4*r);
 float wave=sin(29.*r-9.7*t+grad.x*11.);
 vec2 rad=ell/max(r,.001);
 grad=grad*(slot?.59:drain?1.06:1.)+rad*zone*.25*wave+core*.53*eddies(p.xy*3.,t*1.58);
 grad*=.43+.57*lod;
 vec3 n=normalize(vec3(grad,1.)),refl=reflect(-v,n);
 float fres=.038+.937*pow(1.-sat(dot(v,n)),4.82);
 float gap=site<1.5?.745-abs(p.y):drain?1.01-abs(p.y):min(1.367-abs(p.y),2.24-abs(p.x));
 if(slot)gap=.32*width-abs(p.x+.83);
 if(kind==10.)gap=.4-abs(p.x);
 float be=drain?1.01:site<1.5?.745:1.37;
 float reach=(be-sign(refl.y)*p.y)/max(.026,abs(refl.y));
 if(site>1.5&&!drain)reach=min(reach,(2.24-sign(refl.x)*p.x)/max(.026,abs(refl.x)));
 float zhat=reach*refl.z, sky=smoothstep(.98,1.44,zhat);
 if(site<1.5&&refl.y<0.)sky=smoothstep(-.07,.19,refl.z);
 if(!drain&&site>1.5)sky=smoothstep(.4,.61,zhat);
 vec2 wall=vec2(p.x+refl.x*min(reach,4.),zhat);
 vec3 brick=vec3(.389,.32,.243)*(.68+.42*turbulence(wall*2.26));
 vec3 reflected=mix(brick,env(normalize(refl+vec3(0.,0.,.03))),sky);
 if(drain){
  float light=smoothstep(.21,.99,1.-.31*abs(p.x+.7+refl.x*2.)-.56*abs(p.y+refl.y*2.));
  reflected=mix(brick*.75,env(refl),(.17+light*.64)*(.98-.65*inside));
 }
 if(slot||kind==10.)reflected=env(refl);
 vec3 ray=refract(-v,n,.75);
 float depth=slot?.067:drain?.48+.135*width:site<1.5?.39:.78;
 float path=depth/max(.18,-ray.z);
 vec2 under=p.xy+path*ray.xy+grad*.234;
 vec3 bottom=bed(under,t,lod);
 if(drain)bottom*=vec3(.88,.90,.84);
 vec3 clear=drain?vec3(.086,.139,.135):vec3(.165,.326,.295);
 vec3 tr=exp(-(drain?vec3(1.15,.81,.99):vec3(2.71,1.54,1.15))*path);
 vec3 c=mix(clear,bottom,tr);
 c+=vec3(.017,.038,.038)*turbulence(under*4.3);
 c=mix(c,reflected,.081+.773*fres+.294*smoothstep(.04,.15,grad.y+.011));
 if(drain){
  c=mix(c,c*vec3(.95,1.035,1.),.55);
  c+=vec3(.047,.058,.056)*pow(sat(dot(n,normalize(v+sunDir))),16.)*(.35+.65*smoothstep(-.25,.85,refl.z));
  c+=vec3(.058,.074,.072)*pow(fres,1.35)*(.96-.34*inside);
 }
 if(slot)c=mix(c,reflected,.23);
 if(kind==6.){
  float glitter=smoothstep(.036,.126,abs(grad.y+.014))*(.24+.76*turbulence(8.*u-t));
  c+=vec3(.293,.305,.278)*glitter;
 }
 c*=.57+.43*smoothstep(0.,slot?.06:.144,gap);
 float spec=pow(sat(dot(n,normalize(v+sunDir))),196.);
 float sheen=pow(sat(dot(n,normalize(v+vec3(.2,-.55,.81)))),64.);
 c+=vec3(1.,.974,.87)*(spec*.84+.34*sheen+.15*smoothstep(.10,.165,abs(grad.x)+abs(grad.y)));
 float tex=turbulence(u*vec2(19.,31.)-vec2(t*11.,.0)+grad*11.);
 tex=smoothstep(.61,.95,tex);
 float foam=tex*(.54*(1.-smoothstep(0.,.046,gap))+(drain?.34:.49)*zone)+core*(.26+.96*tex+.47*smoothstep(.08,.19,abs(grad.y)));
 foam+=zone*(.63+.37*wave)*smoothstep(.015,.36,tex)*(drain?.5:.75);
 float bubbles=turbulence(u*81.+grad*9.7-vec2(19.*t,0.));
 foam+=core*(.13+.64*smoothstep(.47,.83,bubbles))+(drain?.22:.31)*zone*smoothstep(.70,.91,bubbles);
 c=mix(c,vec3(.884,.923,.869),sat(foam*(drain?.78:1.)));
 c+=vec3(.149,.162,.15)*zone*(drain?.24:.39+.36*wave);
 if(fall){
  float drop=drain?max(0.,-1.99-p.z):max(0.,2.021-p.z);
  float phase=sqrt(.014+drop)*1.3-2.61*t;
  if(drain&&p.z> -1.99)phase=(1.172-p.y)-2.61*t+.154;
  float x=(p.x-source.x)/width;
  float d=turbulence(vec2(x*10.,phase*2.14))-.5;
  float split=turbulence(vec2(x*15.1+1.2*d,phase*1.16));
  vec2 uv=vec2(x*3.41+d*.413+.031*sin(3.*phase+7.*x),phase*.64);
  uv+=.071*split;
  float ribbon=turbulence(uv*vec2(8.1,5.)),white=turbulence(uv*vec2(19.22,13.85)+d*.59);
  float edge=abs(x)/(drain?.375:.396);
  if(edge>.982+.029*sin(p.z*13.+p.y*7.)+.012*sin(p.z*28.))discard;
  float strand=sin(x*133.+d*17.+2.4*ribbon+phase*.71);
  vec3 sheet=mix(vec3(.188,.302,.249),vec3(.564,.694,.646),smoothstep(.26,.82,ribbon+d*.41+strand*.109));
  float lace=smoothstep(.62,1.04,white+.06*abs(d)+.11*edge+.076*drop);
  c=mix(sheet,vec3(.91,.944,.896),sat(lace+.139*pow(abs(strand),6.)+.31*smoothstep(.65,1.,edge)+.11*drop));
  float entrain=smoothstep(.19,1.21,drop)*smoothstep(.32,.84,split+white*.41);
  c=mix(c,vec3(.857,.883,.827),.49*entrain);
  c+=vec3(.154,.151,.118)*smoothstep(.72,.91,turbulence(uv*vec2(22.,21.)));
  c+=.117*env(vec3(d,ribbon,.67)); 
 }
 c*=mix(.98,shade,.91)*daylight();

 if(trace>.5&&!fall&&(kind<9.5||kind>10.5)){
  float along=(kind==7.||kind>10.5)?-p.y:p.x;
  float across=kind==7.?abs(abs(p.x)-1.43):abs(p.y);
  if(kind==7.)across=min(across,abs(p.x));
  if(kind>10.5)across=abs(p.x+.83)/volume;
  float arrow=abs(fract((along+across*.88-t*.58)/1.58)-.5);
  float ink=(1.-smoothstep(.021,.028,arrow))*(1.-smoothstep(.165,.19,across));
  c=mix(c,vec3(1.,.928,.616),ink*.97);
 }
 gl_FragColor=vec4(c*sqrt(exposure),1.);
}`)}


export function waterShader(U,ultra){return ultra?upgraded(U):legacy(U)}
