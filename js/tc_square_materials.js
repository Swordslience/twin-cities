import { finishSquare } from './tc_square_finish.js';
import { applyBakedSquareFinish } from './tc_square_baked.js';
import * as THREE from '../vendor/three/build/three.module.js';

function makeCanvasTex(canvas, aniso = 8, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false; // Critical: matches Blender glTF 2.0 top-left V=0 UV convention!
  tex.anisotropy = aniso;
  tex.needsUpdate = true;
  return tex;
}

function addGraniteGrain(c, w, h, baseHex, seed = 42, speck = 0.08) {
  c.fillStyle = baseHex;
  c.fillRect(0, 0, w, h);
  let s = seed >>> 0;
  const rnd = () => ((s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296);
  const count = Math.min(18000, Math.floor((w * h) / 42));
  for (let i = 0; i < count; i++) {
    const x = rnd() * w, y = rnd() * h;
    const sz = 1 + rnd() * 2.6;
    const light = rnd() > 0.5;
    c.fillStyle = light ? `rgba(255,250,240,${speck * rnd()})` : `rgba(38,34,30,${speck * 1.15 * rnd()})`;
    c.fillRect(x, y, sz, sz);
  }
}

// Mask textures contain photographed stroke coverage in linear space.
function field(name,aniso){
  const tex=new THREE.TextureLoader().load('assets/textures/pbr/d_'+name+'.png');
  tex.flipY=false; tex.anisotropy=aniso; return tex;
}
/** Monument East/West Side Carved Five-Pointed Star & Pine-Ribbon Relief (matches cat_monument_1.jpg) */
function buildMonumentWreathTex(aniso) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 720;
  const g = c.getContext('2d');
  addGraniteGrain(g, 512, 720, '#a39989', 277, 0.07);
  const cx = 256, cy = 285;
  // Subtle carved relief drop shadow & stone highlight
  for (const [dx, dy, col] of [[6, 8, 'rgba(66,60,52,0.46)'], [0, 0, '#bdb4a4']]) {
    // Symmetric crossed pine-and-ribbon garlands flanking central star
    g.strokeStyle = col;
    g.lineWidth = 22;
    g.lineCap = 'round';
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(cx + dx + s * 22, cy + dy + 175);
      g.quadraticCurveTo(cx + dx + s * 155, cy + dy + 80, cx + dx + s * 130, cy + dy - 125);
      g.stroke();
      // Hanging carved ceremonial ribbons
      g.lineWidth = 28;
      g.beginPath();
      g.moveTo(cx + dx + s * 30, cy + dy + 170);
      g.lineTo(cx + dx + s * 78, cy + dy + 315);
      g.stroke();
      g.lineWidth = 22;
    }
    // Central carved 5-pointed granite star
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 === 0 ? 74 : 29;
      const px = cx + dx + Math.cos(a) * rr, py = cy + dy - 18 + Math.sin(a) * rr;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
    g.fillStyle = col;
    g.fill();
  }
  return makeCanvasTex(c, aniso);
}


/** Beijing Subway / Pedestrian Underpass Entrance Sign */
function buildSubwaySignTex(aniso,walk=false) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#18447a';
  g.fillRect(0, 0, 512, 128);
  g.fillStyle = '#dce6f2';
  g.fillRect(0, 114, 512, 14);
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = 'bold 44px "Microsoft YaHei", "SimHei", sans-serif';
  g.fillText(walk?'人行地下通道':'地铁入口', 256, 48);
  g.font = '600 22px "Segoe UI", Arial, sans-serif';
  g.fillStyle = '#d4e4f7';
  g.fillText(walk?'PEDESTRIAN UNDERPASS':'SUBWAY', 256, 92);
  return makeCanvasTex(c, aniso);
}

/** Tiananmen Square Security Checkpoint Fascia Sign */
function buildSecuritySignTex(aniso) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#1d3654';
  g.fillRect(0, 0, 512, 128);
  g.fillStyle = '#c89e44';
  g.fillRect(0, 0, 512, 8);
  g.fillRect(0, 120, 512, 8);
  g.fillStyle = '#f2f5f9';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = 'bold 42px "Microsoft YaHei", "SimHei", sans-serif';
  g.fillText('安 检 通 道', 256, 48);
  g.font = '600 20px "Segoe UI", Arial, sans-serif';
  g.fillStyle = '#c9d7e8';
  g.fillText('SECURITY CHECK', 256, 92);
  return makeCanvasTex(c, aniso);
}

