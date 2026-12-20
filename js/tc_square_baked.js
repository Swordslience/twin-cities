// R22 baked-square: lightweight Lambert-compatible noon detail overlay for Tiananmen Square.
// Reuses the same noise atlas and world-space formulas as finishSquare, but drops
// PBR lighting, night lights, window washes and heavy multi-tap sampling.
import * as THREE from '../vendor/three/build/three.module.js';

const VERT_PRELUDE = 'varying vec3 bqSite; varying vec3 bqFace;\n';
const FRAG_PRELUDE = `
uniform sampler2D bqMineral;
uniform float bqIntensity;
uniform vec2 bqBlockSize;
uniform vec3 bqMortar;
varying vec3 bqSite;
varying vec3 bqFace;
float bqSalt(vec2 p){ vec3 a=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787)); a+=dot(a,a.yzx+19.19); return fract((a.x+a.y)*a.z); }
`;

const SURFACE = `
  vec3 bp=bqSite;
  vec3 bN=bqFace*inversesqrt(max(dot(bqFace,bqFace),1.e-10));
  vec3 ban=abs(bN);
  float bDist=length(vViewPosition);
  vec2 bSt=ban.y>.71?bp.xz:vec2(ban.x>ban.z?bp.z:bp.x,bp.y);
  vec2 bPlan=vec2(abs(bp.x),bp.z);
  float bGrain=0.;
  float bSeam=0.;
  float bTile=0.;
  #ifdef BQ_GRAIN
    vec3 ba=texture2D(bqMineral,bSt*.112+vec2(.251,.64)).rgb;
    float bb=texture2D(bqMineral,mat2(.28,.17,-.17,.28)*bSt).g;
    float bc=texture2D(bqMineral,bSt*vec2(3.47,3.26)).g;
    float bf=texture2D(bqMineral,bSt*vec2(.017,.032)+vec2(.52,.09)).g;
    bGrain=clamp((ba.g-.13)*1.15+(bb-.13)*1.28+(bc-.13)*2.35,-.43,.49);
    diffuseColor.rgb*=1.+bGrain*bqIntensity+clamp((bf-.13)*.50,-.054,.061);
    diffuseColor.rgb+=vec3(.025,.008,-.019)*clamp((ba.r-.16)*6.,-.7,.7);
    float bNear=1.-smoothstep(5.,42.,bDist);
    float bMica=bqSalt(floor(bSt*245.));
    diffuseColor.rgb*=1.+(bMica-.5)*.162*bNear;
    diffuseColor.rgb*=1.-.113*bNear*smoothstep(.90,.997,bMica);
    #ifdef BQ_PAVE
      float splash=texture2D(bqMineral,bSt*.043).g;
      diffuseColor.rgb*=.93+clamp((splash-.128)*.94,-.12,.108);
      float contact=1.;
      if(bPlan.x>230.){
        float foot=abs(bp.z-1402.)<54.?250.:268.;
        contact-=.36*exp(-abs(foot-bPlan.x)*1.45);
      }
      float strip=abs(bp.z-1506.);
      contact-=.32*exp(-length(max(vec2(0.),vec2(bPlan.x,strip)-vec2(25.4,30.9)))*1.91);
      diffuseColor.rgb*=contact;
      if(ban.y>.9){
        vec2 joint=abs(fract(bp.xz/32.+.5)-.5)*32.;
        vec2 pxf=max(fwidth(bp.xz),vec2(.003));
        vec2 band=1.-smoothstep(.10-pxf*.4,.10+pxf*.5,joint);
        diffuseColor.rgb*=1.-.14*max(band.x,band.y);
      }
    #endif
    #ifdef BQ_LAWN
      float blade1=texture2D(bqMineral,bSt*vec2(1.85,1.92)+vec2(.13,.47)).g;
      float blade2=texture2D(bqMineral,bSt*vec2(.31,.29)+vec2(.61,.18)).g;
      float patchVar=texture2D(bqMineral,bSt*vec2(.045,.052)+vec2(.22,.77)).g;
      float stripe=.94+.065*sin(bp.x*1.32);
      vec3 darkTurf=vec3(.096,.179,.068);
      vec3 warmTurf=vec3(.204,.297,.120);
      vec3 turf=mix(darkTurf,warmTurf,clamp(.35+(patchVar-.13)*3.2+(blade2-.13)*1.8,0.,1.));
      turf*=stripe*(.88+clamp((blade1-.13)*1.45,-.16,.20));
      diffuseColor.rgb=turf;
      float lane=bPlan.x<216.?191.5:239.;
      float centre=bPlan.x<216.?1196.:1201.;
      float zOff=bp.z-centre;
      float z0=centre+clamp(floor(zOff/16.+.5),0.,42.)*16.;
      if(z0<1338.||z0>1471.){
        float radius=length(vec2(bPlan.x-lane,bp.z-z0));
        diffuseColor.rgb*=1.-.56*exp(-radius*1.65)-.16*exp(-radius*.42);
      }
    #endif
    #ifdef BQ_ROAD
      float isNS=step(abs(bPlan.x-215.),18.5)*step(1180.,bp.z)*step(bp.z,1890.);
      float uRoad=isNS>.5?(bPlan.x-215.):(bp.z<1500.?(bp.z-1153.):(bp.z-1906.));
      float agg1=texture2D(bqMineral,bSt*vec2(2.6,2.6)+vec2(.37,.81)).g;
      float agg2=texture2D(bqMineral,bSt*vec2(.19,.21)+vec2(.11,.53)).g;
      float track=exp(-pow(abs(fract((abs(uRoad)-1.6)/3.6)-.5),2.)*22.)*.14;
      float gutter=smoothstep(13.5,16.2,abs(uRoad))*isNS*.16;
      diffuseColor.rgb*=(.92+.18*(agg1-.13)+.22*(agg2-.13)-track-gutter);
      diffuseColor.rgb*=vec3(1.10,1.04,1.13);
      diffuseColor.rgb*=vec3(1.05,1.03,1.09);
      diffuseColor.rgb*=vec3(1.12,1.11,1.19);
      diffuseColor.rgb*=1.+bGrain*.24;
    #endif
    #ifdef BQ_COURSE
      vec2 unit=bqBlockSize;
      vec2 cell=bSt/unit;
      vec2 px=max(fwidth(bSt),vec2(.0007));
      cell.x+=mod(floor(cell.y),2.)*bqMortar.z;
      vec2 edge=(fract(cell+.5)-.5)*unit;
      vec2 joints=(1.-smoothstep(vec2(bqMortar.x)-px*.31,vec2(bqMortar.x)+px*.67,abs(edge)))
                  *min(vec2(1.),vec2(bqMortar.x*2.35)/px);
      bSeam=max(joints.x,joints.y);
      vec2 bEdge=joints*sign(edge);
      float slab=bqSalt(floor(cell))-.5;
      float fade=1.-smoothstep(.24,1.05,max(px.x/unit.x,px.y/unit.y));
      diffuseColor.rgb*=1.+vec3(.075,.071,.069)*slab*fade;
      diffuseColor.rgb*=1.-bSeam*bqMortar.y;
      diffuseColor.rgb*=1.+.11*(bEdge.y-.41*bEdge.x);
      #ifdef BQ_PAVE
        if(ban.y>.9){
          vec2 joint=abs(fract(bp.xz/32.+.5)-.5)*32.;
          vec2 band=1.-smoothstep(.10-px*.4,.10+px*.5,joint);
          diffuseColor.rgb*=1.-.13*max(band.x,band.y);
        }
      #endif
    #endif
    #ifdef BQ_BRUSH
      float brush=texture2D(bqMineral,bSt*vec2(.43,6.8)).g;
      diffuseColor.rgb*=.87+brush;
    #endif
  #endif
  #ifdef BQ_TOWER
    diffuseColor.rgb*=1.-.17*exp(-max(0.,bp.y-.4)*.48);
  #endif
  #ifdef BQ_GREEN
    diffuseColor.rgb*=1.06;
  #endif
`;

