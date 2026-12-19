// R16A. Model coordinates are in metres. Everything here belongs to the modern group.
// No palace textures, sun vectors or global exposure values are mutated by this module.
import * as THREE from '../vendor/three/build/three.module.js';

const functions = `
  uniform float sqIntensity;
  uniform vec2 sqBlockSize;
  uniform vec3 sqMortar;
  varying vec3 sqSite;
  varying vec3 sqFace;
  uniform sampler2D sqMineral;
  uniform vec2 sqTime;
  float salt(vec2 p) {
    vec3 a=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
    a+=dot(a,a.yzx+19.19);
    return fract((a.x+a.y)*a.z);
  }
  float sqFalloff(vec2 d) {return exp(-dot(d,d));}
  float sqLamp(vec2 p,vec2 base,float pitch,float last) {
    vec2 pos=base+vec2(0.,clamp(floor((p.y-base.y)/pitch+.5),0.,last)*pitch);
    return sqFalloff((p-pos)*vec2(.105,.13));
  }
  float sqPool(vec2 p) {
    return sqLamp(p,vec2(181.,1196.),56.,12.)+
           sqLamp(p,vec2(247.,1216.),64.,2.)+sqLamp(p,vec2(247.,1460.),64.,2.)+
           sqLamp(p,vec2(247.,1680.),80.,2.)+sqLamp(p,vec2(66.,1446.),120.,1.)+
           sqLamp(p,vec2(66.,1656.),190.,1.)+
           sqLamp(p,vec2(52.,1662.),178.,1.)+
           sqLamp(p,vec2(32.6,2081.69),100.,0.);
  }
  // Asymmetric warm wall washers with a lower output on the attic and rear walls.
  vec3 sqWash(vec3 p,vec3 N){
    float x=abs(p.x), h=p.y, q=abs(p.z-1402.);
    float f=0.,trim=0.;
    if(x>249. && q<178.){
      bool hall=p.x<0.;
      float a=hall?55.:63.;
      float pitch=hall?8.35:9.94545;
      float col=abs(fract(q/pitch)-.5)*pitch;
      float side=hall?1.: -1.;
      float front=clamp(.72+.36*N.x*side,.16,1.);
      float beam=exp(-col*col/(1.5+.36*h));
      float corner=sqFalloff(vec2((q-a)/10.,(h-13.)/15.));
      float up=exp(-max(0.,h-6.)*.048);
      float cornice=exp(-abs(h-(hall?30.:28.9))*.62);
      f=(.036+(.19+.67*up)*beam+.36*corner+.29*cornice)*front;
      f=mix(.056+.075*corner,f,smoothstep(4.45,5.42,h));
      f*=mix(.79,1.,smoothstep(.1,.87,abs(N.x)));
      f*=mix(.64,1.,1.-smoothstep(a+6.,a+26.,q))*(1.-.83*smoothstep(276.,299.,x));
      trim=.14*exp(-abs(h-(hall?36.:30.))*.70);
      if(h>39.5) f*=.34;
    }else if(x<108. && abs(p.z-1506.)<54.){
      f=.094+.33*exp(-abs(h-9.)*.135)+.21*exp(-abs(h-31.)*.32);
      f*=.43+.57*smoothstep(.4,6.,h);
    }else if(x<115. && abs(p.z-1751.)<98.){
      vec2 e=abs(p.xz-vec2(0.,1751.));
      float col=abs(fract(min(e.x,e.y)/8.29091)-.5);
      f=.041+.72*exp(-col*col*22.-max(0.,h-5.)*.064)+.25*exp(-abs(h-22.)*.51);
    }else if(x<67. && p.z>1919.){
      float beam=exp(-pow(abs(fract(x/7.)-.5)*3.5,2.));
      f=.088+.17*beam+.21*smoothstep(10.,16.,h);
      trim=.26*exp(-abs(h-12.)*.73);
      trim+=.42*exp(-abs(h-(p.z<2000.?21.4:26.))*.65);
    }
    return vec3(1.,.775,.53)*(f+trim)*(.61+.39*abs(N.y-1.));
  }
`;

