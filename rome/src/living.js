import * as T from 'three';
import {fastShadows,loadImage} from './stone.js';
// Pool space is in units of 2.35 m. Reuse the original profile, spout and shadows.
const common=`
uniform float seconds;
uniform sampler2D hemi,mineral;
vec3 lightProbe(vec3 dir){
 vec2 uv=vec2(atan(dir.y,dir.x)*.159154943+.5,asin(clamp(dir.z,.0,1.))*.63661977);
 vec3 e=texture2D(hemi,uv).rgb;
 return e*mix(vec3(.91,1.,1.06),vec3(1.22,.78,.55),step(2.5,sunMode));
}
vec2 flow(vec2 p,float t){
 vec2 q=p+vec2(t*.018,-t*.026);
 vec2 u=texture2D(mineral,q*2.34).rg-.5;
 if(coarse>.5)return u*1.14;
 vec2 w=texture2D(mineral,(vec2(-p.y,p.x)+vec2(.034,-.012)*t)*1.43).rg-.5;
 return u+w*.63;
}
void main(){
 vec3 v=normalize(cameraPosition-world);
 float t=seconds;vec3 col;
`;
const stream=`
 float a=clamp((.579-localP.y)*3.62,0.,1.);
 float h=pow(a+.018,.6);
 float u=65.*h-23.*t;
 vec3 n=normalize(unitN+.255*vec3(sin(u*.81+cos(u*1.6)),cos(u*1.35),sin(u*1.61)));
 float edge=pow(1.-clamp(abs(dot(n,v)),0.,1.),2.);
 vec3 r=reflect(-v,n);
 vec3 ray=lightProbe(r);
 float glint=pow(max(0.,dot(r,sunDir)),70.);
 vec3 veil=mix(vec3(.105,.107,.093),vec3(.40,.425,.37),.49+.33*sin(u+1.35*sin(u*.48))+.17*sin(2.4*u));
 // Approximate transmitted light from the shaded basin and the warm stone behind the jet.
 vec3 behind=mix(vec3(.068,.106,.098),vec3(.254,.192,.143),smoothstep(.13,.72,n.z+.31*a));
 veil=mix(veil,behind,.29*(1.-edge));
 col=mix(veil,ray,.24+.44*edge)+(.021+.228*edge)*vec3(.88,.97,1.08)+glint*1.7;
 col+=.076*smoothstep(.62,1.,a)+smoothstep(.84,.995,sin(u*2.32+1.6*n.x))*.13;
 gl_FragColor=vec4(grade(col*exposure),1.);
}
`;
const surface=`
 vec2 p=localP.xz;
 vec2 k=p-vec2(.069,.012);
 float d=max(.00003,length(k)),r=d*2.35;
 vec2 dir=k/d;
 vec2 offset=flow(p,t);
 vec2 wave;
 wave.x=.034*sin(29.*p.x+16.*p.y-2.1*t)+.021*sin(63.*p.y-27.*p.x+1.7*t)+dir.x*.040*sin(19.*r-2.6*t);
 wave.y=.034*cos(25.*p.y-12.*p.x-1.9*t)+.021*cos(69.*p.x+21.*p.y-2.3*t)+dir.y*.040*sin(19.*r-2.6*t);
 vec3 n=normalize(vec3(-.52*wave.x,-.52*wave.y,1.));
 vec3 reflected=reflect(-v,n);
 float facing=clamp(dot(n,v),0.,1.);
 float fres=.020+.980*pow(1.-facing,5.);
 vec3 sky=lightProbe(reflected)*.27;
 vec3 deep=vec3(.052,.108,.110),shallow=vec3(.130,.216,.206);
 float depth=smoothstep(.02,.30,.30-r*.34);
 vec3 body=mix(shallow,deep,depth);
 float c1=.5+.5*sin(53.*(p.x+.02*sin(t))+31.*p.y+t*.9);
 float c2=.5+.5*sin(37.*p.y-19.*p.x-t*1.3);
 body+=vec3(.055,.068,.058)*pow(c1*c2,3.)*.9;
 body*=vec3(.86,.96,1.)*.42;
 col=mix(body,sky,.10+.80*fres);
 float slope=dot(wave,normalize(sunDir.xy+vec2(.0001)));
 col*=1.+clamp(slope*2.1,-.30,.36);
 col*=.93+.09*sin(52.*r-19.8*t+dot(offset,dir)*3.1);
 float spec=pow(max(dot(reflected,sunDir),0.),170.);
 col+=vec3(1.,.95,.82)*spec*1.9;
 float f=exp(-r*24.)*(.52+.48*sin(r*126.-t*9.));
 col=mix(col,vec3(.90,.95,.95),clamp(f*.52,0.,.78));
 float rim=min(.332-abs(p.x+.005),.263-abs(p.y-.074));
 col*=1.-.30*exp(-115.*max(rim,0.));
 gl_FragColor=vec4(grade(col*exposure),1.);
}
`;
const wet=`
 vec3 local=stoneP;
 vec3 axis=abs(n);
 vec2 q=axis.z>max(axis.x,axis.y)?local.xz:axis.y>axis.x?local.xy:local.zy;
 vec4 chips=texture2D(mineral,q*3.4);
 vec2 relief=chips.rg*2.-1.;
 vec3 tangent=axis.z>.72?vec3(1.,0.,0.):normalize(vec3(-n.y,n.x,.00001));
 float mask=(1.-smoothstep(.38,.48,local.y))*(1.-smoothstep(5.,15.,dist));
 float insideRim=min(.346-abs(local.x+.005),.27-abs(local.z-.074));
 float wetness=smoothstep(-.06,.009,insideRim)*(1.-smoothstep(.292,.354,local.y+.024*(chips.a-.5)));
 float waveLine=exp(-abs(local.y-.305)*99.)*smoothstep(-.079,.0,insideRim);
 float spray=exp(-length((local.xz-vec2(.069,.012))*vec2(8.,5.)))*.38;
 float film=mask*clamp(wetness+waveLine*.57+spray,.0,1.);
 color*=mix(vec3(1.),vec3(1.057,1.012,.896)*(.931+.42*(chips.a-.5)),mask);
 color*=vec3(1.022,1.026,.842);
 color=mix(color,vec3(dot(color,vec3(.3,.56,.14)))*vec3(1.095,.987,.824),.27);
 color*=1.-film*.49;
 rough=clamp(mix(rough,.28,film)+mask*(.09-.21*(chips.a-.5)),.18,.93);
 n=normalize(n+mask*.49*(tangent*relief.x+cross(n,tangent)*relief.y));
`;
export async function waterKit(root,R){
 const [a,b]=await Promise.all([loadImage('mineral',R),loadImage('sky',R)]);
 const clock={value:0},objects=[root,...root.children],orig=objects.map(x=>x.material);
 const ref=orig.map((m,i)=>{
  const uniforms={...m.uniforms,hemi:{value:b},mineral:{value:a},seconds:clock};
  let vs=m.vertexShader,fs=m.fragmentShader;
  if(i===2){
   vs='uniform float seconds;\n'+vs.replace('vec4 p=instanceMatrix*vec4(position,1.);',`
    float fall=clamp((.579-position.y)/.276,.0,1.);
    float phase=41.*pow(fall+.018,.6);
    float laminar=1.31*pow(1.+fall*7.5,-.25);
    float radial=laminar+(.019+.051*fall)*(sin(phase)+.37*cos(1.7*phase));
    vec3 point=position+normal*.004*(radial-1.);
    point.xz+=.00071*fall*vec2(sin(phase*.44),cos(phase*.33));
    vec4 p=instanceMatrix*vec4(point,1.);`);
  }
  if(!i){
   vs='varying vec3 stoneP;\n'+vs.replace('world=p.xyz;', 'stoneP=position;world=p.xyz;');
   fs='uniform sampler2D mineral;varying vec3 stoneP;\n'+fs.replace('float morning=',wet+'\n float morning=');
  }else fs=fs.slice(0,fs.indexOf('void main(){'))+common+(i===1?surface:stream);
  if(!i)fs=fastShadows(fs);
  return new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,uniforms});
 });
 const waterScene=new T.Scene();
 root.children.forEach((o,i)=>{const copy=new T.InstancedMesh(o.geometry,ref[i+1],1);copy.instanceMatrix=o.instanceMatrix;copy.frustumCulled=false;waterScene.add(copy)});
 return {waterScene,clock,enable(on){objects.forEach((o,i)=>{
  o.material=(on?ref:orig)[i];
  // Opaque pool is self-contained. Establish early Z for its bed and the hidden courtyard.
  o.renderOrder=on?(i===2?-4:i===1?-3:-2):0;
 })}}
}


