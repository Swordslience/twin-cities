import * as T from '../vendor/three/build/three.module.js';

// 手机端丹陛石照片贴片同样受 texCap 约束（原图约 1MP 直传 <img>），桌面保持原尺寸不变。
async function loadAxisStone(bank,name){
  const img=await bank.loader.loadAsync('assets/axis/'+name+'.png');
  const tc=typeof window!=='undefined'?window.TC:null,cap=tc&&tc.mobile?(tc.texCap||1024):0;
  if(cap>0){
    const bw=img.naturalWidth||img.width,bh=img.naturalHeight||img.height;
    if(Math.max(bw,bh)>cap){
      try{
        const s=cap/Math.max(bw,bh),cw=Math.max(1,Math.round(bw*s)),ch=Math.max(1,Math.round(bh*s));
        const cv=document.createElement('canvas');cv.width=cw;cv.height=ch;
        const ctx=cv.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='medium';ctx.drawImage(img,0,0,cw,ch);
        if(typeof createImageBitmap==='function'){try{const ib=await createImageBitmap(cv);cv.width=1;cv.height=1;return ib;}catch(_){return cv;}}
        return cv;
      }catch(_){}
    }
  }
  return img;
}

// Paint is generated once per scene. The fascias are registered per bay,
// independent of the repeating UVs of the beams behind them.
function drawing(bank,w,h,paint){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  const g=c.getContext('2d');
  g.lineCap=g.lineJoin='round';
  const stroke=(d,col,width,fill)=>{
    const path=new Path2D(d);
    if(fill){g.fillStyle=fill;g.fill(path);}
    if(width){g.strokeStyle=col;g.lineWidth=width;g.stroke(path);}
  };
  paint(g,stroke);
  const m=new T.CanvasTexture(c);
  m.anisotropy=bank.maxAniso;
  m.colorSpace=T.SRGBColorSpace;
  m.flipY=false;
  return m;
}

const gold='#dfbc78', rim='#805528',ink='#14232b';
function scrolls(g,stroke){
  // Paired volutes with folded acanthus lobes, tied to a flaming pearl.
  g.fillStyle='#872d25';g.fillRect(-560,-92,1120,184);
  for(let s of [-1,1]){
    g.save();g.scale(s,.9);
    const stem='M22 12 C119 107 240 62 194 -6 C166 -45 102 -16 137 18 C167 39 177 7 157 3 M32 22 C56 -75 177 -80 243 -10 S422 48 379 -8 Q352 -42 326 -10 Q316 25 349 15 Q361 5 347 -2';
    stroke(stem,ink,15);stroke(stem,'#89a999',10);stroke(stem,gold,4);
    for(const [x,y,a] of [[46,-3,-.9],[100,-43,-.19],[182,-45,.35],[214,30,-.4],[268,9,.55],[308,24,.03],[373,21,-.51]]){
      g.save();g.translate(x,y);g.rotate(a);
      for(let k of [-1,1]){
        g.save();g.scale(.85,.8*k);
        const leaf='M0 1 Q18 -5 27 -21 Q24 -12 27 -11 Q46 -26 72 -14 Q47 -15 40 -4 Q52 -9 56 -1 Q24 -5 0 1Z';
        stroke(leaf,ink,6,'#35706b');stroke(leaf,'#e7cd90',2.8);
        g.restore();
      }
      g.restore();
    }
    g.restore();
  }
  for(const [r,color] of [[33,ink],[29,gold],[24,'#2d6465'],[17,'#d59847'],[12,'#f1d693']]){
    g.fillStyle=color;g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fill();
  }
  stroke('M-14 -27 Q-33 -42 -12 -59 Q-14 -43 -2 -42 Q10 -52 7 -62 Q27 -42 16 -27',gold,3,'#9c5237');
}