const surface = `
  vec3 p=sqSite;
  vec3 N=sqFace*inversesqrt(max(dot(sqFace,sqFace),1.e-10));
  vec3 an=abs(N);
  float dist=length(vViewPosition);
  vec2 st=an.y>.71?p.xz:vec2(an.x>an.z?p.z:p.x,p.y);
  vec2 plan=vec2(abs(p.x),p.z);
  #ifdef SQ_RELIEF
    float base=diffuseColor.g;
    float avg=textureLod(map,vMapUv,4.).g;
    vec2 margin=min(vMapUv,1.-vMapUv);
    float edgeDist=min(margin.x,margin.y);
    float inside=smoothstep(.002,.026,edgeDist);
    float coarse=textureLod(map,vMapUv,6.2).g;
    float contrast=clamp(1.+.58*(base-.64)+1.23*(base-avg)+.61*(avg-coarse),.31,1.18);
    float ao=1.-.18*clamp((coarse-base)*3.2,0.,1.);
    diffuseColor.rgb=vec3(.615,.551,.449)*mix(.67,contrast*ao,inside);
  #endif
  #ifdef SQ_ENAMEL
    float gold=smoothstep(.13,.52,diffuseColor.g);
    diffuseColor.rgb*=mix(vec3(.96,.42,.35),vec3(1.,.69,.84),gold);
  #endif
  #ifdef SQ_LETTER
    float lettering=smoothstep(.093,.71,diffuseColor.r);
    vec2 ledge=min(vMapUv,1.-vMapUv);
    float edge=smoothstep(.001,.010,min(ledge.x,ledge.y*3.7));
    diffuseColor.rgb=mix(vec3(.82,.739,.584),vec3(.89,.502,.085),lettering);
    if(p.z<1600.) {
      // Exact linear-space match to mat_sq_monument_granite (0xd0cbbf) + granite grain!
      float stoneTex=texture2D(sqMineral,st*.14+vec2(.19,.41)).g;
      float stonePatina=texture2D(sqMineral,st*vec2(.30,.065)).g;
    vec3 shaftStone=vec3(.565,.521,.444)*(1.+(stoneTex-.13)*.96+.21*(stonePatina-.12));
    diffuseColor.rgb=mix(shaftStone,vec3(.691,.372,.061),lettering);
    float depthShadow=texture2D(map,vMapUv+vec2(.005,.0018)).r;
    diffuseColor.rgb*=(.51+.49*edge)*(1.-.48*depthShadow*(1.-lettering));
    }
  #endif
  float grain=0.;
  vec2 sqEdge=vec2(0.);
  float sqSeam=0.;
  #if defined(SQ_GRAIN)
    vec3 a=texture2D(sqMineral,st*.112+vec2(.251,.64)).rgb;
    float b=texture2D(sqMineral,mat2(.28,.17,-.17,.28)*st).g;
    float c=texture2D(sqMineral,st*vec2(3.47,3.26)).g;
    float field=texture2D(sqMineral,st*vec2(.017,.032)+vec2(.52,.09)).g;
    grain=clamp((a.g-.13)*1.15+(b-.13)*1.28+(c-.13)*2.35,-.43,.49);
    diffuseColor.rgb*=1.+grain*sqIntensity+clamp((field-.13)*.50,-.054,.061);
    diffuseColor.rgb+=vec3(.025,.008,-.019)*clamp((a.r-.16)*6.,-.7,.7);
    float nearWeight=1.-smoothstep(5.,42.,dist);
    vec2 grit=floor(st*245.);
    float mica=salt(grit);
    diffuseColor.rgb*=1.+(mica-.5)*.162*nearWeight;
    diffuseColor.rgb*=1.-.113*nearWeight*smoothstep(.90,.997,mica);
    #ifdef SQ_PAVE
      float splash=texture2D(sqMineral,st*.043).g;
      diffuseColor.rgb*=.93+clamp((splash-.128)*.94,-.12,.108);
      float contact=1.;
      if (plan.x>230.){
        float foot=abs(p.z-1402.)<54.?250.:268.;
        contact-=.36*exp(-abs(foot-plan.x)*1.45);
      }
      float strip=abs(p.z-1506.);
      contact-=.32*exp(-length(max(vec2(0.),vec2(plan.x,strip)-vec2(25.4,30.9)))*1.91);
      diffuseColor.rgb*=contact;
    #endif
    #ifdef SQ_LAWN
      // Rich layered Beijing lawn: subtle mower stripes + fine turf blade noise + chlorophyll variation
      float blade1=texture2D(sqMineral,st*vec2(1.85,1.92)+vec2(.13,.47)).g;
      float blade2=texture2D(sqMineral,st*vec2(.31,.29)+vec2(.61,.18)).g;
      float patchVar=texture2D(sqMineral,st*vec2(.045,.052)+vec2(.22,.77)).g;
      float stripe=.94+.065*sin(p.x*1.32);
      vec3 darkTurf=vec3(.072,.148,.044);
      vec3 warmTurf=vec3(.155,.248,.076);
      vec3 turf=mix(darkTurf,warmTurf,clamp(.35+(patchVar-.13)*3.2+(blade2-.13)*1.8,0.,1.));
      turf*=stripe*(.88+clamp((blade1-.13)*1.45,-.16,.20));
      diffuseColor.rgb=mix(turf,diffuseColor.rgb*vec3(.34,.48,.34),.24);
      float lane=plan.x<216.?191.5:239.;
      float centre=plan.x<216.?1196.:1201.;
      float zOff=p.z-centre;
      float z0=centre+clamp(floor(zOff/16.+.5),0.,42.)*16.;
      if(z0<1338.||z0>1471.){
        float radius=length(vec2(plan.x-lane,p.z-z0));
        diffuseColor.rgb*=1.-.56*exp(-radius*1.65)-.16*exp(-radius*.42);
      }
    #endif
    #ifdef SQ_ROAD
      // Authentic weathered urban Beijing asphalt: coarse aggregate + tire wheel-track darkening + curb gutter shadow
      float isNS = step(abs(plan.x-215.), 18.5) * step(1180., p.z) * step(p.z, 1890.);
      float uRoad = isNS > .5 ? (plan.x - 215.) : (p.z < 1500. ? (p.z - 1153.) : (p.z - 1906.));
      float agg1=texture2D(sqMineral,st*vec2(2.6,2.6)+vec2(.37,.81)).g;
      float agg2=texture2D(sqMineral,st*vec2(.19,.21)+vec2(.11,.53)).g;
      float track=exp(-pow(abs(fract((abs(uRoad)-1.6)/3.6)-.5),2.)*22.)*.14;
      float gutter=smoothstep(13.5,16.2,abs(uRoad))*isNS*.16;
      diffuseColor.rgb*=(.92+.18*(agg1-.13)+.22*(agg2-.13)-track-gutter);
      diffuseColor.rgb*=1.+grain*.24;
    #endif
    #ifdef SQ_COURSE
      vec2 unit=sqBlockSize;
      #ifdef SQ_SHAFT
        // Natural cloudy vertical blue-grey marble veining on Great Hall columns (07_great_hall_front_1.jpg)
        float angCol = atan(N.z, N.x + 1e-5);
        float vein1=texture2D(sqMineral,vec2(angCol*.45+p.z*.08,p.y*.065)).g;
        float vein2=texture2D(sqMineral,vec2(angCol*.85-p.x*.06,p.y*.14+.3)).r;
        float marbleCloud=clamp((vein1-.13)*2.4+(vein2-.14)*1.6,-.26,.22);
        diffuseColor.rgb*=mix(vec3(.88,.92,.96),vec3(1.06,1.07,1.08),clamp(.5+1.27*marbleCloud,0.,1.));
        st=vec2(.5,p.y-6.97);
      #endif
      vec2 cell=st/unit;
      vec2 pixel=max(fwidth(st),vec2(.0006));
      cell.x+=mod(floor(cell.y),2.)*sqMortar.z;
      vec2 edge=(fract(cell+.5)-.5)*unit;
      vec2 joints=(1.-smoothstep(vec2(sqMortar.x)-pixel*.31,vec2(sqMortar.x)+pixel*.67,abs(edge)))
                   *min(vec2(1.),vec2(sqMortar.x*2.35)/pixel);
      sqSeam=max(joints.x,joints.y);
      sqEdge=joints*sign(edge);
      float slab=salt(floor(cell))-.5;
      float fade=1.-smoothstep(.24,1.05,max(pixel.x/unit.x,pixel.y/unit.y));
      diffuseColor.rgb*=1.+vec3(.075,.071,.069)*slab*fade;
      diffuseColor.rgb*=1.-sqSeam*sqMortar.y;
      diffuseColor.rgb*=1.+.11*(sqEdge.y-.41*sqEdge.x);
      #ifdef SQ_PAVE
        vec2 joint=(fract(st/32.+.5)-.5)*32.;
        vec2 band=1.-smoothstep(.12-pixel*.5,.12+pixel*.5,abs(joint));
        diffuseColor.rgb*=1.-.118*max(band.x,band.y);
      #endif
    #endif
    #ifdef SQ_PAVE
      // Recessed tree pits on the stone aprons. The centre points follow the
      // three surveyed rows and the six offset tree groups in the builders.
      if(an.y>.9 && p.y<.36) {
        float radial=100.;
        if (plan.x>247. && plan.x<265.) {
          vec2 corner=vec2(plan.x,abs(p.z-1402.));
          if(corner.y>66. && corner.y<121.) {
            radial=min(length(corner-vec2(257.,70.)),length(corner-vec2(251.,78.)));
            radial=min(radial,min(length(corner-vec2(260.,83.)),length(corner-vec2(254.,92.))));
            radial=min(radial,min(length(corner-vec2(258.,105.)),length(corner-vec2(254.,117.))));
          }
        } else if(plan.x<49. && abs(p.z-1946.)<22.){
          float trunk=14.5+7.*clamp(round((plan.x-14.5)/7.),0.,4.);
          radial=length(vec2(plan.x-trunk,abs(p.z-1946.)-17.5));
        } else if(plan.x>71. && plan.x<97. && abs(p.z-1751.)<117.){
          float lane=plan.x>84.?92.:76.;
          float base=lane>84.?1642.:1648.;
          float axis=base+15.*clamp(round((p.z-base)/15.),0.,14.);
          if(lane>84.||abs(axis-1757.)>48.) radial=length(vec2(plan.x-lane,p.z-axis));
        }
        float aa=clamp(dist*.00075,.008,.24);
        diffuseColor.rgb*=1.-.33*exp(-radial*.94);
        vec3 soil=vec3(.043,.031,.019)*(.94+grain);
        float edge=smoothstep(.84-aa,.84+aa,radial);
        diffuseColor.rgb=mix(mix(soil,vec3(.104,.091,.077),edge),
          diffuseColor.rgb,smoothstep(.97-aa,.97+aa,radial));
      }
    #endif
    #ifdef SQ_PLAQUE_STONE
      if(plan.x<6. && abs(p.z-1506.)<5. && p.y>11.){
        float patina=texture2D(sqMineral,st*vec2(.30,.065)).g;
        diffuseColor.rgb*=vec3(.99,.97,.935)*(1.-.19*exp(-abs(p.y-33.12)*1.01)+.19*(patina-.12));
      }
    #endif
    #ifdef SQ_BLOCK
      float h=p.y;
      float z=abs(p.z-1402.);
      float eave=p.x<0.?(z<64.?36.1:(z<136.?25.5:28.9)):(z<55.?28.9:(z<71.5?35.7:25.1));
      float d=eave-h;
      float rain=texture2D(sqMineral,st*vec2(.53,.034)).g;
      float soil=(1.-smoothstep(4.5,6.+2.*grain,h))*.135;
      float under=step(0.,d)*exp(-d*.97);
      if(abs(p.x)>240. && z<172.){
        float portal=p.x<0.?29.90:28.9;
        float t=portal-h;
        float recess=smoothstep(271.,278.,abs(p.x))*step(z,52.)*step(0.,t);
        diffuseColor.rgb*=1.-.38*recess;
        diffuseColor.rgb*=1.-.28*exp(-abs(t)*1.15)*step(0.,t)*step(z,48.);
        diffuseColor.rgb*=1.-.36*under-soil;
        diffuseColor.rgb*=1.-.19*exp(-abs(h-4.92)*1.58);
        diffuseColor.rgb*=1.-clamp(rain-.13,0.,.25)*(.125+.4*under+.3*soil);
      }
    #endif
    #ifdef SQ_BRUSH
      float brush=texture2D(sqMineral,st*vec2(.43,6.8)).g;
      diffuseColor.rgb*=.87+brush;
    #endif
  #endif
  #ifdef SQ_TOWER
    float centerZ=p.z<2000.?1946.:2061.;
    float inside=abs(p.z-centerZ);
    float recess=1.-smoothstep(9.,15.,inside);
    if(abs(p.x)<4.4 && p.y<10. && an.z<.6) diffuseColor.rgb*=1.-.78*recess;
    if(p.y>14.6 && abs(p.x)<26.){
      float eaveDist=min(abs(p.y-20.),min(abs(p.y-29.9),abs(p.y-35.8)));
      diffuseColor.rgb*=1.-.35*exp(-eaveDist*.63);
    }
    diffuseColor.rgb*=1.-.19*exp(-max(0.,p.y-.4)*.52);
    #ifdef SQ_BATTLEMENT
      vec2 site=vec2(an.x>an.z?p.z:p.x,p.y);
      float area=texture2D(sqMineral,site*vec2(.022,.055)).g;
      float streaks=texture2D(sqMineral,site*vec2(.22,.038)).g;
      diffuseColor.rgb*=vec3(.92,.91,.87)*(.97+clamp((area-.13)*1.58+(streaks-.13)*.84,-.2,.19));
    #endif
  #endif
  #ifdef SQ_GLASS
    // Restrained dark smoked architectural glass (eliminates neon swimming-pool blue look!)
    vec3 ray=reflect(normalize(p-cameraPosition),N);
    float sky=smoothstep(-.18,.48,ray.y);
    float sheet=salt(floor(st*vec2(.73,.56)));
    float reflection=texture2D(sqMineral,ray.xy*vec2(.84,.68)+ray.zy*vec2(.51,1.42)).g;
    float flare=.56*sky+.24*reflection+.06*sheet;
    float horizon=.013+.016*sin(ray.z*50.)+.044*texture2D(sqMineral,ray.zy*7.).r;
    float treeLine=1.-smoothstep(horizon-.013,horizon+.01,ray.y);
    flare*=1.-.52*treeLine;
    // Calibrated per building: Great Hall deep slate-blue, National Museum smoked dark teal-charcoal, Memorial dark bronze-grey
    float skyRise=smoothstep(-.25,.26,ray.y);
    float shadeRoll=1.-.61*smoothstep(19.,26.,p.y);
    vec3 glassTint=mix(vec3(.025,.042,.056),vec3(.251,.39,.56),clamp(.19+flare+.22*skyRise,0.,1.))*shadeRoll;
    if(p.x>120.) glassTint=mix(vec3(.011,.020,.027),vec3(.041,.065,.084),flare)*shadeRoll;
    else if(abs(p.x)<120.) glassTint*=vec3(.31,.395,.36);
    // Subtle dark interior bay depth (recessed floor bands behind glass)
    float floorBand = smoothstep(.12,.22,abs(fract((p.y-5.0)/5.2)-.5));
    glassTint *= (.78 + .22 * floorBand);
    float rim=1.-abs(dot(normalize(cameraPosition-p),N));
    glassTint+=pow(clamp(rim,0.,1.),3.2)*vec3(.09,.12,.14);
    glassTint*=1.-.28*treeLine;
    vec3 evening=mix(vec3(.036,.038,.056),vec3(.22,.13,.075),flare);
    vec3 glazing=mix(glassTint,evening,sqTime.y);
    float shadow=smoothstep(21.,28.,p.y)*.42+exp(-abs(p.y-5.)*.33)*.34;
    glazing*=(1.-.72*shadow)*(.84+.16*smoothstep(.028,.18,reflection));
    diffuseColor.rgb*=.48+flare*.42;
  #endif
`;

