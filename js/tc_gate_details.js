import * as THREE from '../vendor/three/build/three.module.js';

// Hardware transforms come from the individual gate models, in local metres.
// A group per gate keeps most of the small metal parts out of the frustum.
export function mountHardware(scene, bank) {
  const leaves=[];
  scene.traverse(node=>{
    if(node.userData.gateLeaves) leaves.push(...JSON.parse(node.userData.gateLeaves));
  });
  if(!leaves.length)return;
  const metals=bank.materials;
  const brass=metals.mat_bj_gilded_bronze.clone();
  brass.vertexColors=false;
  brass.roughness=.34;
  brass.color.setHex(0xe9ba67);
  brass.metalness=.71;
  brass.emissiveIntensity=.079;
  const dark=brass.clone();
  dark.color.setHex(0x98713b);
  dark.roughness=.54;
  // A burnished dome catches sky above and a warm courtyard reflection below.
  // The recessed plate has a softer response so it reads behind the ring.
  let polished, backing;
  if (bank.tier === 'ultra') {
    polished = brass.clone();
    polished.setValues({ metalness:.91, roughness:.272, envMapIntensity:2.95, emissiveIntensity:0 });
    polished.normalScale.set(.28,.28);
    backing = dark.clone();
    backing.setValues({ metalness:.72, roughness:.45, envMapIntensity:1.49, emissiveIntensity:0 });
  }
  const stud=new THREE.SphereGeometry(1,TC.quality==='ultra'?14:6,TC.quality==='ultra'?9:4);
  const torus=new THREE.TorusGeometry(1,.116,TC.quality==='ultra'?9:5,TC.quality==='ultra'?36:15);
  const unit=new THREE.Object3D();
  for(const quadrant of new Set(leaves.map(o=>Math.round(o[2]/120)))){
    const parts=[[],[],[]];
    for(const [x,y,z,w,h,sign,axis,handle] of leaves){
      if(Math.round(z/120)!==quadrant)continue;
      const size=Math.min(.107,w*.034,h*.032);
      const yaw=axis?sign*Math.PI*.5:sign===1?Math.PI:0;
      function part(type,lift,up,out,sx,sy,sz,light=1,roll=0){
        unit.position.set(x+sign*(axis?out:-lift),y+up,z-sign*(axis?lift:out));
        unit.scale.set(sx,sy,sz);
        unit.rotation.set(0,yaw,roll,'YXZ');
        unit.updateMatrix();
        parts[type].push([unit.matrix.clone(),light]);
      }
      const gridX=(w-.48)/8, gridY=(h-.59)/8;
      for(let j=0;j<9;j++) for(let i=0;i<9;i++){
        const u=(i-4)*gridX,v=.30+j*gridY;
        const tone=.88+.10*Math.sin(i*41+j*15+x*3.7);
        part(1,u,v,.028,size*1.21,size*1.21,size*.29,tone);
        part(0,u,v,.042,size,size,size*.78,tone);
      }
      const r=Math.min(.192,gridX*.564,gridY*.192);
      const u=handle*gridX*2.99, v=.3+gridY*3.56;
      part(1,u,v,.048,1.45*r,1.51*r,.29*r);
      for(let j=0;j<14;j++){
        const a=j*Math.PI/7;
        part(0,u+1.04*r*Math.cos(a),v+1.04*r*Math.sin(a),.073,.55*r,.23*r,.24*r,.84,a);
      }
      part(0,u,v,.082,.90*r,.92*r,.42*r);
      part(2,u,v,.10,r,r,.84*r);
      for(const side of [-1,1]){
        part(0,u+side*.36*r,v+.26*r,.065+r*.41,.32*r,.17*r,.19*r,.94,side*.43);
        part(1,u+side*.32*r,v+.07*r,.076+r*.42,.106*r,.11*r,.115*r);
      }
      part(0,u,v-.25*r,.09+r*.72,.27*r,.35*r,.46*r);
      part(2,u,v-1.18*r,.086+r*.94,.97*r,.97*r,1.23*r);
    }
    for(const [i,entries] of parts.entries()){
      const inst=new THREE.InstancedMesh(i===2?torus:stud,i===1?dark:brass,entries.length);
      inst.name=['Cast domes','Escutcheons','Ring pulls'][i];
      for(const [idx,[matrix,tone]] of entries.entries()){
        inst.setMatrixAt(idx,matrix);
        inst.setColorAt(idx,new THREE.Color(tone,tone*.992,tone*.97));
      }
      if (polished) bank.bindPalaceFinish(inst, i===1 ? backing : polished);
      inst.castShadow=i!==1;
      inst.receiveShadow=true;
      inst.computeBoundingSphere();
      scene.add(inst);
    }
  }
}