/** Zhengyangmen Gate Tower Vertical Indigo-Blue & Gold Plaque ("正阳门") */
function buildZhengyangPlaqueTex(aniso) {
  const c = document.createElement('canvas');
  c.width = 384; c.height = 576;
  const g = c.getContext('2d');
  g.fillStyle = '#18346e';
  g.fillRect(0, 0, 384, 576);
  g.strokeStyle = '#e6be54';
  g.lineWidth = 18;
  g.strokeRect(16, 16, 352, 544);
  g.strokeStyle = '#9c7322';
  g.lineWidth = 4;
  g.strokeRect(32, 32, 320, 512);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = 'bold 126px "STKaiti", "KaiTi", "STZhongsong", serif';
  ['正', '阳', '门'].forEach((ch, idx) => {
    const y = 134 + idx * 154;
    g.fillStyle = 'rgba(10,16,32,0.65)';
    g.fillText(ch, 196, y + 5);
    g.fillStyle = '#f5d26a';
    g.fillText(ch, 192, y);
  });
  return makeCanvasTex(c, aniso);
}

/** Build all mat_sq_* PBR materials calibrated to matBank's resident GPU textures */
export function createSquareMaterials(bank) {
  const M = bank.materials;
  const aniso = bank.maxAniso || 8;
  const isFast = bank.tier === 'fast' || bank.tier === 'baked';

  // Helper supporting HDR linear RGB multipliers (>1.0 required for dark base maps like fc_ashlar!)
  function derive(refMat, rgb, opts = {}) {
    const col = new THREE.Color();
    if (Array.isArray(rgb)) col.setRGB(rgb[0], rgb[1], rgb[2]);
    else col.setHex(rgb);
    const p = {
      color: col,
      roughness: opts.roughness ?? 0.84,
      metalness: opts.metalness ?? 0.03,
      envMapIntensity: opts.env ?? 0.86,
      vertexColors: opts.vertexColors !== false,
      side: opts.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    };
    if (refMat && refMat.map) p.map = refMat.map;
    if (!isFast && refMat && refMat.normalMap) {
      p.normalMap = refMat.normalMap;
      const ns = opts.normalScale ?? 0.48;
      p.normalScale = new THREE.Vector2(ns, ns);
    }
    if (!isFast && refMat && refMat.roughnessMap) {
      p.roughnessMap = refMat.roughnessMap;
    }
    if (bank.tier === 'baked') {
      const q = { map:p.map || null, color:col, vertexColors:p.vertexColors, side:p.side };
      if ((opts.metalness || 0) > 0.28 || (opts.roughness ?? 0.84) < 0.48) return new THREE.MeshPhongMaterial({ ...q, specular:new THREE.Color(0x4a3d2c), shininess:30 });
      return new THREE.MeshLambertMaterial(q);
    }
    return new THREE.MeshStandardMaterial(p);
  }

  const ashlar = M.mat_bj_hanbaiyu; // fc_ashlar (~0.22 albedo; palace white marble uses [3.22, 3.74, 4.72])
  const brick = M.mat_bj_city_brick;
  const impTile = M.mat_bj_imperial_tile;
  const greyTile = M.mat_bj_grey_tile;
  const wood = M.mat_bj_cinnabar;
  const hexi = M.mat_bj_dougong;
  const bark = M.mat_bj_pine_bark || M.mat_bj_dark_wood;

  const lampGlobe = new THREE.MeshStandardMaterial({
    color: 0xfef8e8,
    emissive: new THREE.Color(0xffdfa0),
    emissiveIntensity: 0.18,
    roughness: 0.25,
    metalness: 0.04,
    envMapIntensity: 1.0,
  });

  const glassDark = new THREE.MeshStandardMaterial({
    color: 0x1a3450,
    roughness: 0.12,
    metalness: 0.70,
    envMapIntensity: 1.85,
    vertexColors: true,
  });

  // Real alpha-cutout Beijing conifer foliage reused directly from Forbidden City cypress sprays!
  const cypressRef = M.mat_bj_cypress_leaf || M.mat_bj_scale_leaf || M.mat_bj_pine_needle;
  const cedarFoliage = cypressRef
    ? new THREE.MeshStandardMaterial({
        map: cypressRef.map,
        color: new THREE.Color(0x9ec494),
        alphaTest: 0.28,
        alphaToCoverage: !isFast,
        transparent: false,
        side: THREE.DoubleSide,
        roughness: 0.86,
        metalness: 0.01,
        envMapIntensity: 0.48,
        vertexColors: true,
      })
    : new THREE.MeshStandardMaterial({ color: 0x2f542c, roughness: 0.92, vertexColors: true });

  const sqMats = {
    // Ground, roads, lawns
    mat_sq_lane_white:       new THREE.MeshStandardMaterial({ color: 0xd8d3c8, roughness: 0.88, metalness: 0.02 }),
    mat_sq_lane_yellow:      new THREE.MeshStandardMaterial({ color: 0xd49c2a, roughness: 0.82, metalness: 0.03 }),
    mat_sq_flower_red:       new THREE.MeshStandardMaterial({ color: 0x9b241d, roughness: 0.94, vertexColors: true }),
    mat_sq_flower_gold:      new THREE.MeshStandardMaterial({ color: 0xc49124, roughness: 0.90, vertexColors: true }),
    mat_sq_walk_sign: new THREE.MeshStandardMaterial({map:buildSubwaySignTex(aniso,true),roughness:.52}),
    mat_sq_subway_sign:      new THREE.MeshStandardMaterial({ map: buildSubwaySignTex(aniso), roughness: 0.45, metalness: 0.08, envMapIntensity: 0.72 }),
    mat_sq_security_sign:    new THREE.MeshStandardMaterial({ map: buildSecuritySignTex(aniso), roughness: 0.48, metalness: 0.08, envMapIntensity: 0.72 }),
    mat_sq_hedge:            new THREE.MeshStandardMaterial({ color: 0x2c4b25, roughness: 0.94, metalness: 0.01, vertexColors: true }),

    // Calibrated luminous White Hanbaiyu Marble & Qingdao Monument Granite!
    mat_sq_monument_wreath:  new THREE.MeshStandardMaterial({
      map: buildMonumentWreathTex(aniso), roughness: 0.82, metalness: 0.02, envMapIntensity: 0.82,
    }),

    // Chairman Mao Memorial Hall (warm Fujian granite + rich Sichuan Daduhe red plinth + golden-orange glazed roof)
    mat_sq_memorial_plaque: new THREE.MeshStandardMaterial({color:0xffc147,roughness:.189,metalness:.55,emissive:0x9a500d,emissiveIntensity:.55,side:THREE.DoubleSide,envMapIntensity:1.24,vertexColors:true}),
    mat_sq_sculpture_red:    derive(ashlar,  [2.10, 1.56, 1.42], { roughness: 0.84, normalScale: 0.48, env: 0.78 }),

    // Great Hall of the People (warm pale pinkish-beige sandstone + bright pearl-grey marble columns + yellow-over-green glaze!)
    mat_sq_gh_emblem:        new THREE.MeshStandardMaterial({
      alphaTest: .43, roughness:.34, metalness:.36, envMapIntensity:1.33, side:THREE.DoubleSide,
    }),

    // National Museum of China (bright pearl-warm limestone + white-grey square pillars + bronze gmp roof!)
    mat_sq_nm_sign:          new THREE.MeshStandardMaterial({
       alphaTest:.27, roughness: 0.76, metalness: 0.05, envMapIntensity: 0.84,
    }),
    mat_sq_nm_crest_red:     new THREE.MeshStandardMaterial({
      color: 0xd41919, roughness: 0.48, metalness: 0.08, envMapIntensity: 0.92, vertexColors: true, side: THREE.DoubleSide,
    }),

    // Architectural Glass & Metals
    mat_sq_glass_dark:       glassDark,
    mat_sq_gold_metal:       new THREE.MeshStandardMaterial({
      color: 0xebbe54, roughness: 0.32, metalness: 0.74, envMapIntensity: 1.45, vertexColors: true, side: THREE.DoubleSide,
    }),
    mat_sq_steel:            new THREE.MeshStandardMaterial({
      color: 0xd2d6dc, roughness: 0.34, metalness: 0.66, envMapIntensity: 1.30, vertexColors: true,
    }),
    mat_sq_lamp_globe:       lampGlobe,

    // Zhengyangmen Gate Tower & Arrow Tower (fine sunlit Beijing grey brick + warm grey tile & deep jade trim)
    mat_sq_zy_red_wood:      derive(wood,    [1.16, 0.46, 0.42], { roughness: 0.76, normalScale: 0.36, env: 0.76 }),
    mat_sq_zy_hexi:          derive(hexi,    [0.98, 1.24, 1.32], { roughness: 0.80, normalScale: 0.52, env: 0.80 }),
    mat_sq_zy_grey_tile:     derive(greyTile,[1.15, 1.18, 1.20], { roughness: 0.78, normalScale: 0.72, env: 0.76 }),
    mat_sq_zy_green_tile:    derive(impTile, [0.18, 0.78, 0.58], { roughness: 0.40, metalness: 0.10, normalScale: 0.65, env: 1.10 }),
    mat_sq_zy_plaque:        new THREE.MeshStandardMaterial({
      map: buildZhengyangPlaqueTex(aniso), roughness: 0.58, metalness: 0.16, envMapIntensity: 0.92,
    }),
    mat_sq_zy_arrow_dark:    new THREE.MeshStandardMaterial({ color: 0x161414, roughness: 0.95, metalness: 0.02 }),

    // Real Conifer Foliage & Bark
    mat_sq_foliage_cedar:    cedarFoliage,
    mat_sq_bark:             derive(bark,    [0.62, 0.50, 0.40], { roughness: 0.94, normalScale: 0.70, env: 0.48 }),
  };

  for(const [key,colour,rough,metal=0] of [
    ['d_upper',0xdac6a5,.8],['d_wreath',0xdacaaa,.82],['e_petal',0xcdbfa7,.78],['e_stem',0xbba687,.81],
    ['f_satin',0xd0c7b3,.29,.46],['e_mould',0xa59881,.85],['e_bronze',0x796046,.44,.35],['e_door',0x31434c,.235,.26],
    ['e_gold',0xe2ad49,.32,.41],['e_sand',0xcac5b9,.86],['e_front',0xf3b43f,.33,.49],['e_back',0xe5a341,.37,.42]
  ])sqMats['mat_sq_'+key]=new THREE.MeshStandardMaterial({color:colour,roughness:rough,metalness:metal,vertexColors:true,side:THREE.DoubleSide});
  for(const key of ['EB','EC','ED','WB','WC','WA'])for(const tail of ['','info'])sqMats['mat_sq_sign_'+key+tail]=exitSign(key+tail,aniso);
  sqMats.mat_sq_d_lace=new THREE.MeshStandardMaterial({color:0x334044,roughness:.63,map:field('lace',aniso),side:THREE.DoubleSide});
  sqMats.mat_sq_d_lamp=new THREE.MeshStandardMaterial({color:0xd5c49d,emissive:0xffdb94,emissiveIntensity:.15});
  sqMats.mat_sq_nm_sign.alphaMap=field('museum',aniso);
  sqMats.mat_sq_nm_sign.color.setHex(0x493827);
  sqMats.mat_sq_nm_sign.alphaTest=.31;
  sqMats.mat_sq_e_door.emissive.setHex(0x101a22);
  const tune = finishSquare(bank,sqMats);
  // Actual raised strokes. Keep a stable ochre face on both inscriptions in every light.
  for(const k of ['e_front','e_back']){
    const name='mat_sq_'+k;
    sqMats[name]=new THREE.MeshBasicMaterial({name,color:0xa36b1c,toneMapped:false,
     side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
  }

  // === baked: 广场剩余 PBR 材质降为 Lambert/Phong，保留贴图与透明裁切 ===
  if (bank.tier === 'baked') {
    for (const k of Object.keys(sqMats)) {
      if(TC.rich && k.startsWith('mat_sq_sculpt_'))continue;
      const src = sqMats[k];
      if (!src || !(src.isMeshStandardMaterial || src.isMeshPhysicalMaterial || src.isMeshPhongMaterial)) continue;
      if (k === 'mat_sq_plaza_granite') src.color.multiply(new THREE.Color(1.32, 1.34, 1.49));
      if (k === 'mat_sq_plaza_curb') src.color.multiply(new THREE.Color(1.18, 1.18, 1.28));
      if (k === 'mat_sq_asphalt') src.color.multiply(new THREE.Color(1.28, 1.19, 1.41));
      if (k === 'mat_sq_nm_bronze_roof') src.color.multiply(new THREE.Color(0.90, 1.0, 1.43));
      if (k === 'mat_sq_gh_glaze_yellow') src.color.multiply(new THREE.Color(1.0, 1.01, 1.19));
      const metal = /gold|steel|plaque|glass|e_door|e_bronze|f_satin|e_gold|e_mould|e_petal/.test(k) || (src.metalness || 0) > 0.30;
      const o = { map:src.map || null, color:src.color ? src.color.clone() : new THREE.Color(0xffffff),
        vertexColors:!!src.vertexColors, side:src.side, alphaTest:src.alphaTest || 0, alphaMap:src.alphaMap || null,
        transparent:!!src.transparent, opacity:src.opacity === undefined ? 1 : src.opacity,
        emissive:src.emissive ? src.emissive.clone() : new THREE.Color(0x000000),
        emissiveIntensity:src.emissiveIntensity === undefined ? 1 : src.emissiveIntensity, emissiveMap:src.emissiveMap || null,
        depthWrite:src.depthWrite, polygonOffset:src.polygonOffset, polygonOffsetFactor:src.polygonOffsetFactor, polygonOffsetUnits:src.polygonOffsetUnits,
        toneMapped:src.toneMapped };
      const m = metal
        ? new THREE.MeshPhongMaterial({ ...o, specular:new THREE.Color(0x6a5a3a), shininess:/gold|memorial_plaque/.test(k)?58:28 })
        : new THREE.MeshLambertMaterial(o);
      m.name = k;
      m.userData = { ...(src.userData || {}) };
      sqMats[k] = m;
    }
    for (const k of ['mat_sq_lane_white','mat_sq_lane_yellow']) {
      const m = sqMats[k];
      if (m && !m.isMeshBasicMaterial) { m.polygonOffset = true; m.polygonOffsetFactor = -3; m.polygonOffsetUnits = -6; m.needsUpdate = true; }
    }
    applyBakedSquareFinish(bank, sqMats);
  }

  function applyToSquareObject(root, castShadow, recvShadow) {
    root.traverse((obj) => {
      if (!obj.isMesh) return;
      const oldMat = obj.material;
      if (oldMat?.name?.startsWith('mat_sq_sculpt_') && oldMat.map) {
        const relief = sqMats[oldMat.name];
        oldMat.map.anisotropy = aniso;
        relief.map = oldMat.map;
        if (!isFast||TC.rich) {
          relief.bumpMap = relief.map;
          relief.bumpScale = /_(e1|n2_center)$/.test(oldMat.name) ? .014 : .016;
        }
        relief.needsUpdate = true;
      }
      if(oldMat?.name==='mat_sq_gh_emblem' && oldMat.map){
        oldMat.map.anisotropy=aniso;
        sqMats.mat_sq_gh_emblem.map=oldMat.map;
        sqMats.mat_sq_gh_emblem.needsUpdate=true;
      }
      if(oldMat?.name==='mat_sq_e_sun'&&oldMat.map){
        oldMat.map.anisotropy=aniso;
        if (bank.tier === 'baked') {
          if (!sqMats.mat_sq_e_sun) {
            const m = new THREE.MeshLambertMaterial({ name:'mat_sq_e_sun', map:oldMat.map, color:0x9f9787, emissive:new THREE.Color(0x555555), emissiveMap:oldMat.map, emissiveIntensity:.45 });
            sqMats.mat_sq_e_sun = m;
          }
          obj.material = sqMats.mat_sq_e_sun;
        } else {
          oldMat.roughness=.93;oldMat.emissiveMap=oldMat.map;oldMat.emissive.setHex(0x555555);
        }
        }
        if (Array.isArray(oldMat)) {
        obj.material = oldMat.map((m) => sqMats[m?.name] || m);
      } else if (oldMat && sqMats[oldMat.name]) {
        obj.material = sqMats[oldMat.name];
      }
      obj.castShadow = castShadow && !obj.parent?.name?.startsWith('SQ_Plaza_Ground_And_Roads');
      obj.receiveShadow = recvShadow;
    });
  }

  function updateMood(mood) {
    sqMats.mat_sq_d_lamp.emissiveIntensity=mood==='night'?2.6:.15;
    tune(mood);
    const night = mood === 'night';
    const dusk = mood === 'sunset';
    sqMats.mat_sq_lamp_globe.emissiveIntensity = night ? 2.4 : (dusk ? 0.95 : 0.16);
    sqMats.mat_sq_glass_dark.emissive.setHex(night ? 0x242331 : 0x000000);
    sqMats.mat_sq_glass_dark.emissiveIntensity = night ? 0.55 : 0.0;
    for(const k of ['e_front','e_back']){const m=sqMats['mat_sq_'+k];m.color.setHex(night?0xc99138:0xa36b1c);}

    sqMats.mat_sq_gh_emblem.emissive.setHex(night ? 0x522a0e : 0x000000);
    sqMats.mat_sq_gh_emblem.emissiveIntensity = night ? 0.48 : 0.0;
  }

  return { sqMats, applyToSquareObject, updateMood };
}

// Canvas artwork on a physical fascia. Entrance id is shared with the survey table.
function exitSign(code,aniso){
  const info=code.endsWith('info'),open=!info&&['WC','WB'].includes(code);
  const c=document.createElement('canvas'); c.width=info?384:open?256:2048;c.height=info?1024:open?1680:448;
  const g=c.getContext('2d'),w=c.width,h=c.height,station=code[0]==='E'?'天安门东站':'天安门西站';
  const rect=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)};
  const type=(v,x,y,pt,col='#fff',limit=w)=>{g.fillStyle=col;g.font='600 '+pt+'px "Microsoft YaHei",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(v,x,y,limit)};
  function logo(x,y,r){
    g.save();g.translate(x,y);g.scale(r,r);g.lineWidth=.125;g.strokeStyle='#fff';
    g.beginPath();g.arc(0,0,.87,.08,Math.PI*1.93);g.stroke();
    g.beginPath();g.moveTo(-.4,-.56);g.lineTo(-.4,.53);g.lineTo(.02,.53);g.bezierCurveTo(.48,.53,.58,.18,.56,.02);g.lineTo(.9,.02);
    g.moveTo(-.4,-.56);g.lineTo(0,-.56);g.quadraticCurveTo(.47,-.55,.48,-.22);g.stroke();g.restore();
  }
  rect(0,0,w,h,'#173554');
  if(info){
    rect(0,174,w,h-174,'#e5e5db');type(station,192,91,58);type(code[1],192,307,178,'#102542');
    rect(0,458,w,107,'#9a3031');type('1 号线   LINE 1',192,514,41);
    type('北京地铁',192,710,60,'#244967');type('BEIJING SUBWAY',192,794,35,'#244967');
  }else if(open){
    logo(128,129,116);[...'地铁'+station].forEach((s,i)=>type(s,128,332+i*108,86));
    rect(0,1122,w,244,'#f0f0ef');type(code[1],128,1250,184,'#173554');rect(0,1432,w,176,'#9c2835');type('1号线',128,1520,68);
  }else{
    logo(219,223,212);type('地铁'+station,1035,169,144,'white',1158);
    type("TIAN'ANMEN "+(code[0]==='E'?'East':'West')+" Station",1035,321,74,'#e3e7e9',1158);
    if(code==='EB'){rect(1744,0,304,h,'#982b36');type('1',1896,166,178);type('1号线',1896,313,49)}else{rect(1651,0,193,h,'#982b36');type('1',1748,166,178);type('1号线',1748,313,49);type(code[1],1945,174,173);type('出入口',1945,315,48);}
  }
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.flipY=false;map.anisotropy=aniso;
  return new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide,toneMapped:false});
}