const light = `
  #ifdef SQ_LETTER
    totalEmissiveRadiance+=vec3(.35,.188,.03)*lettering*(.19+.87*sqTime.x);
  #endif
  #ifdef SQ_GLASS
    float nightWindow=.016+pow(sheet,5.)*.017;
    totalEmissiveRadiance+=mix(glazing*(p.x>120.?.695:.58),vec3(1.,.78,.55)*nightWindow*.71,sqTime.x);
  #elif defined(SQ_ROAD) || defined(SQ_PAVE) || defined(SQ_LAWN)
    if(sqTime.x>0.) {
      float lamp=sqPool(plan);
      float pool=sqFalloff(vec2((plan.x-260.)/24.,(p.z-1402.)/71.))+
        .52*sqFalloff(vec2(plan.x/58.,(p.z-1506.)/50.))+
        .46*sqFalloff(vec2(plan.x/83.,(p.z-1751.)/86.));
      totalEmissiveRadiance+=vec3(1.,.78,.55)*diffuseColor.rgb*(lamp*1.38+pool*.158)*sqTime.x;
    }
  #else
    if(sqTime.x>0.) {
      vec3 wash=sqWash(p,N);
      float attenuation=(abs(p.x)<75. && abs(p.z-1751.)<77.)?.62:1.;
      #ifdef SQ_TOWER
        attenuation=mix(.36,1.,abs(N.z));
        if(p.y<10.)attenuation*=smoothstep(2.4,5.1,abs(p.x));
      #endif
      totalEmissiveRadiance+=diffuseColor.rgb*wash*sqTime.x*.63*attenuation;
      #ifdef SQ_METAL
        totalEmissiveRadiance+=diffuseColor.rgb*sqTime.x*vec3(.114,.092,.067);
      #endif
    }
    #ifdef SQ_LIT_RAIL
      totalEmissiveRadiance+=diffuseColor.rgb*.15;
    #endif
    #ifdef SQ_GREEN
      totalEmissiveRadiance+=diffuseColor.rgb*.125*(1.-sqTime.x);
    #endif
    #ifdef SQ_GLAZE
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(.85,.64,.38)*sqTime.x*.15;
    #endif
  #endif
`;

