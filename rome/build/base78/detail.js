// Seamless close-up shader variant. Never edit the historical arena shader.
import {vert,frag} from './shaders.js';
function at(source,key,value){
 if(!source.includes(key))throw Error('Missing shader anchor '+key);
 return source.replace(key,value);
}
export const detailVert='varying float paletteId;\n'+at(vert,'cavity=floor','paletteId=code; cavity=floor');
const surface=`
 // World-aligned fine grain with distance fading. All maps are from ROMA.
 float blend=1.-smoothstep(24.,94.,dist);
 float fres=pow(1.-clamp(dot(v,n),0.,1.),4.);
 bool pool=abs(paletteId-24.)<.25;
 bool glassPane=abs(paletteId-26.)<.25;
 if(blend>.001 && (kind==1||kind==2||kind==4||kind==5)) {
   vec2 microUV=mat2(.86,.51,-.51,.86)*uv*2.65;
   vec2 crust=texture2D(t9,microUV).rg;
   float wear=clamp((crust.g-.2)*.75,-.22,.6);
   float grain=crust.r-.60;
   if(kind==1){
    color*=1.+blend*(grain*.17-wear*.095);
    rough+=blend*(wear*.105-grain*.09);
   }else if(kind==2&&!glassPane){
    vec3 vein=texture2D(t2,microUV*.57).rgb;
    color*=1.+blend*((vein-.82)*.24+grain*.12);
    rough+=blend*(wear*.15-grain*.16);
   }else if(kind==4){
    rough+=blend*(wear*.23-grain*.14);
    color*=1.+blend*(grain*.23-wear*.10);
   }else if(kind==5){
    float streak=texture2D(t5,uv*vec2(4.2,1.15)).r;
    color*=1.+blend*((streak-.63)*.38+grain*.12);
    rough+=blend*(streak-.6)*.19;
   }
   rough=clamp(rough,.13,.99);
 }
 if(world.x< -591.&&world.y>300.&&world.y<442.){
   vec2 off=world.xy-vec2(-667.,371.);
   vec2 local=vec2(dot(off,vec2(.773152,.63422)),dot(off,vec2(-.63422,.773152)));
   if(world.z<59.64&&(abs(paletteId-33.)<.25||abs(paletteId-107.)<.25)&&max(abs(local.x),abs(local.y))<44.){
    float span=abs(dot(n.xy,vec2(-.63422,.773152)))>.68?local.x:local.y;
    vec2 at=vec2(span,59.42-world.z);
    vec2 tile=at/vec2(2.43,.75);
    tile.x+=.5*mod(floor(tile.y),2.);
    vec2 border=(.5-abs(fract(tile)-.5))*vec2(2.43,.75);
    float px=max(fwidth(span),fwidth(at.y));
    float line=1.-smoothstep(.009,.03+min(.3,px),min(border.x,border.y));
    float seed=fract(sin(dot(floor(tile),vec2(10.71,41.223)))*2417.2);
    float grit=texture2D(t9,at*.37).r;
    vec3 brick=texture2D(t1,at*.233).rgb;
    float variation=abs(paletteId-107.)<.25?.945:1.;
    color=variation*vec3(.536,.384,.29)*brick*(.86+.26*seed+.53*(grit-.55));
    color*=1.-.49*line*(1.-smoothstep(.10,.43,px));
    color*=.76+.24*smoothstep(.0,.28,at.y);
    rough=.86;
   }
   if(abs(paletteId-79.)<.25&&world.z>84.){
    float course=texture2D(t4,local*vec2(.34,.15)).r;
    float age=texture2D(t9,local*.11).g;
    float patina=smoothstep(.41,.74,age+.14*(course-.5));
    color*=mix(vec3(.60,.55,.86),vec3(.38,.44,.72),.79*patina)*(.75+.37*course+.13*age);
    metal=.71;rough=.39+.21*patina;
   }
 }
 if(abs(world.y+246.)<9.&&(abs(paletteId-107.)<.25||abs(paletteId-91.)<.25)){
  float dust=texture2D(t9,uv*.63).r;
  color*=vec3(.855,.956,1.088)*(.836+.213*dust);
 }
 if(distance(world.xy,vec2(-119.,-31.))<35.&&abs(paletteId-80.)<.25){
   color*=vec3(.739,.708,1.14);rough=.32;metal=.66;
 }
 if(pool && n.z>.72) {
   color=mix(color,vec3(.083,.155,.142),.38);
   vec2 a=world.xy;
   vec2 ripple=vec2(sin(dot(a,vec2(17.7,7.1)))+.64*cos(a.y*31.),
                    cos(dot(a,vec2(-5.6,22.)))+.75*sin(a.x*27.2));
   n=normalize(n+vec3(.035*blend*ripple,0.));
   fres=pow(1.-clamp(dot(v,n),0.,1.),4.);
 }
`;
const sheen=`
 if(pool||glassPane){
   vec3 reflected=reflect(-v,n);
   vec3 sky=mix(vec3(.13,.19,.185),vec3(.52,.68,.91),smoothstep(-.03,.65,reflected.z));
   sky=mix(sky,vec3(.9,.59,.3),late*.68);
   float glint=pow(max(dot(reflected,sunDir),0.),190.)*vis;
   res=mix(res,sky,(pool?.085:.055)+fres*(pool?.51:.23))+sunlight*glint*.34;
 }
`;
export const detailFrag='varying float paletteId;\n'+at(at(frag,'float morning=',surface+'\n float morning='),'res*=exposure',sheen+'\n res*=exposure');

