import * as THREE from '../vendor/three/build/three.module.js';

// Clipped evergreen hedges. The gaps between glossy new shoots reveal older,
// darker leaves sampled from the second reference photograph.
export function plantHedges(root,bank,put,rand){
  const beds=new THREE.Group();
  beds.name='Golden Water • individual shoots';
  root.add(beds);
  const fast=bank.tier==='fast';
  const green=new THREE.MeshStandardMaterial({map:bank.boxwood,roughness:.84,vertexColors:true,envMapIntensity:.57});
  const turf=new THREE.MeshStandardMaterial({map:bank.materials.mat_bj_jingshan_hill.map,color:0x9ac655,roughness:.99});
  function lawn(x,z,w,d){
    const g=new THREE.PlaneGeometry(w,d),uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w*.26,uv.getY(i)*d*.26);
    const lawn=new THREE.Mesh(g,turf);
    lawn.rotation.x=-Math.PI/2;lawn.position.set(x,.235,z);lawn.receiveShadow=true;root.add(lawn);
    put(0,0,x,.109,z,w+.057,.224,d+.055,0x988976);
  }
  const palettes=[0x688532,0x54742c,0x708c37,0x46672b,0x33541e,0x70872c,0x83963e];
  const shape=new THREE.BufferGeometry();
  const positions=[],colors=[],indices=[];
  // Each twig has two opposed pairs of pointed oval, folded leaves.
  for(let k=0;k<6;k++){
    const a=k*2.4,dx=Math.cos(a),dz=Math.sin(a);
    const w=.019+.007*rand(),r=.034+rand()*.045,y=.025+rand()*.055;
    const n=positions.length/3;
    for(const [f,side,dy] of [[0,0,0],[.36,-1,0],[.76,-.84,0],[1,0,.004],[.75,.83,0],[.35,1,0],[.54,0,.009]]){
      positions.push(dx*r*f-dz*w*side,.009*k+f*y+dy,dz*r*f+dx*w*side);
      const c=.52+f*.6+.18*rand();colors.push(c,c,c*.93);
    }
    for(let j=0;j<6;j++)indices.push(n+6,n+(j+1)%6,n+j);
  }
  shape.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  shape.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  shape.setIndex(indices);shape.computeVertexNormals();
  const shoots=new THREE.MeshStandardMaterial({roughness:.49,vertexColors:true,side:THREE.DoubleSide,envMapIntensity:.71});
  const obj=new THREE.Object3D(),color=new THREE.Color(),tmp=new THREE.Vector3();
  function hedge(cx,base,z,w,h,d,bulge=0,tone=1,density=16){
    const r=Math.min(h*.39,d*.42,w*.43,.37);
    const box=new THREE.BoxGeometry(w,h,d,Math.ceil(w*6),Math.ceil(h*7),Math.ceil(d*6));
    const verts=box.attributes.position,norm=box.attributes.normal,uv=box.attributes.uv;
    const tint=[];
    const clamp=THREE.MathUtils.clamp;
    function point(x,y,q){
      const ax=clamp(x,r-w/2,w/2-r),ay=clamp(y,r-h/2,h/2-r),az=clamp(q,r-d/2,d/2-r);
      tmp.set(x-ax,y-ay,q-az).normalize().multiplyScalar(r+Math.min(.055,h*.093)*(rand()-.46));
      tmp.x+=ax;tmp.y+=ay;tmp.z+=az;
      tmp.y+=Math.min(.042,h*.066)*(.58*Math.sin(x*5+q)+.54*Math.cos(x*2-q*2));
      if(bulge){
        const t=Math.max(.009,1-(x*2/w)**2*.65-(q*2/d)**2*.42);
        tmp.y=-h*.5+(tmp.y+h*.5)*(.41+.67*Math.sqrt(t));
        tmp.x*=.94+.059*Math.cos(y*2);tmp.z*=.92+.08*Math.cos(y*2);
      }
      return tmp;
    }
    for(let i=0;i<verts.count;i++){
      const x=verts.getX(i),y=verts.getY(i),q=verts.getZ(i),v=point(x,y,q);
      verts.setXYZ(i,v.x,v.y,v.z);
      const a=norm.getY(i)?q:-y,b=norm.getX(i)?q:x;
      uv.setXY(i,b*.62+Math.sin(a*4+b*3)*.1+cx,a*.975+.079*Math.sin(b*4+a*2));
      const t=tone*(.3+1.04*(y/h+.5))*(.87+.3*rand()+.12*Math.sin(x*2.67+q));
      tint.push(t*.83,t*.96,t*.81);
    }
    box.setAttribute('color',new THREE.Float32BufferAttribute(tint,3));box.computeVertexNormals();
    const shrub=new THREE.Mesh(box,green);
    shrub.position.set(cx,base+h/2,z);shrub.castShadow=true;shrub.receiveShadow=true;root.add(shrub);
    const count=Math.ceil((fast?.29:1)*density*w*(h*2+d));
    const batch=new THREE.InstancedMesh(shape,shoots,count);
    batch.position.copy(shrub.position);
    for(let i=0;i<count;i++){
      const x=(rand()-.5)*w,side=rand()*(h*2+d),top=side<d;
      const dir=top?0:(side>d+h?1:-1);
      const y=top?h/2:h*(rand()**.65-.5),q=top?(rand()-.5)*d:dir*d/2;
      const p=point(x,y,q);
      obj.position.set(p.x,p.y-.026,p.z-dir*.017);
      const scale=(.65+rand()*.68)*(h<.5?.68:1);
      obj.scale.setScalar(scale);
      obj.rotation.set(dir*.91+rand()*.64-.34,rand()*6.28,rand()-.5);
      obj.updateMatrix();batch.setMatrixAt(i,obj.matrix);
      const t=tone*(.17+.77*(y/h+.5))*(.55+rand()*.71);
      batch.setColorAt(i,color.setHex(palettes[i%palettes.length]).multiplyScalar(t));
    }
    batch.receiveShadow=true;beds.add(batch);
  }
  for(const s of [-1,1]){
    lawn(s*61.4,1120.13,59.8,2.98);
    hedge(s*61.4,.216,1120.44,59.52,1.52,1.95,0,.84,71);
    lawn(s*60.75,1071.66,51.3,8.9);
    hedge(61.74*s,.21,1068.32,49.16,1.43,2.05,0,.96,25);
    for(const [a,b] of [[35.36,43.27],[48.2,86.1]]){
      hedge((a+b)*s/2,.206,1075.29,b-a,.67,1.08,0,1.56,22);
      for(let j=a+2;j<b-1;j+=5.1+rand()*1.8)hedge(j*s,.2,1072.57,3.71+rand(),1.02+rand()*.54,2.88,1,1.3,16);
    }
    for(const [x,w] of [[6.55,4.92],[19.87,3.34]]){
      lawn(x*s,1073,w,8.56);
      hedge(x*s,.21,1073,w-.25,.84,7.94,0,.95,16);
    }
  }
  hedge(0,12.94,1060.43,117.38,.32,.76,0,1.02,18);
  return beds;
}