export function finishSquare(bank,mats) {
  const ash=bank.materials.mat_bj_hanbaiyu;
  const fast=bank.tier==='fast';
  const clock=new THREE.Vector2(0,0);
  const unlit = new Set(['lamp_globe','pine','foliage_cedar','bark','flower_gold','flower_red','lane_white','lane_yellow','subway_sign','security_sign','hedge']);
  for(const face of ['n1_left','n2_center','n3_right','e1','e2','s1_left','s2_center','s3_right','w1','w2']){
    mats['mat_sq_sculpt_'+face]=new THREE.MeshStandardMaterial({roughness:.79,metalness:.016,envMapIntensity:.62});
  }
  const profiles={
    // Warm, non-bleached real Beijing sunlight calibration (returning to R16's dignified warmth!)
    // [hex, roughness, mineralVariation, courseW, courseH, mortarRadius, mortarContrast, stagger]
    zy_rail:[0xb83522,.59,.38],
    zy_cyan:[0x2a696c,.63,.28],
    zy_blue:[0x214164,.70,.28],
    zy_brick:[0x81796f,.86,.42,.68,.192,.010,.48,.5],
    vault:[0x8c877c,.86,.48],
    arch:[0xdcd5c8,.77,.18],
    plaza_granite:[0x968c80,.86,.42,1.2,.8,.008,.66,0],
    plaza_curb:[0x9c9388,.86,.38,1.5,.65,.008,.50,0],
    asphalt:[0x383a3f,.90,.68],
    monument_granite:[0xaaa9a3,.79,.36,1.84,.813,.008,.39,.5],
    monument_base:[0xc8b9a4,.82,.36,1.67,.75,.008,.50,.5],
    hanbaiyu:[0xcfc7b8,.76,.28],
    memorial_stone:[0xceb997,.76,.26,1.55,.84,.008,.42,.5],
    memorial_col:[0xe2ded2,.72,.22,1.2,2.8,.006,.16,0],
    daduhe_red:[0x5e2e2b,.42,.48,1.49,.65,.008,.48,.5],
    gh_stone:[0xcbb59e,.78,.29,1.84,.84,.006,.27,.5],
    gh_frieze:[0xb1b4a2,.84,.32],
    gh_relief:[0x746143,.69,.36],
    gh_marble_col:[0xc7c4be,.61,.54,1.0,2.4,.008,.29,0],
    gh_col_base:[0x713f40,.43,.55],
    petals:[0xd2c8b6,.72,.24],
    nm_stone:[0xc9b99f,.81,.31,1.74,.735,.009,.44,.5],
    nm_col:[0xcbbca7,.75,.28,2.55,2.4,.007,.22,0],
    carving:[0xa49883,.80,.34],
    badge:[0xe5e0d3,.81,.29],
    stair_lip:[0xb1a798,.78,.30,1.66,.75,.007,.40,0],
    carved_shadow:[0x716655,.86,.24],
    bronze_trim:[0x322624,.38,.36],
    door_brass:[0xac8b5e,.38,.31],
    roof_edge:[0x695242,.42,.26],
    nm_bronze_roof:[0x495045,.41,.37,4.2,4.2,.018,.48,0],
    gh_glaze_green:[0x255740,.38,.34],
    gh_glaze_yellow:[0xa56c28,.36,.38],
    nm_frieze:[0x1e3c32,.58,.36],
    leaf_tip:[0x3c6b50,.42,.32],
    drip:[0x9a5c1d,.42,.36],
    memorial_roof:[0xdba04a,.245,.25],
    security_roof:[0x3b4856,.52,.28,2.0,2.0,.012,.35,0],
    security_wall:[0xc2bbb0,.78,.26,1.2,.6,.007,.35,0],
    subway_blue:[0x1d4e89,.45,.20],
    subway_wall:[0xb7a492,.74,.31,1.0,.5,.007,.40,0],
    green_roof:[0x48643e,.92,.55],
    e_sand:[0xc6ae88,.72,.28,1.04,.454,.009,.33,.49],
    e_door:[0x304350,.28,.31],
    d_sash:[0x885745,.44,.22],
    d_curb:[0xa39381,.82,.3,1.44,.77,.007,.29,.5],
    d_ivory:[0xeee3ce,.66,.13],
    d_joint:[0x935122,.53,.17],
    station_brick:[0x86473b,.84,.46,.45,.14,.008,.48,.5]
  };
  for(const [k,v] of Object.entries(profiles)){
    const mat = new THREE.MeshStandardMaterial({
      color:v[0],roughness:v[1],metalness:.012,vertexColors:true,
      envMapIntensity:.56,side:/glaze|drip|leaf_tip|memorial_roof|arch|monument_granite|zy_blue|zy_cyan/.test(k)?THREE.DoubleSide:THREE.FrontSide
    });
    if(k==='gh_marble_col') mat.envMapIntensity=.72;
    if(k==='memorial_roof'){ mat.envMapIntensity=1.13; mat.metalness=.092; }
    if(k==='gh_relief'){ mat.metalness=.22; mat.envMapIntensity=.62; }
    if(!fast && ash.normalMap){
      mat.normalMap=ash.normalMap;
      mat.normalScale.setScalar(k==='asphalt' ? .44 : (k==='zy_brick' ? .24 : v[2]*.38));
    }
    if(/bronze|brass|roof_edge/.test(k)){
      mat.metalness=.59; mat.envMapIntensity=1.02;
    }
    mats['mat_sq_'+k]=mat;
  }
  mats.mat_sq_pine=bank.materials.mat_bj_pine_needle.clone();
  const spruce=mats.mat_sq_foliage_cedar;
  spruce.color.setHex(0xeaf3db).multiplyScalar(1.60);
  spruce.alphaTest=.22;
  mats.mat_sq_pine.color.setHex(0xf0f5de).multiplyScalar(1.67);
  mats.mat_sq_pine.alphaTest=.17;
  // Needle sprays carry a secondary cutout for fine offshoots. Blend back
  // to the averaged alpha far from the camera to keep the skyline stable.
  for(const mat of [spruce,mats.mat_sq_pine]){
    mat.alphaToCoverage=false;
    mat.alphaTest=.32;
    mat.envMapIntensity=.84;
    mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <map_fragment>',`#include <map_fragment>
          float tips=1.-smoothstep(.03,.95,vMapUv.y);
          float atten=1.-smoothstep(28.,175.,length(vViewPosition));
          vec2 fineUv=mat2(3.8,-1.9,2.3,5.9)*vMapUv;
          vec4 twigs=textureGrad(map,fract(fineUv),dFdx(fineUv),dFdy(fineUv));
          float vein=1.-smoothstep(.013,.061,abs(vMapUv.x-.50));
          float cluster=clamp(twigs.a*(.72+twigs.g*3.2),0.,1.);
          diffuseColor.a*=mix(1.,max(vein,cluster),atten);
          float blade=clamp(.44+3.9*twigs.g,.50,1.38);
          diffuseColor.rgb*=mix(vec3(1.),vec3(1.25,1.04,.91)*blade,atten*.91);
          diffuseColor.rgb*=.82+.32*tips;
        `)
        .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
          vec3 up=mat3(viewMatrix)*vec3(0.,1.,0.);
          normal=normalize(normal*(.53+.26*blade)+up*(.68+.48*twigs.g));
        `)
        .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
          reflectedLight.directDiffuse*=.64;
          #if NUM_HEMI_LIGHTS > 0
            reflectedLight.indirectDiffuse+=diffuseColor.rgb*hemisphereLights[0].skyColor*(.19+.135*tips);
          #endif
        `);
    };
  }
  const grass=bank.materials.mat_bj_jingshan_hill;
  mats.mat_sq_lawn=new THREE.MeshStandardMaterial({map:grass.map,roughness:.97,vertexColors:true});
  mats.mat_sq_lawn.color.setRGB(.68,.93,.56);
  if(!fast&&grass.normalMap){
    mats.mat_sq_lawn.normalMap=grass.normalMap;
    mats.mat_sq_lawn.normalScale.setScalar(.33);
  }
  mats.mat_sq_glass_dark.color.setHex(0x0d1822);
  mats.mat_sq_glass_dark.envMapIntensity=.72;
  mats.mat_sq_glass_dark.roughness=.15;
  mats.mat_sq_glass_dark.metalness=.55;
  mats.mat_sq_nm_crest_red.color.setHex(0xb8121f);
  for(const [name,mat] of Object.entries(mats)){
    const k=name.slice(7);
    mat.name=name;
    if(mat.isMeshBasicMaterial||unlit.has(k)) continue;
    if(k==='zy_grey_tile') {
      mat.normalScale?.setScalar(.28);
      mat.color.multiplyScalar(.96);
    }
    if(k.startsWith('zy_') && !/plaque|brick/.test(k)) mat.side=THREE.DoubleSide;
    const v=profiles[k];
    const flags={};
    if(k==='f_satin'){
      mat.emissive.setHex(0x93886d);mat.emissiveIntensity=.24;mat.envMapIntensity=1.18;
    }
    if(k==='memorial_plaque' || k==='e_front' || k==='e_back'){
      flags.SQ_GILT=1;
      mat.metalness=.715; mat.roughness=.225;mat.envMapIntensity=1.46;
      mat.color.setHex(0xffd26d);mat.emissive.setHex(0xb98029);mat.emissiveIntensity=.24;
    }
    if(k==='memorial_roof')flags.SQ_CERAMIC=1;
    if(v){
      flags.SQ_GRAIN=1;
      if(v.length>3){
        flags.SQ_COURSE=1;
      }
      if(/^(gh_stone|nm_stone|nm_col|gh_marble_col|petals)$/.test(k))flags.SQ_BLOCK=1;
      if(k==='monument_granite')flags.SQ_PLAQUE_STONE=1;
      if(k==='gh_marble_col')flags.SQ_SHAFT=1;
      if(k.startsWith('plaza')) flags.SQ_PAVE=1;
      if(k==='asphalt') flags.SQ_ROAD=1;
      if(/glaze_green|leaf_tip/.test(k))flags.SQ_GREEN=1;
      if(/glaze|memorial_roof|drip/.test(k))flags.SQ_GLAZE=1;
      if(/bronze|brass|roof_edge/.test(k))flags.SQ_BRUSH=1;
    }
    if(k.startsWith('zy_')||k==='vault')flags.SQ_TOWER=1;
    if(k==='zy_rail'||k==='zy_plaque')flags.SQ_LIT_RAIL=1;
    if(k==='zy_brick')flags.SQ_BATTLEMENT=1;
    if(k==='lawn'){flags.SQ_LAWN=1;flags.SQ_GRAIN='0.92';}
    if(k==='glass_dark'||k==='e_door')flags.SQ_GLASS=1;
    if(k.startsWith('sculpt_')) flags.SQ_RELIEF=1;
    
    if(k==='gh_emblem')flags.SQ_ENAMEL=1;
    if(/gold_metal|brass|emblem|crest_red/.test(k))flags.SQ_METAL=1;
    mat.defines={...mat.defines,...flags};
    mat.userData={...(mat.userData||{}),sqFlags:flags,sqProfile:v||null};
    mat.onBeforeCompile=shader=>{
      shader.uniforms.sqIntensity={value:v?v[2]:.92};
      if(flags.SQ_COURSE){
        shader.uniforms.sqBlockSize={value:new THREE.Vector2(v[3],v[4])};
        shader.uniforms.sqMortar={value:new THREE.Vector3(v[5],v[6],v[7])};
      }
      shader.uniforms.sqMineral={value:ash.map};
      shader.uniforms.sqTime={value:clock};
      shader.vertexShader='varying vec3 sqSite; varying vec3 sqFace;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\n sqSite=position; sqFace=normal;');
      shader.fragmentShader=functions+shader.fragmentShader
        .replace('#include <map_fragment>','#include <map_fragment>\n'+surface)
        .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
          roughnessFactor=clamp(roughnessFactor+grain*.12+sqSeam*.22,.08,1.);`)
        .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
          #ifdef SQ_LETTER
            metalnessFactor=mix(.036,.71,lettering);
            roughnessFactor=mix(.72,.28,lettering);
          #endif
          #ifdef SQ_ENAMEL
            metalnessFactor=mix(.12,.62,gold);
            roughnessFactor=mix(.35,.29,gold);
          #endif`)
        .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
          #ifdef SQ_COURSE
            vec3 axes=an.y>.71?vec3(sqEdge.x,0.,sqEdge.y):(an.x>an.z?vec3(0.,sqEdge.y,sqEdge.x):vec3(sqEdge,0.));
            normal=normalize(normal-.18*mat3(viewMatrix)*axes);
          #endif`)
        // Never feed nonfinite HDR samples to the bloom chain. Keep this
        // safeguard local to the square, including custom cut-stone materials.
        .replace('#include <opaque_fragment>',`
          if(any(isnan(outgoingLight))||any(isinf(outgoingLight))) outgoingLight=diffuse*.26;
          #ifdef SQ_PLAQUE_STONE
            float lightness=dot(outgoingLight, vec3(.2126,.7152,.0722));
            outgoingLight=vec3(1.02,1.,.945)*mix(.29,clamp(lightness,.05,.80),.46)*(1.-.70*sqTime.x);
          #endif
          #ifdef SQ_GILT
            float goldEdge=smoothstep(.19,.93,an.z);
            float gleam=.5+.5*sin(13.7*p.y+.62*(p.x+p.z)+5.*normal.x+3.*normalize(vViewPosition).y);
            vec3 foil=vec3(1.,.646,.174)*(.48+.64*gleam)+vec3(.95,.84,.51)*pow(gleam,12.)*.97;
            outgoingLight=mix(outgoingLight,foil*(1.-.53*sqTime.x),.46*goldEdge)*mix(.62,1.,goldEdge);
          #endif
          #ifdef SQ_CERAMIC
            vec3 eyeDirection=normalize(cameraPosition-p);
            float rim=pow(1.-clamp(abs(dot(eyeDirection,N)),0.,1.),3.);
            outgoingLight+=vec3(.27,.176,.067)*rim*(1.-.81*sqTime.x);
          #endif
          #ifdef SQ_RELIEF
            outgoingLight*=vec3(1.08,1.,.927);
          #endif
          #include <opaque_fragment>`)
        .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+light);
    };
  }
  return mood=>clock.set(mood==='night'?1:0,mood==='sunset'?1:0);
}