function fascia(bank,style,cheap=false){
  const texture=drawing(bank,2048,256,(g,line)=>{
    g.translate(1024,128);
    const cool=style==='grass';
    g.fillStyle=cool?'#16564c':'#163858';g.fillRect(-1024,-128,2048,256);
    function border(d,fill){
      for(const [c,t] of [[ink,35],['#286666',30],['#97b3a2',21],['#24446a',14],[rim,9],[gold,5]])
        line(d,c,t,t===35?fill:null);
    }
    border('M-510 -83 H510 L493 -50 L538 0 L493 50 L510 83 H-510 L-493 50 L-538 0 L-493 -50Z','#192b45');
    g.save();
    g.clip(new Path2D('M-503 -79 H503 L484 -50 L530 0 L484 50 L503 79 H-503 L-484 50 L-530 0 L-484 -50Z'));
    if(cool)scrolls(g,line);

    if(!cool){
      const src=bank.materials.mat_bj_dougong?.map?.image;
      if(src&&src.width){const k=src.width/620;
      // Upper narrow and lower long reserves in the existing pigment atlas.
      g.drawImage(src,99*k,409*k,419*k,85*k,-534,-83,1068,166);}
    }
    g.restore();
    for(const s of [-1,1]){
      g.save();g.scale(s,1);
      border('M575 -82 H784 L810 -43 V43 L784 82 H575 L535 48 L574 0 L535 -48Z',cool?'#1a4067':'#175a50');
      border('M853 -100 H1002 V100 H853Z',cool?'#184569':'#104440');
      for(const [x,scale] of [[670,1],[928,.86]]){
        g.save();g.translate(x,0);g.scale(scale,scale);
        for(let j=0;j<8;j++){
          g.rotate(Math.PI/4);
          line('M1 -12 C-7 -57 -35 -43 -11 -67 Q-5 -49 8 -50 Q30 -49 9 -24 Q15 -39 6 -38 Q-4 -36 1 -12Z',ink,5,'#b4864a');
          line('M1 -12 C-7 -57 -35 -43 -11 -67 Q-5 -49 8 -50 Q30 -49 9 -24 Q15 -39 6 -38 Q-4 -36 1 -12Z',gold,2.7);
        }
        g.fillStyle=gold;g.beginPath();g.arc(0,0,13,0,Math.PI*2);g.fill();g.restore();
      }
      for(let i=0;i<3;i++)line('M-1024 '+s*(102+i*8)+' h2048',i===1?gold:ink,i===1?4:6);
      g.restore();
    }
  });
  return cheap ? new T.MeshLambertMaterial({map:texture}) : new T.MeshStandardMaterial({map:texture,roughness:.78,metalness:.10,envMapIntensity:.73});
}

// A local lighting response derived from the carved surface. Retain the
// modelling camera UVs, never use image coordinates outside the stone.
function stones(bank){
  const urls=['stone0','stone1','stone2'];
  const jobs=urls.map((name,i)=>{
    const photo=new T.Texture();
    photo.flipY=false;photo.colorSpace=T.SRGBColorSpace;
    photo.anisotropy=bank.maxAniso;
    const m=new T.MeshStandardMaterial({map:photo,roughness:.79,metalness:0,envMapIntensity:.74});
    m.onBeforeCompile=shader=>{
      shader.uniforms.uBase={value:[.648,.47,.525][i]};
      shader.fragmentShader='uniform float uBase;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        vec3 reliefSample=texture2D(map,vMapUv).rgb;
        float incision=reliefSample.g-uBase;
        float variation=clamp(incision*2.08,-.79,.53);
        diffuseColor.rgb=vec3(.392,.333,.275)*(1.+variation)+.25*(reliefSample-reliefSample.g);
      `).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
        vec3 a=cross(dy,normal),b=cross(normal,dx);
        float det=dot(dx,a);
        vec3 ridge=sign(det)*(dFdx(incision)*a+dFdy(incision)*b);
        normal=normalize(normal-.018*ridge/max(1e-7,abs(det)));
      `);
    };
    bank.materials['mat_bj_danbi'+i]=m;
    return loadAxisStone(bank,name).then(img=>{photo.image=img;photo.needsUpdate=true;});
  });
  return Promise.all(jobs);
}


