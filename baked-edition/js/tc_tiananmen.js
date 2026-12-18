import { hangFlags } from './tc_wind.js';
import { plantHedges } from './tc_boxwood.js';
import * as THREE from '../vendor/three/build/three.module.js';

// Contemporary additions are kept together, separate from the palace GLBs.
// Crest detail from a photo by Rabs003 (CC BY-SA 3.0). See docs/外景精修说明.md.
function cheapTiananmen(bank,o,metal=false){
  if(bank.tier!=='baked')return new THREE.MeshStandardMaterial(o);
  const {roughness,metalness,envMapIntensity,normalScale,...rest}=o;
  if(metal)return new THREE.MeshPhongMaterial({...rest,specular:new THREE.Color(0x5c4a2e),shininess:42});
  return new THREE.MeshLambertMaterial(rest);
}
export function addGateFront(root,bank) {
  const baked=bank.tier==='baked';
  const detail=new THREE.Group();
  detail.name='Tiananmen · present day';
  root.add(detail);
  const geom=[new THREE.BoxGeometry(),new THREE.CylinderGeometry(.5,.5,1,12),
    new THREE.SphereGeometry(.5,12,8),new THREE.IcosahedronGeometry(.5,0),
    new THREE.SphereGeometry(.5,5,4),new THREE.TorusGeometry(.45,.05,5,12)];
  const finish=[cheapTiananmen(bank,{roughness:.83}),cheapTiananmen(bank,{metalness:.56,roughness:.34,envMapIntensity:1.43},true),cheapTiananmen(bank,{roughness:.96,side:THREE.DoubleSide})];
  const sets=new Map(), unit=new THREE.Object3D();
  function put(g,m,x,y,z,w,h,d,c,rz=0,rx=0,ry=0){
    const id=10*g+m;
    if(!sets.has(id))sets.set(id,[]);
    unit.position.set(x,y,z);
    unit.rotation.set(rx,ry,rz);
    unit.scale.set(w,h,d);
    unit.updateMatrix();
    sets.get(id).push([unit.matrix.clone(),new THREE.Color(c)]);
  }
  const gold=0xd7ae61,steel=0xa69775;
  function frame(x,y,z,w,h,b,d,c,m=0){
    for(const s of [-1,1]){
      put(0,m,x+s*(w+b)/2,y,z,b,h+2*b,d,c);
      put(0,m,x,y+s*(h+b)/2,z,w,b,d,c);
    }
  }
  function board(x,y,z,w,h,map){
    const plane=new THREE.Mesh(new THREE.PlaneGeometry(w,h),cheapTiananmen(bank,{map,roughness:.78}));
    plane.position.set(x,y,z);plane.receiveShadow=true;detail.add(plane);
    return plane;
  }
  const photo=bank.gatePhoto;
  // Pixel coordinates on the original 2048 x 1536 photograph. glTF uses top-left UVs.
  function remap(shape,tl,tr,br,bl,w=2048,h=1536){
    const uv=shape.attributes.uv;
    for(let i=0;i<uv.count;i++){
      const u=uv.getX(i),v=uv.getY(i);
      const p=[0,1].map(j=>(tl[j]*(1-u)+tr[j]*u)*v+(bl[j]*(1-u)+br[j]*u)*(1-v));
      uv.setXY(i,p[0]/w,p[1]/h);
    }
  }
  const insignia=new THREE.CircleGeometry(1.07,64);
  remap(insignia,[941,495],[1003,495],[1003,559],[941,559]);
  const crest=new THREE.Mesh(insignia,cheapTiananmen(bank,{map:photo,roughness:.65}));
  crest.position.set(0,24.59,1053.42);
  detail.add(crest);
  put(1,1,0,24.59,1053.26,2.18,.29,2.18,gold,0,Math.PI/2);
  // A cropped patch of the photographer's seventh view. UVs rectify the four
  // corners in the material, leaving both the painting and its background still.
  const portrait=board(0,9.145,1061.53,4.43,5.95,bank.portrait9);
  remap(portrait.geometry,[14,11],[94,4],[86,130],[3,135],100,138);
  portrait.material.color.setRGB(1.14,1.11,1.09);
  put(0,0,0,9.145,1061.27,4.94,6.43,.49,0x72513d);
  frame(0,9.145,1061.54,4.43,5.95,.174,.198,0xe1c77a,1);
  frame(0,9.145,1061.53,4.78,6.30,.055,.23,0x9e7742,1);
  frame(0,9.145,1061.61,4.405,5.929,.035,.069,0xffebbf,1);

  // Relief lettering: dark recessed outline, shadow on the panel, gilt face.
  function texture(canvas){
    const t=new THREE.CanvasTexture(canvas);
    t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=bank.maxAniso;
    return t;
  }
  let state=0x9217;
  const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
  for(const s of [-1,1]){
    const x=23.42*s,width=28.73,y=9.38,h=2.97;
    const words=s<0?'中华人民共和国万岁':'世界人民大团结万岁';
    const canvas=document.createElement('canvas');
    canvas.width=3072;canvas.height=318;
    const c=canvas.getContext('2d');
    const bg=c.createLinearGradient(0,0,0,318);
    for(const [p,tint] of [[0,'#713343'],[.18,'#984353'],[.74,'#a14957'],[1,'#813747']])bg.addColorStop(p,tint);
    c.fillStyle=bg;c.fillRect(0,0,3072,318);
    for(let j=0;j<24500;j++){
      c.fillStyle=rand()>.5?'rgba(254,224,199,.018)':'rgba(73,38,32,.022)';
      c.fillRect(rand()*3072,rand()*318,.5+rand()*3,rand()*45);
    }
    function glyphs(p,fill,weight){
      p.textAlign='center';p.textBaseline='middle';
      p.font='228px "STZhongsong","SimSun","Songti SC",serif';
      p.fillStyle=fill;p.strokeStyle=fill;p.lineJoin='round';p.lineWidth=weight;
      [...words].forEach((ch,i)=>{
        const dx=222+i*(3072-444)/(words.length-1);
        p.strokeText(ch,dx,163);p.fillText(ch,dx,163);
      });
    }
    c.shadowColor='#2e1013da';c.shadowBlur=8;c.shadowOffsetY=13;c.shadowOffsetX=-4;
    glyphs(c,'#49302b',6.8);
    put(0,0,x,y,1061.28,width+.34,h+.34,.475,0x632830);
    board(x,y,1061.53,width,h,texture(canvas));
    const letters=canvas.cloneNode(),p=letters.getContext('2d');
    glyphs(p,'#ffffff',5.15);
    const alpha=texture(letters);
    for(let i=1;i<=4;i++){
      const panel=board(x,y,1061.53+.029*i,width,h,alpha);
      panel.material.alphaTest=.43;panel.material.color.setHex(i<4?0x886332:0xf5d587);
      panel.material.roughness=.58;panel.material.metalness=i===4?.12:.025;
    }
    frame(x,y,1061.566,width,h,.136,.188,0xdabd7d);
    frame(x,y,1061.527,width+.272,h+.272,.049,.19,0x86503b);
    frame(x,y,1061.663,width+.134,h+.134,.028,.043,0xf7ddb4,1);
  }
  const wave=hangFlags(detail,put);

  // Turned silk lanterns. The rib crests catch sunlight while the recessed
  // panels carry a repeating band of curled gold cloud ornaments.
  function lanternSkin(){
    const c=document.createElement('canvas');c.width=1536;c.height=512;
    const p=c.getContext('2d');
    const grad=p.createLinearGradient(0,0,0,512);
    for(const [u,col] of [[0,'#6e0812'],[.24,'#c51125'],[.5,'#e4162a'],[.74,'#c4071b'],[1,'#760612']])grad.addColorStop(u,col);
    p.fillStyle=grad;p.fillRect(0,0,1536,512);
    for(let i=0;i<48;i++){
      const g=p.createLinearGradient(i*32,0,(i+1)*32,0);
      g.addColorStop(0,'#52051370');g.addColorStop(.12,'#ffba911d');g.addColorStop(.78,'#fc801b08');g.addColorStop(1,'#61011470');
      p.fillStyle=g;p.fillRect(i*32,0,32,512);
    }
    p.strokeStyle='#f69d36';p.lineWidth=5.8;p.lineCap='round';
    for(let i=0;i<12;i++)for(const dir of [-1,1]){
      p.save();p.translate(i*128+64,381);p.scale(dir,1);
      p.beginPath();p.moveTo(0,39);p.bezierCurveTo(-2,9,36,-1,37,-19);
      p.bezierCurveTo(38,-46,0,-46,1,-20);p.bezierCurveTo(2,-5,25,-8,18,-24);p.stroke();
      p.beginPath();p.moveTo(9,36);p.bezierCurveTo(37,-1,53,31,64,-10);p.bezierCurveTo(39,-28,32,7,50,0);p.stroke();
      p.restore();
    }
    p.fillStyle='#ffb54e';for(const y of [41,54,426,441])p.fillRect(0,y,1536,4);
    return texture(c);
  }
  const silk=cheapTiananmen(bank,{map:lanternSkin(),roughness:.66,emissive:0xff300b,emissiveIntensity:.052});
  silk.emissiveMap=silk.map;
  const shade=new THREE.SphereGeometry(1,192,42,.0,Math.PI*2,.18,Math.PI-.36);
  const pos=shade.attributes.position;
  for(let i=0;i<pos.count;i++){
    const r=1-.014*Math.cos(48*Math.PI*2*shade.attributes.uv.getX(i));
    pos.setXYZ(i,pos.getX(i)*r,pos.getY(i),pos.getZ(i)*r);
  }
  shade.computeVertexNormals();
  for(const s of [-1,1])for(let i=1;i<=4;i++){
    const x=s*62/9*i,z=1055.27,y=16.97;
    const lamp=new THREE.Mesh(shade,silk);
    lamp.position.set(x,y,z);lamp.scale.set(1.62,1.363,1.62);
    lamp.castShadow=true;lamp.receiveShadow=true;detail.add(lamp);
    put(1,1,x,18.99,z,.064,1.7,.064,0x806440);
    for(const dir of [-1,1]){
      for(const [d,r,h,col] of [[1.293,.96,.103,0xa0341b],[1.356,.89,.074,0xf5b546],[1.425,.77,.084,0xdd711d],[1.47,.72,.045,0xffce68]])
        put(1,1,x,y+dir*d,z,r,h,r,col);
    }
    put(1,1,x,15.284,z,.455,.427,.455,gold);
    put(2,1,x,15.01,z,.385,.38,.385,0xdf8031);
    for(let k=0;k<20;k++){
      const angle=k*Math.PI/10;
      put(1,0,x+.168*Math.cos(angle),14.385,z+.168*Math.sin(angle),.046,.98+rand()*.089,.046,k%2?0xd58c26:0xe9b941);
    }
  }
  // Glazed globes, angled brackets and recessed bases on either side of the passage.
  const opal=cheapTiananmen(bank,{color:0xfff5dc,emissive:0xffe0ac,emissiveIntensity:.36,roughness:.31});
  const orb=new THREE.SphereGeometry(.151,20,12);
  for(let n=-2;n<=2;n++)for(const s of [-1,1])for(const z of [1049,1037,1029]){
    const x=n*13+s*([2.76,2.215,1.69][Math.abs(n)]-.089),h=[2.79,2.59,2.34][Math.abs(n)];
    put(0,1,x,h,z,.059,.33,.145,0x413837);
    put(1,1,x-s*.172,h+.04,z,.054,.38,.054,0x3b3134,s*1.15);
    put(1,1,x-s*.33,h+.008,z,.131,.129,.131,0x463838);
    const globe=new THREE.Mesh(orb,opal);globe.position.set(x-s*.33,h-.16,z);detail.add(globe);
  }
  function balustrade(start,end,z){
    const n=Math.round((end-start)/1.84);
    for(const sign of [-1,1]){
      for(const y of [.24,.34,.93,1.03])put(0,1,sign*(end+start)/2,y,z,end-start,.035,.044,gold);
      for(let i=0;i<=n;i++){
        const x=sign*(start+(end-start)*i/n);
        put(1,1,x,.60,z,.081,1.17,.081,gold);
        put(2,1,x,1.183,z,.131,.192,.131,gold);
        put(0,1,x,.097,z,.204,.194,.28,steel);
        if(i===n)continue;
        for(let k=1;k<=8;k++){
          const a=x+sign*(end-start)/n*k/9;
          put(1,1,a,.62,z,.021,.79,.021,gold);
          put(5,1,a,.644,z,.213,.34,.20,gold);
        }
      }
    }
  }
  balustrade(5.6,90.1,1121.97);
  balustrade(1.1,86.2,1078.62);

  // Painted tie beams and carved spandrels above the nine bays.
  const belt=document.createElement('canvas');belt.width=1536;belt.height=152;
  const brush=belt.getContext('2d');
  brush.fillStyle='#474840';brush.fillRect(0,0,1536,152);
  for(const [b,color] of [[2,'#bf9963'],[11,'#9da48e'],[19,'#79817d']]){
    brush.lineWidth=4;brush.strokeStyle=color;brush.strokeRect(b,b,1536-2*b,152-2*b);
  }
  for(let k=0;k<3;k++){
    const ox=32+k*496;
    brush.fillStyle=k===1?'#413e37':'#314349';brush.fillRect(ox,26,480,100);
    brush.lineWidth=5;brush.strokeStyle='#cdb686';
    brush.beginPath();
    for(const [x,y] of [[0,50],[43,3],[437,3],[480,50],[437,97],[43,97],[0,50]])brush.lineTo(ox+x,26+y);
    brush.stroke();
    for(let i=0;i<7;i++){
      brush.save();brush.translate(ox+77+54*i,76);
      brush.lineWidth=2.7;brush.strokeStyle=i%2?'#c59352':'#9aa795';
      for(let j=0;j<6;j++){
        brush.beginPath();brush.moveTo(1,2);brush.bezierCurveTo(13,-19,23,-13,27,0);brush.bezierCurveTo(23,6,5,4,1,2);brush.stroke();brush.rotate(Math.PI/3);
      }
      brush.restore();
    }
  }
  const frieze=texture(belt);
  const span=62/9;
  for(let i=-4;i<=4;i++){
    const x=i*span;
    put(0,0,x,19.38,1055.08,span,.71,.75,0x534135);
    board(x,19.38,1055.462,span-.052,.68,frieze);
    for(const s of [-1,1]){
      for(const [dx,dy,w,h] of [[.72,18.96,1.19,.146],[.64,18.83,.96,.124],[.54,18.72,.724,.105],[.43,18.605,.506,.146]]){
        put(0,0,x+s*(span*.5-dx),dy,1055.04,w,h,.613,0x8c8065);
        put(0,1,x+s*(span*.5-dx),dy+.032,1055.36,w-.051,.034,.058,0xb19b6f);
      }
    }
  }

  // Traditional watch rooms on the two wings, set clear of the outer portals.
  for(const side of [-1,1]){
    const x=side*33.1,z=1068.63;
    put(0,0,x,.24,z,7.26,.47,3.82,0xc3b496);
    put(0,0,x,1.596,z,6.95,2.31,3.36,0x772326);
    for(let i=-4;i<=4;i++){
      const px=x+.745*i;
      put(0,1,px,1.86,z+1.701,.65,1.25,.046,0x73767a);
      frame(px,1.86,z+1.74,.632,1.21,.05,.056,0x7c2924);
      for(const s of [-1,1]){
        put(0,0,px+.112*s,1.86,z+1.76,.023,1.19,.021,0x63221e);
        for(let j=-1;j<=1;j++)put(0,0,px,1.86+j*.393,z+1.76,.718,.032,.029,0x682421,s*.58);
      }
      frame(px,.842,z+1.687,.575,.618,.045,.05,0x953529);
    }
    for(const s of [-1,1]){
      const a=s*.443;
      put(0,0,x,3.154,z+s*1.118,7.76,.16,2.527,0xad501b,0,a);
      put(0,0,x,2.633,z+s*2.186,7.76,.119,.153,0x89381f);
      for(let i=-24;i<=24;i++){
        const tint=[0xc97417,0xd68926,0xda9124][(i+24)%3];
        put(1,0,x+i*.158,3.25,z+s*1.108,.109,2.532,.109,tint,0,Math.PI/2+a);
        put(2,0,x+i*.158,2.706,z+s*2.24,.127,.122,.117,0xe1992e);
      }
      for(const sign of [-1,1])
        put(0,0,x+sign*3.61,3.05,z+s*.986,.16,.21,2.214,0x86261f,0,a);
    }
    put(1,0,x,3.762,z,.194,7.865,.194,0xb76c20,Math.PI/2);
  }

  const flood=[];
  detail.traverse(node=>{
    if(!node.isMesh || node.isInstancedMesh || node.material===silk || node.material===opal)return;
    const mat=node.material;
    if(!mat.map || flood.includes(mat))return;
    mat.emissiveMap=mat.map;mat.emissive.copy(mat.color);mat.emissiveIntensity=0;
    flood.push(mat);
  });
  // A shallow wash of warm light across the painted brackets at dusk.
  if(!baked)for(const x of [-24,0,24]){
    const light=new THREE.PointLight(0xffb765,0,21,1.57);
    light.position.set(x,17.25,1061.2);detail.add(light);flood.push(light);
  }
  let lastMood;
  const beds=plantHedges(detail,bank,put,rand);
  root.userData.updateGate=(time,mood,eye)=>{
    beds.visible=eye.y<115 && Math.abs(eye.z-1100)<390;
    if(beds.visible)wave(time);
    if(mood===lastMood)return;
    lastMood=mood;
    const power=mood==='night'?1:mood==='sunset'?.23:0;
    for(const m of flood){
      if(m.isLight)m.intensity=43*power;
      else m.emissiveIntensity=.74*power;
    }
    finish[1].emissive.setHex(0xffad44);finish[1].emissiveIntensity=.29*power;
    finish[0].emissive.setHex(0xdb723a);finish[0].emissiveIntensity=.09*power;
    silk.emissiveIntensity=({morning:.083,noon:.034,sunset:.35,night:.91})[mood] || .04;
    opal.emissiveIntensity=mood==='night'?2:.36;
  };
  for(const [id,items] of sets){
    const batch=new THREE.InstancedMesh(geom[Math.floor(id/10)],finish[id%10],items.length);
    items.forEach(([mat,col],i)=>{batch.setMatrixAt(i,mat);batch.setColorAt(i,col)});
    batch.castShadow=id%10<2;batch.receiveShadow=true;batch.computeBoundingSphere();detail.add(batch);
  }
}

