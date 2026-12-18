import * as THREE from '../vendor/three/build/three.module.js';

// 30 × 20 construction grid, hoist at u=0. Back-face rendering shows the reverse.
function silk(stars){
  const canvas=document.createElement('canvas');
  canvas.width=1200;canvas.height=800;
  const c=canvas.getContext('2d');
  c.scale(40,40);
  c.fillStyle='#e20e20';c.fillRect(0,0,30,20);
  c.fillStyle='#ffdb38';
  if(stars)for(const [x,y,r] of [[5,5,3],[10,2,1],[12,4,1],[12,7,1],[10,9,1]]){
    const theta=r===3?-Math.PI/2:Math.atan2(5-y,5-x);
    c.beginPath();
    for(let i=0;i<10;i++){
      const t=theta+i*Math.PI/5,l=i%2?r*.381966:r;
      c.lineTo(x+l*Math.cos(t),y+l*Math.sin(t));
    }
    c.closePath();c.fill();
  }
  c.fillStyle='#f6ebdc';c.fillRect(0,0,.19,20);
  c.strokeStyle='rgba(142,10,35,.26)';c.lineWidth=.025;c.strokeRect(.23,.12,29.64,19.76);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=8;
  return new THREE.MeshStandardMaterial({map,side:THREE.DoubleSide,roughness:.56,metalness:.025,envMapIntensity:.56});
}

export function hangFlags(parent,put){
  const national=silk(true);
  const tower=new URLSearchParams(location.search).get('flags')==='plain'?silk(false):national;
  const flags=[],nx=42,ny=18;
  function flag(x,y,z,w,seed,mat){
    const geo=new THREE.PlaneGeometry(1,1,nx,ny);
    const mesh=new THREE.Mesh(geo,mat);
    mesh.name='Wind • '+seed;
    mesh.position.set(x,y,z);mesh.castShadow=true;
    geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,-w*.4,0),w*1.42);
    geo.attributes.position.setUsage(THREE.DynamicDrawUsage);
    parent.add(mesh);
    flags.push({mesh,w,seed});
  }
  for(const side of [-1,1])for(let k=0;k<4;k++){
    const x=side*(36.73+k*6.52);
    put(1,1,x,16.49,1055,.09,7.36,.09,0xdce1e6);
    put(1,1,x,13.13,1055,.19,.59,.19,0xc2bbac);
    put(1,1,x+.08,16.49,1055,.012,7.12,.012,0xede6ce);
    put(2,1,x,20.21,1055,.168,.213,.168,0xf3d381);
    for(const h of [19.85,17.30])put(1,1,x,h,1055,.135,.081,.135,0xd2c7aa);
    flag(x-.039,19.85,1055,3.825,1+k*2.41+(side>0?1.38:0),tower);
  }
  flag(-.108,31.19,1213,7.5,9.61,national);
  put(2,1,0,31.56,1213,.37,.39,.37,0xefc56f);

  // Integrate a unit tangent along each weft. Rippling and sag consume cloth
  // length, so the free end retreats towards the staff as the wind drops.
  function update(time){
    for(const {mesh,w,seed:a} of flags){
      const g=mesh.geometry,pos=g.attributes.position;
      const t=time*.93+a;
      const gust=.53+.22*Math.sin(.99*time-mesh.position.x*.185)+.21*Math.sin(t*.67);
      const yaw=.15+.32*Math.sin(t*.68)+.16*Math.cos(a);
      for(let j=0;j<=ny;j++){
        const v=j/ny;
        let x=0,y=-v*2/3,z=0;
        pos.setXYZ(j*(nx+1),x,y*w,z);
        for(let i=1;i<=nx;i++){
          const u=(i-.5)/nx;
          const wave=9*u-3.9*t+.86*v+1.8*Math.sin(t*.42);
          const bend=yaw+(.43+.49*(1-gust))*Math.sin(wave)
             +.22*Math.sin(2.18*wave-1.97*v+1.4*t)+.15*u*Math.sin(32*u-9*t+3*v);
          const sag=(1-gust)**1.62*(1.55-.75*u)+.14*(1-u)
             +.16*Math.sin(wave*.92-2.04*v)+.205*u*Math.cos(13*u-5*t+v*1.4);
          const dx=Math.cos(sag)/nx;
          x-=dx*Math.cos(bend);y-=Math.sin(sag)/nx;z+=dx*Math.sin(bend);
          pos.setXYZ(j*(nx+1)+i,x*w,y*w,z*w);
        }
      }
      pos.needsUpdate=true;g.computeVertexNormals();
    }
  }
  update(0);
  return update;
}