// Bond and stone dimensions are metres in the model, before scene scaling.
// The paving is one continuous shading surface. No coincident overlay meshes.
const paving=`
float kiln(vec2 p) {
  vec3 r=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
  r+=dot(r,r.yzx+33.33);
  return fract((r.x+r.y)*r.z);
}
vec4 courses(vec3 site,vec3 base,vec2 footprint,vec3 weather){
  vec2 p=site.xz;
  float x=abs(p.x), z=p.y;
  bool front=z>484.5;
  bool onRoad=(x<=3.754)&&((site.y>.052&&site.y<.063)||
    (abs(site.y-8.13)<.006 && (z<146.69&&z> -57.63)) ||
    (z< -114.56&&z> -313.5&&(abs(site.y-1.5)<.007||abs(site.y-2.3)<.007)) );
  bool inner=onRoad&&z< -114.56&&z> -313.5;
  bool gallery=inner&&z< -133.5&&z> -197.5;
  float shoulder=inner?1.134:1.97;
  bool diag=onRoad&&x>shoulder&&x<3.355&&!front&&!gallery;
  if(gallery&&x>shoulder)onRoad=false;
  bool slab=onRoad&&!diag;
  bool deck=site.y>1.;
  vec2 grid=front?vec2(.564,.588):deck?vec2(.86,.57):vec2(.153,.448);
  vec3 clay=front?vec3(.246,.203,.175):deck?vec3(.386,.359,.331):vec3(.177,.183,.194);
  if(inner&&slab){
    bool center=x<.86;
    grid=center?vec2(1.72,1.55):vec2(x<shoulder?.274:.399,1.19);
    p.x=center?p.x+.86:x<shoulder?x-.86:x-3.355;
    clay=center?vec3(.359,.355,.348):vec3(.435,.392,.337);
    if(!center)p.y+=.37;
  }else if(slab){
    grid=vec2(2.66,1.46);
    clay=front?vec3(.102,.112,.124):vec3(.556,.524,.476);
    p.x=x<1.33?p.x+1.33:x<1.97?x-1.33:x-3.355;
    if(x>=1.33){grid=vec2(x<1.97?.64:.395,1.69);p.y+=1.02;}else if(!front){clay=mix(vec3(.314,.301,.287),clay,smoothstep(-.42,.53,weather.y+weather.z));}
  }else if(diag){
    p=vec2((x+z)*.707107,(z-x)*.707107);
    grid=vec2(.147,.48);
    clay=vec3(.131,.146,.157);
  }
  float grit=weather.x;
  float worn=weather.y;
  float stain=weather.z;
  p+=vec2(grit*.007,stain*.009)+vec2(.003,.005)*worn;
  vec2 uv=p/grid;
  uv.y+=slab?0.:mod(floor(uv.x),2.)*.5;
  vec2 tile=floor(uv);
  float fired=kiln(tile);
  float loose=kiln(tile+31.);
  vec2 d=min(fract(uv),1.-fract(uv))*grid;
  float chip=smoothstep(.52,.96,loose)*max(0.,.050*grit+.021*worn+.006);
  float dist=min(d.x,d.y)-chip;
  float corner=length(max(vec2(.028)-d,vec2(0.)));
  dist-=max(corner-.028,0.)*(1.+1.28*fired);
  float px=max(.001,max(footprint.x,footprint.y)*.63);
  float resolved=1.-smoothstep(.018,.148,px);
  float joint=1.-smoothstep(.003-px,.006+px,dist);
  float rubbed=1.-smoothstep(.003-px,(slab?.042:.017)+px,dist);
  float fissure=1.-smoothstep(.001,.003+px,abs(d.x-.043-d.y*.71+.015*grit));
  float stainPatch=clamp(stain*.18+worn*.115,-.25,.24);
  float albedo=1.+stainPatch+clamp(grit*.206,-.31,.22);
  albedo+=((slab?.155:.36)*(fired-.5)-.154*step(.958,loose))*(.38+.62*resolved);
  float salt=smoothstep(.4,1.16,grit+worn*.47+stain*.27);
  vec3 tone=clay*albedo+vec3(.058,.054,.048)*salt;
  tone*=1.-resolved*(joint*.32+rubbed*.14+fissure*.4*step(.862,loose))-.041*(1.-resolved);
  if(!deck&&!onRoad)tone=mix(tone,vec3(.118,.121,.057),.64*joint*smoothstep(.52,1.08,stain+.3*worn)*resolved);
  if(diag)tone*=smoothstep(.0,.03,min(x-shoulder,3.355-x))*.4+.6;
  if(inner&&x<.86&&!gallery){
    float groove=abs(fract(z*3.19-.064*cos(x*2.28))-.5);
    tone*=1.-(1.-smoothstep(.016,.043+px*3.,groove))*resolved*.32;
  }
  if(front&&onRoad){
    float tread=abs(fract(z*2.84)-.5);
    tone=mix(tone,vec3(.32,.313,.29),(1.-smoothstep(.03,.067+px*2.,tread))*resolved*.61);
  }
  float dOut=(.0025*fired-.0067*joint-.0048*rubbed+.0016*grit)*resolved;
  // Soften height-derivative across the gallery causeway stone-strip edge so dFdx never spikes into a 1px dark seam!
  if(gallery) dOut*=smoothstep(0.0,0.038,abs(x-shoulder));
  return vec4(tone,dOut);
}
`;
function ground(bank){
  for(const k of ['pale_paving','flagstone']){
    const m=bank.materials['mat_bj_'+k];
    const old=m.onBeforeCompile;
    m.customProgramCacheKey=()=> 'axis-paving-'+k;
    m.onBeforeCompile=(s,r)=>{
      old(s,r);
      s.fragmentShader=paving+'\n'+s.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec3 pt13=vSite;
        vec2 foot13=fwidth(pt13.xz);
        vec3 grad13=cross(dFdx(pt13),dFdy(pt13));
        float inclination=abs(grad13.y)/max(1.e-10,length(grad13));
        float depth13=0.;
        bool axis13=abs(pt13.x)<98.&&pt13.z<587.&&pt13.z> -320.&&inclination>.999;
        bool deck13=abs(pt13.y-8.13)<.006||abs(pt13.y-2.30)<.006||abs(pt13.y-1.50)<.006;
        if(axis13&&(pt13.y<.064||deck13)&&!(abs(pt13.z-403.)<12.&&pt13.y>.065)){
          vec3 weather13=(vec3(texture2D(uMinerals,pt13.xz*2.77).r,texture2D(uMinerals,pt13.xz*.403).g,
              texture2D(uMinerals,pt13.xz*.068).g)-vec3(.158,.117,.117))*vec3(8.,11.,13.);
          vec4 p13=courses(pt13,diffuseColor.rgb,foot13,weather13);
          diffuseColor.rgb=p13.rgb;
          depth13=p13.a;
        }
      `).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        if(axis13){
          normal=normalize(mix(nonPerturbedNormal,normal,.28));
          vec3 x13=dFdx(-vViewPosition),y13=dFdy(-vViewPosition);
          vec3 ax13=cross(y13,normal),ay13=cross(normal,x13);
          float det13=dot(x13,ax13);
          // Clamp step derivative & max normal deflection so grazing stone joints never flip normals into black speckles!
          float dx13=clamp(dFdx(depth13),-.0032,.0032);
          float dy13=clamp(dFdy(depth13),-.0032,.0032);
          vec3 ridge13=sign(det13)*(dx13*ax13+dy13*ay13);
          vec3 pert13=.78*ridge13/max(1e-6,abs(det13));
          float pl13=length(pert13);
          if(pl13>.34) pert13*=.34/pl13;
          normal=normalize(normal-pert13);
          roughnessFactor=clamp(.76-depth13*18.+age,.53,.93);
        }
      `);
    };

  }
}

