import * as THREE from '../vendor/three/build/three.module.js';
import { addGateFront } from './tc_tiananmen.js';
import { createSquareMaterials } from './tc_square_materials.js';

/**
 * R16 1:1 Tiananmen Square Context Loader (js/tc_square.js)
 * Lazy-streams 4 independent 18-bit Draco GLBs ONLY when viewing modern square/Tiananmen shots,
 * preserving Astra's tc_tiananmen.js (portrait, slogans, flags, lanterns, hedges) 100% intact!
 */
const SQUARE_GLBS = [
  'sq_plaza_monument.glb',
  'sq_memorial_zhengyang.glb',
  'sq_great_hall.glb',
  'sq_national_museum.glb',
];

export function createSquare(parent, bank, gltfLoader, renderer) {
  const root = new THREE.Group();
  root.name = 'Modern_square_1to1';

  const sqMatLib = createSquareMaterials(bank);
  const isFast = bank.tier === 'fast';
  const baked = bank.tier === 'baked';
  const loadedSockets = {};
  let loaded = 0;

  // Keep Astra's Tiananmen Gate contemporary facade (portrait, slogans, animated flags, lanterns, boxwood hedges)
  addGateFront(root, bank);
  // R16 reserved these two external anchors in square_sockets.json. Expose the
  // same registration points to Tripo without adding visible geometry to the gate.
  for (const [side, x] of [['w',-38.5],['e',38.5]]) {
    const anchor=new THREE.Object3D();
    anchor.name='socket_sq_tiananmen_lion_'+side;
    anchor.position.set(x,.30,1084);
    root.add(anchor);
    loadedSockets[anchor.name]=anchor;
  }
  // Keep the removable WC forecourt clear of the older road and leave the stairwell open.
  const court = new THREE.Group();
  court.name = 'Subway_WC_forecourt';
  const tile = document.createElement('canvas');
  tile.width = tile.height = 512;
  const ctx = tile.getContext('2d');
  ctx.fillStyle='#aaa398';ctx.fillRect(0,0,512,512);
  let seed=81332;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<4;i++)for(let j=0;j<8;j++){
    const v=189+Math.floor(rand()*9);
    ctx.fillStyle='rgb('+[v+7,v+1,v-7].join(',')+')';
    ctx.fillRect(i*128+1,j*64+1,127,63);
  }
  for(let i=0;i<52000;i++){
    ctx.fillStyle=rand()>.5?'rgba(70,49,20,.07)':'rgba(255,250,232,.14)';
    ctx.fillRect(rand()*512,rand()*512,1.5,1.5);
  }
  const tex = new THREE.CanvasTexture(tile);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=isFast?1:4;
  const mat=baked?new THREE.MeshLambertMaterial({map:tex}):new THREE.MeshStandardMaterial({map:tex,roughness:.88});
  const rim=baked?new THREE.MeshLambertMaterial({color:0xb7afa1}):new THREE.MeshStandardMaterial({color:0xb7afa1,roughness:.84});
  function slab(x0,x1,z0,z1,h,material){
    const g=new THREE.BoxGeometry(x1-x0,h-.15,z1-z0);
    const {uv,position} = g.attributes;
    const x=(x1+x0)/2,z=(z1+z0)/2;
    for(let i=0;i<uv.count;i++)uv.setXY(i,(position.getX(i)+x+610)/6,-(position.getZ(i)+z-1182)/6);
    const m=new THREE.Mesh(g,material);
    m.position.set(x,(h+.15)/2,z);m.receiveShadow=true;court.add(m);
  }
  slab(-610,-511,1182.42,1192.87,.296,mat);
  slab(-610,-511,1199.13,1209.58,.296,mat);
  slab(-610,-602.2,1192.87,1199.13,.296,mat);
  slab(-588.65,-511,1192.87,1199.13,.296,mat);
  slab(-610,-511,1182,1182.42,.309,rim);
  slab(-610,-511,1209.58,1210,.309,rim);
  root.add(court);

  const origUpdateGate = root.userData.updateGate;
  let lastSqMood = '';
  root.userData.updateGate = (time, mood, eye) => {
    if (origUpdateGate) origUpdateGate(time, mood, eye);
    if (mood !== lastSqMood) {
      lastSqMood = mood;
      sqMatLib.updateMood(mood);
    }
  };
  root.userData.sockets = loadedSockets;

  // Stream all 4 surveyed 1:1 Tiananmen Square GLBs on demand
  // Yield between large image uploads. Preparing them in a single draw can stall
  // the GPU watchdog when the city and square are both resident.
  const pause=()=>new Promise(done=>setTimeout(done,3));
  async function preloadSurfaces(model){
    const surfaces=new Set();
    model.traverse(obj=>{
      if (!obj.isMesh) return;
      for(const m of [obj.material].flat()) for(const tex of [m?.map,m?.normalMap]){
        if(tex?.image?.width>=(TC.mobile?512:1400)) surfaces.add(tex);
      }
    });
    for(const tex of surfaces){
      const img=tex.image,limit=TC.mobile?(TC.texCap||512):TC.hdLite?(TC.texCap||1024):(img.width>4600 || bank.tier!=='ultra' && model.name!=='sq_plaza_monument' || bank.tier==='baked') ? 2048 : (isFast?1024:bank.tier==='balanced'?2048:4096);
      if((!TC.rich||TC.hdLite) && (TC.mobile || bank.tier!=='ultra'||TC.hdLite) &&img.width>limit && typeof ImageBitmap!=='undefined' && img instanceof ImageBitmap){
        try{
          const tw=limit,th=Math.max(1,Math.round(limit*img.height/img.width));
          let scaled=await createImageBitmap(img,{resizeWidth:tw,resizeHeight:th,resizeQuality:'high',colorSpaceConversion:'none',premultiplyAlpha:'none'});
          if(scaled&&(scaled.width!==tw||scaled.height!==th)){try{scaled.close?.()}catch(_){}scaled=null}
          if(!scaled){const c=document.createElement('canvas');c.width=tw;c.height=th;c.getContext('2d').drawImage(img,0,0,tw,th);if(TC.mobile){try{scaled=await createImageBitmap(c);c.width=1;c.height=1}catch(_){scaled=c}}else scaled=c}
          tex.image=scaled;tex.needsUpdate=true;img.close();
        }catch(e){ /* Retain the unscaled source on older browsers. */ }
      }
      if(renderer)renderer.initTexture(tex);
      await pause();
    }
  }
  const lanes=Array.from({length:TC.weak||TC.rich?1:2},()=>Promise.resolve());let laneIndex=0;
  function schedule(load){
    const j=laneIndex++%lanes.length;const task=lanes[j].then(load);
    lanes[j]=task.then(pause,pause);
    return task;
  }
  const promises = SQUARE_GLBS.map((file) => schedule(()=>new Promise((resolve,reject) => {
    if (!gltfLoader) {
      resolve(null);
      return;
    }
    gltfLoader.load(
      `assets/models_opt/${file}`,
      (gltf) => {
        const sceneRoot = gltf.scene;
        sceneRoot.name = file.replace('.glb', '');
        sqMatLib.applyToSquareObject(sceneRoot, !isFast, true);
        sceneRoot.traverse((node) => {
          // Keep the survey masses replaceable but leave their four dressed plinths clear.
          if (node.name === 'SQ_Memorial_Group_Placeholders') node.visible = false;
          if (node.name && node.name.startsWith('socket_')) {
            loadedSockets[node.name] = node;
          }
        });
        preloadSurfaces(sceneRoot).then(()=>{
          root.add(sceneRoot);TC.wake();
          loaded++;
          resolve(sceneRoot);
        },reject);
      },
      undefined,
      (err) => {
        reject(err);
      },
    );
  })));

  // Load additions only with the modern district. Preserve every socket transform.
  // R30.2.3: hdLite（低显存兼容）跳过 5 个中型广场陈设 GLB（约 160MB，含 4 座纪念堂浮雕），
  // 保留主体广场模型；显著降低老核显/8GB 机器在首帧前的 WASM/内存峰值。
  const details = gltfLoader && !TC.hdLite ? ['stoneguardian', ...['nw','ne','sw','se'].map(k=>'memorial-'+k)] : [];
  // Keep the same finite HDR guarantee as the stone, including tangent seams.
  function guardStone(m){
    m.onBeforeCompile=s=>{
      s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',
        'if(any(isnan(outgoingLight))||any(isinf(outgoingLight))) outgoingLight=vec3(.37,.33,.28); outgoingLight=clamp(outgoingLight,vec3(0.),vec3(12.));\n#include <opaque_fragment>');
    };
  }
  const dress = details.map(id=>schedule(async ()=>{
    const {scene} = await gltfLoader.loadAsync('assets/fine/'+id+'-medium.glb');
    scene.traverse(obj=>{
      if(!obj.isMesh) return;
      obj.castShadow=!isFast;
      obj.receiveShadow=true;
      if (baked && !TC.rich) {
        const src=obj.material;
        if (id==='stoneguardian') {
          obj.material=new THREE.MeshLambertMaterial({map:src.map||null, color:new THREE.Color(0xf2e2c8), vertexColors:!!src.vertexColors, side:src.side, alphaTest:src.alphaTest||0});
        } else {
          obj.material=new THREE.MeshLambertMaterial({map:null, color:new THREE.Color(0xd8cab0), vertexColors:!!src.vertexColors, side:src.side, alphaTest:src.alphaTest||0, emissive:new THREE.Color(0x3a3126), emissiveIntensity:.14});
        }
        if(obj.material.map) obj.material.map.anisotropy=4;
        return;
      }
      obj.material.envMapIntensity=.49;
      if(id==='stoneguardian'){
        obj.material.color.setRGB(.96,.89,.79);
        obj.material.roughness=.83; guardStone(obj.material);
      }
      else{
        const m=obj.material;
        m.roughness=.86;m.metalness=0;m.envMapIntensity=.41;m.emissive.setHex(0x473723);m.emissiveIntensity=.105;
        m.normalScale?.setScalar(id.startsWith('memorial-n')?.31:.43);
        m.onBeforeCompile=shader=>{
          shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
            float value=dot(diffuseColor.rgb,vec3(.24,.66,.10));
            float broad=dot(textureLod(map,vMapUv,3.2).rgb,vec3(.24,.66,.10));
            float detail=clamp((value-broad)/(.085+broad),-.39,.34);
            diffuseColor.rgb=vec3(.487,.419,.335)*clamp(.65+.67*value+.39*detail,.43,1.21);`);
        };
      }
      if(obj.material.map) obj.material.map.anisotropy=isFast?1:4;
    });
    await preloadSurfaces(scene);
    return scene;
  }));
  root.userData.ready = Promise.all([Promise.all(promises),Promise.allSettled(dress)]).then(([,results]) => {
    const placed=[];
    for (const [i,item] of results.entries()){
      if(item.status!=='fulfilled'){throw item.reason || Error('缺少广场陈设 '+details[i])}
      if(i===0){
        const stone=baked?new THREE.MeshLambertMaterial({color:0xc9c1b2}):new THREE.MeshStandardMaterial({color:0xc9c1b2,roughness:.85});
        for(const side of ['w','e']){
          const group=new THREE.Group();
          group.name='Guardian_'+side;
          // fc_base_moat ends the apron at Z=1082, Y=-.02. The reserved
          // coordinate lies over water. Offset the removable child only.
          group.position.set(0,-.321,-3.66);
          const lion=item.value.clone();
          lion.rotation.y=.87;
          lion.scale.setScalar(2.79);
          lion.position.y=.082;
          if(side==='w'){group.scale.x=-1;guardianCub(group,lion,isFast,baked);}
          group.add(lion);
          for(const [y,h,w,d] of [[0,.086,1.87,2.03]]){
            const base=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),stone);
            base.position.y=y+h/2;
            base.castShadow=!isFast; base.receiveShadow=true; group.add(base);
          }
          loadedSockets['socket_sq_tiananmen_lion_'+side].add(group);
          placed.push(group.name);
        }
      }else{
        const slot=loadedSockets['socket_sq_memorial_group_'+details[i].slice(-2)];
        if(slot){
          item.value.name='Sculpture_'+details[i];
          item.value.position.y=i<=2?-1.217:-.68;
          slot.add(item.value);placed.push(item.value.name);
        }
      }
    }
    TC.wake(); return {loaded, sockets:Object.keys(loadedSockets),placed};
  });
  root.userData.ready.catch(TC.fail);
  root.userData.setAprons=prepareAprons(parent);
  parent.add(root);
  return root;
}

// R16D — subtract stair apertures from copies of the older ground meshes.
// No historic asset or shared material is changed. Switching back restores object identity.
function prepareAprons(parent){
  const variants=[];
  const holes=[[396.15,411,1108.87,1115.13],[268.87,275.13,1207.75,1221.4],[378.87,385.13,1203.55,1219.6],[-466.40,-452.45,1103.87,1110.13],[-608.35,-596.5,1100.87,1107.13],[-602.2,-588.65,1192.87,1199.13], ...[[-96,1192],[96,1192],[-148,1936],[148,1936]].map(([x,z])=>[x-9,x+8.43,z-3.25,z+3.25])];
  function cut(original){
    const pos=original.attributes.position, index=original.index;
    const keys=Object.keys(original.attributes);
    const attr=keys.map(k=>original.attributes[k]);
    const data=attr.map(a=>Array.from({length:a.count*a.itemSize},(_,i)=>
      a.getComponent(Math.floor(i/a.itemSize),i%a.itemSize)));
    const xyz=data[keys.indexOf('position')];
    let faces=index ? Array.from(index.array) : Array.from({length:pos.count},(_,i)=>i);
    const intersection=(a,b,t)=>{
      const id=xyz.length/3;
      data.forEach((arr,j)=>{
        const dim=attr[j].itemSize;
        for(let i=0;i<dim;i++)arr.push(arr[a*dim+i]+t*(arr[b*dim+i]-arr[a*dim+i]));
      });
      return id;
    };
    function add(out,poly){
      for(let i=1;i+1<poly.length;i++)out.push(poly[0],poly[i],poly[i+1]);
    }
    for(const [a0,a1,b0,b1] of holes){
      const next=[], planes=[[0,a0,1],[0,a1,-1],[2,b0,1],[2,b1,-1]];
      for(let i=0;i<faces.length;i+=3){
        let poly=faces.slice(i,i+3);
        if(planes.some(([axis,k,d])=>poly.every(v=>(xyz[v*3+axis]-k)*d<=0))){add(next,poly);continue;}
        for(const [axis,k,d] of planes){
          const inner=[],outer=[];
          for(let j=0;j<poly.length;j++){
            const a=poly[j],b=poly[(j+1)%poly.length];
            const da=(xyz[3*a+axis]-k)*d, db=(xyz[3*b+axis]-k)*d;
            if(da>=0)inner.push(a);
            if(da<=0)outer.push(a);
            if(da*db<0){const v=intersection(a,b,da/(da-db));inner.push(v);outer.push(v);}
          }
          add(next,outer);poly=inner;if(poly.length<3)break;
        }
      }
      faces=next;
    }
    const result=new THREE.BufferGeometry();
    keys.forEach((k,j)=>result.setAttribute(k,new THREE.Float32BufferAttribute(data[j],attr[j].itemSize)));
    result.setIndex(faces);result.computeBoundingSphere();
    return result;
  }
  function discover(){
    parent.traverse(m=>{
      if(!m.isMesh||!/^Moat_bridges_and_courts|^Distant_Beijing/.test(m.name))return;
      if(variants.some(v=>v.mesh===m))return;
      const geo=m.geometry;
      if(!geo.boundingBox)geo.computeBoundingBox();
      const box=geo.boundingBox;
      if(box.max.z<1098||box.min.y>.31||box.max.x< -610||box.min.x>420)return;
      variants.push({mesh:m,original:geo,opened:cut(geo)});
    });
  }
  return active=>{
    if(active && variants.length<2)discover();
    for(const v of variants)v.mesh.geometry=active?v.opened:v.original;
    return variants.length;
  };
}



// Recess the existing sphere and seat a cub and its forelegs under the western paw.
// Coordinates are in metres in the local frame before the west-side reflection.
function guardianCub(group,lion,isFast,baked=false){
  const lionStoneShader=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
      'if(any(isnan(outgoingLight))||any(isinf(outgoingLight))) outgoingLight=vec3(.37,.33,.28); outgoingLight=clamp(outgoingLight,vec3(0.),vec3(12.));\n#include <opaque_fragment>');
  };
  lion.traverse(o=>{
    if(!o.isMesh)return;
    const geo=o.geometry=o.geometry.clone(),v=geo.attributes.position;
    // Re-fitted patch has no valid source tangent frame.
    o.material=o.material.clone();
    if(!baked)o.material.onBeforeCompile=lionStoneShader;
    o.material.normalMap=null;geo.deleteAttribute('tangent');
    const sn=Math.sin(.87),cs=Math.cos(.87);
    for(let i=0;i<v.count;i++){
      let x=(cs*v.getX(i)+sn*v.getZ(i))*2.79,y=v.getY(i)*2.79,z=(cs*v.getZ(i)-sn*v.getX(i))*2.79;
      if(x>-.23||x<-.84||z<.44||y>.992||y<.682)continue;
      const fade=THREE.MathUtils.smoothstep(y,.682,.734)*(1-THREE.MathUtils.smoothstep(y,.88,.992))*THREE.MathUtils.smoothstep(z,.44,.78);
      x+=(-.55-x)*.17*fade;z-=(z-.51)*.59*fade;
      v.setXYZ(i,(cs*x-sn*z)/2.79,y/2.79,(sn*x+cs*z)/2.79);
    }
    v.needsUpdate=true;geo.computeVertexNormals();
    const normals=geo.attributes.normal;
    for(let i=0;i<normals.count;i++){
      if(!(Math.hypot(normals.getX(i),normals.getY(i),normals.getZ(i))>.001))normals.setXYZ(i,0,1,0);
    }
  });
  const fur=baked?new THREE.MeshLambertMaterial({color:0xc8bfb0}):new THREE.MeshStandardMaterial({color:0xc8bfb0,roughness:.84});
  const recess=baked?new THREE.MeshLambertMaterial({color:0x756e63}):new THREE.MeshStandardMaterial({color:0x756e63,roughness:.86});
  const stone=baked?new THREE.MeshLambertMaterial({color:0xaea594}):new THREE.MeshStandardMaterial({color:0xaea594,roughness:.86});
  if(!baked)[fur,recess,stone].forEach(m=>m.onBeforeCompile=lionStoneShader);
  const cub=new THREE.Group();cub.name='Western_guardian_cub';
  cub.position.set(-.506,.943,.785);group.add(cub);
  const sphere=new THREE.SphereGeometry(1,16,12);
  function lump(x,y,z,a,b,c,m=fur,t=0){
    const part=new THREE.Mesh(sphere,m);part.position.set(x,y,z);part.scale.set(a,b,c);part.rotation.z=t;
    part.castShadow=!isFast;part.receiveShadow=true;cub.add(part);
  }
  lump(.197,-.056,-.043,.224,.118,.127,fur,-.17);
  lump(.039,-.044,.026,.128,.105,.117);
  lump(0,0,.088,.145,.126,.108);
  for(let s of [-1,1]){
    lump(.113*s,.079,.072,.067,.069,.052,fur,-s*.34);
    lump(.121*s,.088,.109,.033,.034,.025,stone);
    for(let i=0;i<5;i++){
      let a=i*.48-.79;
      lump(s*Math.cos(a)*.121,Math.sin(a)*.121,.132,.042,.044,.043,fur);
    }
    lump(.058*s,.017,.183,.038,.026,.017,stone);
    lump(.054*s,.016,.195,.016,.015,.012,recess);
    lump(.056*s,.039,.182,.053,.019,.021,fur,s*.29);
    lump(.038*s,-.046,.195,.056,.046,.04);
    lump(.338+s*.038,-.024,-.028+s*.052,.066,.12,.063,fur,-.41);
    lump(.394+s*.038,.068,-.033+s*.052,.069,.052,.057);
    lump(.16,.003,s*.075,.052,.115,.049,fur,.45);
    lump(.105,.106,s*.075,.065,.049,.052);
  }
  lump(0,-.076,.178,.064,.033,.041,stone);lump(0,-.012,.229,.04,.026,.018,recess);
  const curve=new THREE.CatmullRomCurve3([[.3,-.091,-.082],[.467,-.095,-.04],[.54,-.044,-.04],[.55,.036,-.06],[.514,.054,-.058],[.50,.019,-.07]].map(t=>new THREE.Vector3(...t)));
  cub.add(new THREE.Mesh(new THREE.TubeGeometry(curve,22,.021,9,false),fur));
}
