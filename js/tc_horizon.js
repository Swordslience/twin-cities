import * as THREE from '../vendor/three/build/three.module.js';

// Soft visual limits beyond the teaching model. Exclude this scenery from the
// comparative view. It does not represent surveyed land use or building sites.
export function createHorizon(city,materials) {
  const root=new THREE.Group();
  root.name='Landscape_margin';
  city.add(root);
  let seed=8659;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const positions=[];
  for(let i=0;i<390;i++) {
    const side=i%2===0 ? 1 : -1;
    const x=side*(525+random()*1210),z=(random()-.5)*3130;
    const a=random()*Math.PI;
    for(let j=0;j<(TC.quality==="ultra"?35:13);j++){
      const r=126*(random()-.5),p=92*(random()-.5);
      const u=x+r*Math.cos(a)-p*Math.sin(a),v=z+r*Math.sin(a)+p*Math.cos(a);
      if(Math.abs(u)<548 || (v>1085 && Math.abs(u)<720) || v< -1160&&Math.abs(u)<660)continue;
      positions.push([u,v,9+random()*10]);
    }
  }
  for(let k=0;k<150;k++){
    const x=(random()-.5)*2050,z=-1153-520*random();
    for(let j=0;j<(TC.quality==="ultra"?28:12);j++)positions.push([x+random()*135,z-random()*90,9+random()*10]);
  }
  // Crossed, inclined clusters have foliage silhouettes from both low and high views.
  const pos=[],uv=[],color=[];
  for(let j=0;j<3;j++){
    const a=j*2.094;
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
      pos.push((u-.5)*Math.cos(a)+(.35-v*.55)*Math.sin(a),v*.87,(u-.5)*Math.sin(a)-(.35-v*.55)*Math.cos(a));
      uv.push(u,1-v);
      color.push(.56+v*.4,.59+v*.42,.54+v*.33);
    }
  }
  const geometry=new THREE.BufferGeometry();
  for(const [name,array,n] of [['position',pos,3],['color',color,3],['uv',uv,2]])geometry.setAttribute(name,new THREE.Float32BufferAttribute(array,n));
  geometry.computeVertexNormals();
  const leaf = new THREE.MeshStandardMaterial({
    map:materials.mat_bj_pine_needle.map,roughness:1,vertexColors:true,alphaTest:.21,side:THREE.DoubleSide
  });
  const batch=new THREE.InstancedMesh(geometry,leaf,positions.length);
  const t=new THREE.Object3D();
  positions.forEach(([x,z,s],i)=>{
    t.position.set(x,-.59,z); t.rotation.y=random()*6.28;t.scale.set(s,s*(.68+random()*.56),s);
    t.updateMatrix();batch.setMatrixAt(i,t.matrix);
    const g=random()*.55+.6;
    batch.setColorAt(i,new THREE.Color(1.06*g,g,.95*g));
  });
  root.add(batch);
  // A distant, gently receding northwestern skyline, fading southwards.
  for(let j=0;j<2;j++){
    const geo=new THREE.BufferGeometry(),vertices=[],indices=[];
    const rad=2650+j*800;
    for(let i=0;i<=420;i++){
      const a=i*Math.PI/210;
      const height=.008+.78*Math.max(0,-.8*Math.sin(a)-.6*Math.cos(a));
      const y=height*(86+78*j+27*Math.cos(a*16)+21*Math.sin(a*49)+random()*24);
      for(const h of [-2,y])vertices.push(Math.cos(a)*rad,h,Math.sin(a)*rad);
      const k=i*2;
      if(i)indices.push(k-2,k-1,k,k,k-1,k+1);
    }
    geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    root.add(new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:j?0x647e91:0x49635e,roughness:1,side:THREE.DoubleSide})));
  }
  return root;
}