function pierPaint(bank,cheap=false){
  const map=drawing(bank,384,1024,(g,line)=>{
    g.fillStyle='#142831';g.fillRect(0,0,384,1024);
    const gold='#cda462',green='#387267',ink='#152334';
    g.translate(192,512);
    for(const [i,c] of [[9,'#664b31'],[14,gold],[20,green],[27,'#192f46']]){
      g.fillStyle=c;g.fillRect(i-192,i-512,384-i*2,1024-i*2);
    }
    for(const sign of [1,-1]){
      g.save();g.scale(sign,sign);
      line('M-147 -457 H147 V-274 Q157 -180 0 -123 Q-157 -180 -147 -274 Z',gold,6,'#285445');
      for(let s of [-1,1]){
        g.save();g.scale(s,1);
        line('M-4 -143 Q-18 -222 -96 -226 Q-143 -236 -107 -293 Q-81 -325 -37 -288 C-127 -272 -54 -205 -31 -246 Q-4 -293 2 -324',gold,7,ink);
        line('M-126 -434 H-22 V-335 H-94 V-399 H-52 V-365 H-69 M-132 -163 Q-87 -143 -119 -93 L-68 -145',gold,7);
        g.restore();
      }
      g.restore();
    }
    for(let j=0;j<10;j++){
      g.rotate(Math.PI/5);
      line('M0 -138 Q-84 -57 0 -15 Q84 -57 0 -138 M0 -99 Q-25 -60 0 -49 Q25 -60 0 -99',gold,5,green);
    }
    g.beginPath();g.arc(0,0,31,0,Math.PI*2);g.fillStyle=gold;g.fill();
  });
  return cheap ? new T.MeshLambertMaterial({map}) : new T.MeshStandardMaterial({map,roughness:.81,metalness:.04});
}

