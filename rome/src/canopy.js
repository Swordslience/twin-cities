import * as T from 'three';
import {detailFrag,detailVert} from './detail.js';

// Only receives cypresses, umbrella pines and outer tree belts. Keep the native wood palette.
const needles=`
 bool cypress=paletteId>=13.75&&paletteId<17.5;
 bool pine=paletteId>=159.75&&paletteId<163.5;
 bool leaf=cypress||pine||(paletteId>=112.75&&paletteId<120.5);
 if(leaf){
  vec3 a=abs(n);
  vec2 pos=a.z>max(a.x,a.y)?vec2(world.x,-world.y):a.x>a.y?vec2(world.y,world.z):vec2(world.x,world.z);
  vec2 q=pos*(cypress?vec2(.415,.315):vec2(.25,.28));
  vec4 plant=texture2D(needleMap,q*(pine||cypress?1.:.41));
  float shade=cypress?plant.r:plant.g;
  float coverage=cypress?plant.b:plant.a;
  float close=1.-smoothstep(54.,236.,dist);
  shade*=mix(.72,1.,coverage);
  float var=clamp((shade-.41)*2.24,-.69,1.05);
  vec3 baseColor=cypress?vec3(.076,.119,.034):vec3(.082,.126,.042);
  color=mix(color,baseColor,.49)*vec3(.40,.46,.42)*(1.+var*(.74+.51*close));
  vec3 towards=normalize(vec3(world.xy-crownPos.xy,.82));
  n=normalize(mix(n,normalize(towards+vec3(.0,.0,.51+var)),cypress?.80:pine?.49:.62));
  rough=.88;cloth=.14;
 }else{
  color*=texture2D(t5,uv).r*1.56;
 }
`;
const vertexShader='varying vec3 crownPos;\n'+detailVert.replace('world=p.xyz;', 'crownPos=(instanceMatrix*vec4(.5,.5,.5,1.)).xyz;float id=mod(mid,256.);if(id>=14.&&id<=17.)p.xy=mix(p.xy,crownPos.xy,.17*(1.-smoothstep(53.,161.,distance(p.xyz,cameraPosition))));world=p.xyz;');
const fragmentShader='varying vec3 crownPos;\nuniform sampler2D needleMap;\n'+detailFrag.slice(0,detailFrag.indexOf('if(kind==0'))+needles+
 detailFrag.slice(detailFrag.indexOf('float morning=')).replace(/if\(pool\|\|glassPane\)[\s\S]+?res\*=exposure/,'res*=exposure');
export function leafMaterial(texture,U){
 return new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{...U,needleMap:{value:texture}},side:T.DoubleSide});
}