export function applyBakedSquareFinish(bank, mats) {
  const mineral = bank.materials.mat_bj_hanbaiyu?.map || bank.materials.mat_bj_ashlar?.map;
  if (!mineral) return;
  for (const [name, mat] of Object.entries(mats)) {
    if(TC.rich && name.startsWith('mat_sq_sculpt_'))continue;
    if (!mat || mat.isMeshBasicMaterial || mat.toneMapped === false) continue;
    const flags = mat.userData && mat.userData.sqFlags;
    if (!flags) continue;
    const defs = [];
    if (flags.SQ_GRAIN) defs.push('BQ_GRAIN');
    if (flags.SQ_PAVE) defs.push('BQ_PAVE');
    if (flags.SQ_LAWN) defs.push('BQ_LAWN');
    if (flags.SQ_ROAD) defs.push('BQ_ROAD');
    if (flags.SQ_COURSE) defs.push('BQ_COURSE');
    if (flags.SQ_BRUSH) defs.push('BQ_BRUSH');
    if (flags.SQ_GREEN) defs.push('BQ_GREEN');
    if (flags.SQ_TOWER) defs.push('BQ_TOWER');
    if (!defs.length) continue;
    const v = mat.userData.sqProfile || [];
    const blockSize = new THREE.Vector2(v[3] || 1, v[4] || 1);
    const mortar = new THREE.Vector3(v[5] || .008, v[6] || .4, v[7] || 0);
    const intensity = v[2] !== undefined ? v[2] : .92;
    mat.defines = Object.assign({}, mat.defines || {}, defs.reduce((a, d) => (a[d] = 1, a), {}));
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.bqMineral = { value: mineral };
      shader.uniforms.bqIntensity = { value: intensity };
      shader.uniforms.bqBlockSize = { value: blockSize };
      shader.uniforms.bqMortar = { value: mortar };
      shader.vertexShader = VERT_PRELUDE + shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n bqSite=position; bqFace=normal;'
      );
      shader.fragmentShader = FRAG_PRELUDE + shader.fragmentShader.replace(
        '#include <map_fragment>',
        '#include <map_fragment>\n' + SURFACE
      );
    };
    mat.customProgramCacheKey = () => 'bq:' + defs.join(',');
    mat.needsUpdate = true;
  }
}