function glazedCeramic(bank){
  // Authentic centuries-old fired imperial Qing glazed ceramic (MeshPhysicalMaterial clearcoat + real brick/clay
  // weathering + glaze flaking "剥釉露胎" + cavity darkening inside Jiaotaidian's pierced masonry holes!).
  const m=new T.MeshPhysicalMaterial({
    vertexColors:true,
    side:T.DoubleSide,
    roughness:.44,
    metalness:.02,
    clearcoat:.62,
    clearcoatRoughness:.24,
    reflectivity:.62,
    envMapIntensity:1.05,
  });
  m.onBeforeCompile=s=>{
    s.uniforms.uFiring={value:bank.materials.mat_bj_plinth.map};
    s.uniforms.uBrick={value:bank.materials.mat_bj_city_brick.map};
    s.vertexShader='varying vec3 vKiln;\nvarying vec3 vKilnW;\nvarying vec3 vKilnN;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vKiln=position;\n vKilnW=(modelMatrix*vec4(position,1.)).xyz;\n vKilnN=normalize(mat3(modelMatrix)*objectNormal);');
    s.fragmentShader='uniform sampler2D uFiring;\nuniform sampler2D uBrick;\nvarying vec3 vKiln;\nvarying vec3 vKilnW;\nvarying vec3 vKilnN;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 tUV = abs(vKilnN.x) > 0.6 ? vKilnW.zy : (abs(vKilnN.y) > 0.6 ? vKilnW.xz : vKilnW.xy);
      float kilnMacro = texture2D(uFiring, tUV * 0.27).r;
      float kilnMid   = texture2D(uFiring, tUV * 1.35 + vec2(0.31, 0.17)).g;
      float kilnFine  = texture2D(uFiring, tUV * 5.4).r;
      vec3 brickTex   = texture2D(uBrick,  tUV * 0.85 + vec2(0.19, 0.43)).rgb;
      float brickVar  = dot(brickTex, vec3(0.30, 0.59, 0.11));
      float upFace    = smoothstep(0.35, 0.92, vKilnN.y);
      float liuliDust = upFace * smoothstep(0.08, 0.30, kilnMid) * 0.34;
      // Detect Jiaotaidian pierced glazed parapet zone for authentic historic freeze-thaw glaze flaking ("剥釉露胎")
      float inJTParapet = step(10.3, abs(vKilnW.x)) * step(abs(vKilnW.x), 12.1) * step(-276.0, vKilnW.z) * step(vKilnW.z, -238.0);
      float hAboveDeck = max(0.0, vKilnW.y - 2.30);
      // Natural glaze flaking & salt efflorescence heaviest on lower plinth & sporadic weathered bricks
      float flakeField = kilnMid * 0.55 + brickVar * 0.45 + (kilnFine - 0.14) * 0.65;
      float baseWear = (1.0 - smoothstep(0.02, 0.24, hAboveDeck)) * 0.72;
      float midWear  = smoothstep(0.30, 0.43, flakeField) * 0.68;
      float ridgeWear = smoothstep(0.86, 1.02, hAboveDeck) * smoothstep(0.24, 0.36, flakeField) * 0.48;
      float chipMask = inJTParapet * clamp(baseWear * smoothstep(0.10, 0.26, flakeField) + midWear + ridgeWear, 0.0, 0.88);
      // Deep architectural cavity shadow inside the compact pierced masonry holes (cheek/soffit faces!)
      float innerHoleFace = inJTParapet * (1.0 - smoothstep(0.35, 0.75, abs(vKilnN.x))) * step(0.12, hAboveDeck) * step(hAboveDeck, 0.73);
      float holeDarken = innerHoleFace * (0.48 + 0.22 * (1.0 - max(0.0, vKilnN.y)));
      // Warm earthy Palace Museum glaze patina (suppress synthetic plastic saturation!)
      float kLuma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
      diffuseColor.rgb = mix(vec3(kLuma), diffuseColor.rgb, inJTParapet > 0.5 ? 0.78 : 0.87);
      // Warm kiln glaze depth + fine crazing/mottling from real masonry texture
      diffuseColor.rgb *= clamp(0.76 + 0.58 * kilnMacro + 0.56 * kilnMid + (brickVar - 0.18) * 0.85 - 0.22 * kilnFine, 0.58, 1.18);
      // Exposed matte baked terracotta-grey clay body & pale lime efflorescence where glaze flaked off!
      vec3 clayBody = mix(vec3(0.33, 0.26, 0.22), vec3(0.50, 0.44, 0.39), smoothstep(0.12, 0.28, kilnFine));
      diffuseColor.rgb = mix(diffuseColor.rgb, clayBody, chipMask * 0.82);
      // Subtle pale lime-salt crust right along the bottom damp contact
      float saltCrust = inJTParapet * (1.0 - smoothstep(0.0, 0.11, hAboveDeck)) * smoothstep(0.14, 0.30, kilnMid) * 0.42;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.54, 0.50, 0.46), saltCrust);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.29, 0.27, 0.22), liuliDust);
      diffuseColor.rgb *= (1.0 - holeDarken);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      // Hand-fired kiln ceramic ripple on intact glaze + gritty stone-clay micro-relief on flaked patches!
      vec2 gUV = abs(vKilnN.x) > 0.6 ? vKilnW.zy : (abs(vKilnN.y) > 0.6 ? vKilnW.xz : vKilnW.xy);
      float hGlaze = texture2D(uFiring, gUV * 2.8).r * 0.55 + texture2D(uBrick, gUV * 2.4).g * 0.45;
      float bumpAmp = mix(0.016, 0.044, chipMask);
      vec3 gx = dFdx(-vViewPosition), gy = dFdy(-vViewPosition);
      vec3 gax = cross(gy, normal), gay = cross(normal, gx);
      float gdet = dot(gx, gax);
      vec3 gpert = sign(gdet) * (dFdx(hGlaze) * gax + dFdy(hGlaze) * gay) * bumpAmp / max(1e-6, abs(gdet));
      float gpl = length(gpert);
      float gmax = mix(0.15, 0.30, chipMask);
      if (gpl > gmax) gpert *= gmax / gpl;
      normal = normalize(normal - gpert);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      // Glossy-glaze vs matte-flaked-clay contrast: the #1 cue that eliminates plastic feel!
      float baseR = clamp(0.28 + 0.52 * kilnMid + 0.38 * kilnFine + liuliDust * 0.48, 0.22, 0.72);
      roughnessFactor = mix(baseR, 0.93, clamp(chipMask + saltCrust, 0.0, 1.0));
    `).replace('#include <clearcoat_normal_fragment_begin>',`
      #include <clearcoat_normal_fragment_begin>
      clearcoatNormal = normalize(clearcoatNormal - gpert * 0.72);
    `).replace('#include <lights_physical_fragment>',`
      #include <lights_physical_fragment>
      #ifdef USE_CLEARCOAT
        float intactGlaze = clamp(1.0 - liuliDust * 1.4 - chipMask * 1.35 - saltCrust * 1.5, 0.0, 1.0);
        material.clearcoat = clamp(material.clearcoat * intactGlaze, 0.0, 0.72);
        material.clearcoatRoughness = clamp(0.18 + 0.46 * kilnFine + liuliDust * 0.52 + chipMask * 0.65, 0.14, 0.88);
      #endif
    `);
  };
  return m;
}

function stonesBaked(bank){
  const urls=['stone0','stone1','stone2'];
  return Promise.all(urls.map((name,i)=>{
    const photo=new T.Texture();
    photo.flipY=false;photo.colorSpace=T.SRGBColorSpace;
    photo.anisotropy=bank.maxAniso;
    const m=new T.MeshLambertMaterial({map:photo,color:0xf2e8d8});
    bank.materials['mat_bj_danbi'+i]=m;
    return loadAxisStone(bank,name).then(img=>{photo.image=img;photo.needsUpdate=true;});
  }));
}
export function dressAxis(bank,tier='balanced'){
  const M=bank.materials,ready=bank.ready;
  if(tier==='baked'){
    M.mat_bj_wuying_tablet=tablet(bank,'武英殿',true);
    M.mat_bj_pier_paint=pierPaint(bank,true);
    M.mat_bj_jiaotai_tablet=tablet(bank,'交泰殿',true);
    M.mat_bj_tianyi_tablet=tablet(bank,'天一门',true);
    M.mat_bj_qinan_tablet=tablet(bank,'钦安殿',true);
    M.mat_bj_liuli=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    M.mat_bj_grille=new T.MeshLambertMaterial({color:0x4c5b49});
    M.mat_bj_wuying=new T.MeshLambertMaterial({map:bank._bakedWuyingTex||M.mat_bj_screen.map,color:0xffffff});
    for(const type of ['grass','dragon','hall'])M['mat_bj_'+type+'_paint']=new T.MeshLambertMaterial();
    bank.ready=Promise.all([ready,stonesBaked(bank)]).then(()=>{
      for(const type of ['grass','dragon','hall']){
        const paint=fascia(bank,type,true);
        paint.color.setRGB(1.16,1.18,1.19);if(type==='hall')paint.color.setRGB(1.24,1.22,1.16);
        M['mat_bj_'+type+'_paint'].copy(paint).needsUpdate=true;
      }
    });
    return;
  }
  ground(bank);M.mat_bj_wuying_tablet=tablet(bank);
  M.mat_bj_pier_paint=pierPaint(bank);
  M.mat_bj_jiaotai_tablet=tablet(bank,'交泰殿');
  M.mat_bj_tianyi_tablet=tablet(bank,'天一门');
  M.mat_bj_qinan_tablet=tablet(bank,'钦安殿');
  M.mat_bj_liuli=glazedCeramic(bank);
  M.mat_bj_grille=new T.MeshStandardMaterial({map:M.mat_bj_dougong.map,color:0x56654c,roughness:.9});
  M.mat_bj_wuying=M.mat_bj_screen.clone();
  for(const type of ['grass','dragon','hall'])M['mat_bj_'+type+'_paint']=new T.MeshStandardMaterial();
  bank.ready=Promise.all([ready,stones(bank)]).then(()=>{
    for(const type of ['grass','dragon','hall']){
      const paint=fascia(bank,type);
      paint.color.setRGB(1.24,1.27,1.28);if(type==='hall')paint.color.setRGB(1.36,1.34,1.26);
      M['mat_bj_'+type+'_paint'].copy(paint).needsUpdate=true;
    }
  });
}


// Gilt roundel shared by door leaves and coffer fields. The cartouche mask
// is independent of the small rectangular frieze on the tie beams.
export function roundel(bank){
  return drawing(bank,1024,1024,(g,line)=>{
    g.fillStyle='#070707';g.fillRect(0,0,1024,1024);
    g.translate(512,512);g.strokeStyle='#fff';
    for(let r of [467,476,495]){
      g.lineWidth=r===476?8:3;g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.stroke();
    }
    for(let j=0;j<32;j++){
      g.rotate(Math.PI/16);
      line('M-43 -444 Q-36 -395 0 -398 Q36 -395 43 -444 Q0 -470 -43 -444 M0 -454 Q-32 -433 0 -410 Q28 -425 0 -454','#ddd',5);
    }
    for(let s of [1,-1]){
      g.save();g.scale(s,s);
      for(let [x,y,a] of [[-97,-305,.1],[234,72,1.2],[145,-244,.58],[-170,39,.7]]){
        g.save();g.translate(x,y);g.rotate(a);
        line('M-91 9 Q-57 9 -44 -12 C-22 -59 26 -48 31 -15 C81 -12 58 25 29 16 Q11 46 -22 22 Q-55 4 -91 9 M-62 21 Q-39 16 -12 31 C27 51 81 31 74 -2 M-34 2 C-17 -44 33 -18 11 0 Q-10 13 -9 -5','#d7d7d7',5);
        g.restore();
      }
      const body='M-127 -118 C-223 -213 -367 -123 -309 29 C-252 164 -35 54 -42 198 C-47 322 -294 253 -279 117 C-246 261 12 317 99 205';
      for(let [w,c] of [[97,'#060606'],[83,'#ddd'],[70,'#282828'],[66,'#bbb'],[54,'#222'],[48,'#e1e1e1']])line(body,c,w);
      function scales(x,y,a,b,c,d,e,f){
        let last=[x,y];
        for(let i=1;i<=16;i++){
          const t=i/16,u=1-t;
          const px=u*u*u*x+3*u*u*t*a+3*u*t*t*c+t*t*t*e;
          const py=u*u*u*y+3*u*u*t*b+3*u*t*t*d+t*t*t*f;
          g.save();g.translate(px,py);g.rotate(Math.atan2(py-last[1],px-last[0]));
          line('M-8 -24 Q10 -19 -8 -9 Q12 0 -8 8 Q9 18 -8 24','#333',3);
          line('M-6 39 L-28 56 L0 40','#dadada',4);
          g.restore();last=[px,py];
        }
      }
      scales(-127,-118,-223,-213,-367,-123,-309,29);
      scales(-309,29,-252,164,-35,54,-42,198);
      scales(-42,198,-47,322,-294,253,-279,117);
      for(const a of [0,1.9]){
        g.save();g.translate(-298,22);g.rotate(a);
        const paw='M0 0 Q61 -8 41 -51 Q57 -84 87 -60 L118 -58 M100 -58 L117 -86 L139 -88 M95 -57 L129 -31 L136 -8 M111 -59 L146 -66 L158 -46';
        line(paw,'#111',22);line(paw,'#eee',12);g.restore();
      }
      g.translate(-100,-101);g.rotate(.29);
      for(let k=0;k<7;k++){
        g.save();g.rotate((k-3)*.44);
        line('M-34 -1 Q-117 -37 -127 -8 Q-81 -24 -53 19','#ddd',5);g.restore();
      }
      line('M-33 -28 Q-83 -78 -119 -62 L-91 -69 L-128 -126 L-72 -76 L-80 -116 L-7 -47','#eee',8);
      line('M-64 -15 L-44 -42 L-16 -36 L17 -50 L24 -11 L76 -12 Q83 16 51 20 L4 19 L49 39 L-1 50 L-53 30 Z','#111',9,'#e9e9e9');
      line('M-42 -19 L-3 -7 L5 -27 M-28 -8 Q-15 14 -6 -3 M37 7 L58 2 M-49 21 Q-6 5 30 16 M-41 32 L-72 61','#171717',6);
      line('M62 12 Q116 11 107 -51 T71 -109 M55 24 C97 71 5 89 -2 133','#eee',5);
      g.restore();
    }
    for(const r of [37,30,15]){g.strokeStyle=gold;g.lineWidth=5;g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.stroke();}
  });
}


// Authentic Qing Dynasty Manchu-Chinese bilingual vertical imperial plaque (满汉合璧竖匾).
function tablet(bank,label='武英殿',cheap=false){
  const map=drawing(bank,512,720,(ctx,path)=>{
    // Outer gilded bead border + deep vermilion lacquer trim + inner royal indigo field
    for(const [i,c] of [[0,'#7b1e15'],[14,'#d8a64e'],[20,'#781d14'],[34,'#e4bd67'],[42,'#14204e']]){
      ctx.fillStyle=c;ctx.fillRect(i,i,512-2*i,720-2*i);
    }
    // Carved gilded bead dots along the outer vermilion molding (matching Taihedian/Qianqingmen plaques)
    ctx.fillStyle='#e8c46c';
    for(let x=26;x<=486;x+=28){
      for(const y of [17,703]){ctx.beginPath();ctx.ellipse(x,y,8,4.2,0,0,Math.PI*2);ctx.fill();}
    }
    for(let y=42;y<=678;y+=28){
      for(const x of [17,495]){ctx.beginPath();ctx.ellipse(x,y,4.2,8,0,0,Math.PI*2);ctx.fill();}
    }
    // Inner subtle hairline gold frame & corner key-fret clouds
    ctx.strokeStyle='#cba052';ctx.lineWidth=3.5;ctx.strokeRect(54,54,404,612);
    for(const s of [-1,1])for(const t of [-1,1]){
      ctx.save();ctx.translate(256,360);ctx.scale(s,t);
      path('M186 276 H148 V302 H174 V289 H160 M188 262 V306 H134','#d8b060',4);
      ctx.restore();
    }
    // Subtle aged lapis lacquer patina so the plaque never reads flat digital blue
    const grad=ctx.createLinearGradient(0,40,0,680);
    grad.addColorStop(0,'rgba(8,14,32,0.28)');grad.addColorStop(0.45,'rgba(24,38,88,0.0)');grad.addColorStop(1,'rgba(6,10,24,0.22)');
    ctx.fillStyle=grad;ctx.fillRect(42,42,428,636);

    // Left column: Refined Imperial Gold KaiTi Chinese calligraphy (汉文在左)
    ctx.fillStyle='#ecd07a';
    ctx.shadowColor='rgba(10,8,4,0.45)';ctx.shadowBlur=4;ctx.shadowOffsetY=2;
    ctx.font='bold 104px STKaiti,KaiTi,SimSun,serif';
    ctx.textAlign='center';ctx.textBaseline='middle';
    for(let j=0;j<label.length;j++)ctx.fillText(label[j],166,188+j*172);

    // Right column: Traditional vertical cursive Manchu script (满文在右, e.g. Giyoo Tai Diyan for 交泰殿)
    ctx.shadowBlur=2;
    ctx.strokeStyle='#ecd07a';ctx.fillStyle='#ecd07a';ctx.lineCap='round';ctx.lineJoin='round';
    const mx=348;
    const drawWord=(y0,y1,teeth,loops,dots)=>{
      ctx.lineWidth=6.5;ctx.beginPath();ctx.moveTo(mx,y0);ctx.lineTo(mx,y1);ctx.stroke();
      // Crown stroke at top of each Manchu word
      ctx.lineWidth=5.2;ctx.beginPath();ctx.moveTo(mx-22,y0+4);ctx.quadraticCurveTo(mx,y0-6,mx+20,y0+10);ctx.stroke();
      for(const [ry,side,len] of teeth){
        const yy=y0+ry*(y1-y0);
        ctx.lineWidth=4.8;ctx.beginPath();ctx.moveTo(mx,yy);ctx.quadraticCurveTo(mx+side*len*.65,yy-5,mx+side*len,yy+7);ctx.stroke();
      }
      for(const [ry,side,rx,h] of loops){
        const yy=y0+ry*(y1-y0);
        ctx.lineWidth=4.6;ctx.beginPath();ctx.ellipse(mx+side*rx,yy,rx,h,0,0,Math.PI*2);ctx.stroke();
      }
      for(const [ry,side,dx] of dots){
        ctx.beginPath();ctx.arc(mx+side*dx,y0+ry*(y1-y0),4.2,0,Math.PI*2);ctx.fill();
      }
      // Sweeping Manchu tail flourish at bottom of word
      ctx.lineWidth=5.2;ctx.beginPath();ctx.moveTo(mx,y1);ctx.quadraticCurveTo(mx+10,y1+14,mx+28,y1+18);ctx.stroke();
    };
    if(label==='交泰殿'){
      // Giyoo (ᡤᡳᠶᠣᠣ) / Tai (ᡨᠠᡳ) / Diyan (ᡩᡳᠶᠠᠨ)
      drawWord(116,258,[[.16,-1,20],[.34,1,22],[.52,-1,18],[.80,1,24]],[[.24,1,13,9],[.66,-1,14,10],[.84,-1,13,9]],[[.22,1,28],[.54,1,26]]);
      drawWord(298,412,[[.20,-1,22],[.46,1,20],[.74,-1,24]],[[.32,-1,13,9],[.62,1,12,8]],[[.44,-1,27]]);
      drawWord(452,586,[[.16,1,22],[.36,-1,20],[.54,1,22],[.74,-1,18]],[[.26,-1,13,9],[.64,-1,12,9]],[[.24,1,27],[.62,1,26],[.80,-1,26]]);
    }else if(label==='天一门'){
      // Tiyan (ᡨᡳᠶᠠᠨ) / I (ᡳ) / Men (ᠮᡝᠨ)
      drawWord(116,256,[[.18,-1,22],[.38,1,20],[.60,-1,22],[.82,1,20]],[[.26,-1,13,9],[.68,1,12,9]],[[.24,1,27],[.74,-1,26]]);
      drawWord(306,396,[[.28,1,20],[.64,-1,22]],[[.48,1,11,8]],[[.50,1,25]]);
      drawWord(446,584,[[.18,-1,22],[.42,1,22],[.68,-1,20]],[[.28,1,14,9],[.56,-1,13,9]],[[.38,-1,27],[.72,1,26]]);
    }else if(label==='钦安殿'){
      // Cin (ᠴᡳᠨ) / An (ᠠᠨ) / Diyan (ᡩᡳᠶᠠᠨ)
      drawWord(116,246,[[.18,1,22],[.44,-1,20],[.72,1,22]],[[.30,-1,14,9],[.62,1,12,9]],[[.34,1,27],[.70,-1,26]]);
      drawWord(292,406,[[.22,-1,22],[.56,1,20],[.80,-1,18]],[[.36,-1,13,9],[.68,1,11,8]],[[.48,1,26]]);
      drawWord(448,586,[[.16,1,22],[.36,-1,20],[.54,1,22],[.74,-1,18]],[[.26,-1,13,9],[.64,-1,12,9]],[[.24,1,27],[.62,1,26],[.80,-1,26]]);
    }else{
      // U Ing Diyan (武英殿)
      drawWord(118,224,[[.22,-1,20],[.56,1,22]],[[.38,-1,14,10],[.74,1,13,9]],[[.40,1,27]]);
      drawWord(268,402,[[.18,1,20],[.44,-1,22],[.72,1,20]],[[.30,1,13,9],[.60,-1,13,9]],[[.56,1,26]]);
      drawWord(448,582,[[.16,1,22],[.36,-1,20],[.54,1,22],[.74,-1,18]],[[.26,-1,13,9],[.64,-1,12,9]],[[.24,1,27],[.62,1,26]]);
    }
  });
  return cheap ? new T.MeshLambertMaterial({map}) : new T.MeshStandardMaterial({map,roughness:.58,metalness:.22,envMapIntensity:1.15});
}

