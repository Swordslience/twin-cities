import * as T from '../vendor/three/build/three.module.js';
import {place,finish} from './tc_instance_rows.js';

// A mirror texel can contribute only if the water shader reads it. Project the
// actual openings through Water's texture matrix; never change that matrix,
// the mirror camera, the shadow pass, or the resolution of the render target.
export function reflectionWindow(){
  const vp=new T.Matrix4(),windows=[];
  const bank=()=>Array.from({length:12},()=>new T.Vector4());
  let src=bank(),dst=bank(),count=0,used=0;
  // The camera and its reflection have the same view of points on the
  // horizontal plane, up to a reflection in X. Work in texture coordinates
  // before the perspective divide. Cutting first also handles the horizon.
  function clip(a,b,c,d){
    if(!count)return;
    let prev=src[count-1],f=a*prev.x+b*prev.y+c*prev.w+d,n=0;
    for(let i=0;i<count;i++){
      const p=src[i],g=a*p.x+b*p.y+c*p.w+d;
      if((f<0)!==(g<0))dst[n++].lerpVectors(prev,p,f/(f-g));
      if(g>=0)dst[n++].copy(p);
      prev=p;f=g;
    }
    const swap=dst;dst=src;src=swap;count=n;
  }
  function set(plane,axis,k,sign){
    const a=vp.elements;
    plane.setComponents(sign*(a[axis]-k*a[3]),sign*(a[axis+4]-k*a[7]),
      sign*(a[axis+8]-k*a[11]),sign*(a[axis+12]-k*a[15])).normalize();
  }
  function update(matrix,openings,level,eyeHeight,distortion,near){
    used=0;
    if(!(eyeHeight>3 && near>0) || !Number.isFinite(distortion))return false;
    vp.copy(matrix);
    for(const {min,max} of openings){
      src[0].set(min.x,level,min.z,1).applyMatrix4(vp);
      src[1].set(max.x,level,min.z,1).applyMatrix4(vp);
      src[2].set(max.x,level,max.z,1).applyMatrix4(vp);
      src[3].set(min.x,level,max.z,1).applyMatrix4(vp);
      count=4;
      clip(0,0,1,-near*.95);
      clip(1,0,.002,0);clip(-1,0,1.002,0);
      clip(0,1,.002,0);clip(0,-1,1.002,0);
      if(!count)continue;
      let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,depth=Infinity;
      for(let i=0;i<count;i++){
        const p=src[i],x=p.x/p.w,y=p.y/p.w;
        x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
        depth=Math.min(depth,p.w);
      }
      // 维护提醒：river 判定（404±62）与上面 .0336 / .0058 的覆盖量来自
      // tc_sky_water.js 水面 Shader 的 smoothstep 与 spread/crossFlow/flow 系数。
      // 修改这些水面参数或 wetBounds 时必须同步更新此处，并重跑 verify_ultra.mjs。
      // Unit surface normal, |noise| <= 1 per channel. The sum of spread,
      // crossFlow and flow is <= .0336 in the river and <= .0058 outside.
      // Projected depth and vertical distance each bound eye distance below.
      const river=min.z<=466 && max.z>=342;
      const pad=(river ? .04 : .012)+Math.abs(distortion)*(.001+1/Math.max(depth,eyeHeight));
      const l=Math.max(0,x0-pad),r=Math.min(1,x1+pad);
      const b=Math.max(0,y0-pad),t=Math.min(1,y1+pad);
      if(!((r-l)*(t-b)<.88))return false;
      const planes=windows[used]??=Array.from({length:4},()=>new T.Plane());
      set(planes[0],0,l,1);set(planes[1],0,r,-1);set(planes[2],1,b,1);set(planes[3],1,t,-1);
      used++;
    }
    return used>0;
  }
  function intersects(sphere){
    const p=sphere.center,limit=-sphere.radius;
    for(let i=0;i<used;i++){
      const a=windows[i];
      if(a[2].distanceToPoint(p)>=limit && a[3].distanceToPoint(p)>=limit &&
         a[0].distanceToPoint(p)>=limit && a[1].distanceToPoint(p)>=limit)return true;
    }
    return false;
  }
  return {update,intersects};
}

export function createWaterFilter(root,opens,canal){
  const window=reflectionWindow(),sphere=new T.Sphere(),hidden=[],trees=[],identity=new T.Matrix4();
  const lastMatrix=new T.Matrix4();
  let lastNear=-1,lastDistortion=-1,lastHeight=-1,serial=0;
  // Separate instance buffers keep the main and sun draw lists intact. Only
  // the mirror uses the smaller buffer. Preserve the source order and colours.
  function register(mesh,rows){
    const copy=new T.InstancedMesh(mesh.geometry,mesh.material,mesh.instanceMatrix.count);
    copy.name='Reflection '+mesh.name;
    copy.frustumCulled=false;copy.visible=false;copy.receiveShadow=mesh.receiveShadow;
    copy.instanceMatrix.setUsage(T.DynamicDrawUsage);
    copy.instanceColor=new T.InstancedBufferAttribute(new Float32Array(3*mesh.instanceMatrix.count),3);
    copy.instanceColor.setUsage(T.DynamicDrawUsage);
    mesh.parent.add(copy);
    trees.push({mesh,rows,copy});
  }
  function prepare(scene,eye){
    const uniforms=canal.material.uniforms;
    if(!eye.isPerspectiveCamera || !root.matrixWorld.equals(identity) || eye.view?.enabled || eye.filmOffset || eye.position.y<=eye.near*1.6+.3 ||
       !window.update(uniforms.textureMatrix.value,opens,canal.position.y,
          eye.position.y-canal.position.y,uniforms.distortionScale.value,eye.near))return;
    // The ripple phases change the sampled texels, never the conservative envelope.
    // A shadow refresh can still change the source instance list for a fixed eye.
    if(!lastMatrix.equals(uniforms.textureMatrix.value)||lastNear!==eye.near||
       lastDistortion!==uniforms.distortionScale.value||lastHeight!==eye.position.y){
      lastMatrix.copy(uniforms.textureMatrix.value);
      lastNear=eye.near;lastDistortion=uniforms.distortionScale.value;lastHeight=eye.position.y;
      serial++;
    }
    const stats=TC.renderStats;
    stats.filteredMirrors=(stats.filteredMirrors||0)+1;
    scene.traverseVisible(o=>{
      if(!o.isMesh||o.children.length||o.isInstancedMesh||o.isSkinnedMesh||o.isBatchedMesh||
        !o.frustumCulled||o.morphTargetInfluences||o.material?.displacementMap||o.material?.transparent||
        o.material?.isShaderMaterial||Array.isArray(o.material))return;
      const g=o.geometry;
      if(!g.boundingSphere||!g.index||g.index.count<12000)return;
      sphere.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);
      sphere.radius+=2;
      if(!window.intersects(sphere)){hidden.push(o);o.visible=false;}
    });
    let skipped=0;
    for(const batch of trees){
      const {mesh,rows,copy}=batch;
      if(!mesh.visible || !mesh.count || !mesh.matrixWorld.equals(identity))continue;
      if(batch.serial!==serial || batch.version!==mesh.instanceMatrix.version || batch.size!==mesh.count){
        copy.count=0;
        for(let i=0;i<mesh.count;i++){
          const row=rows[i];
          if(!window.intersects(row.bound))continue;
          const slot=place(copy,row);
          if(slot<0)continue;
          copy.setMatrixAt(slot,row.matrix);copy.setColorAt(slot,row.color);
        }
        finish(copy,false);
        batch.serial=serial;batch.version=mesh.instanceMatrix.version;batch.size=mesh.count;
      }
      copy.visible=false;
      if(copy.count===mesh.count)continue;
      skipped+=mesh.count-copy.count;
      hidden.push(mesh);mesh.visible=false;
      copy.visible=copy.count>0;
    }
    stats.mirrorRowsSaved=(stats.mirrorRowsSaved||0)+skipped;
  }
  function render(mirror,renderer,scene,eye){
    if(renderer.shadowMap.needsUpdate)return mirror.call(canal,renderer,scene,eye);
    const before=scene.onBeforeRender,visible=canal.visible;
    const target=renderer.getRenderTarget(),xr=renderer.xr.enabled,shadow=renderer.shadowMap.autoUpdate;
    // Water updates textureMatrix just before calling renderer.render on its
    // own camera. The scene callback runs before Three builds that render list.
    scene.onBeforeRender=function(r,s,cam,t){
      scene.onBeforeRender=before;
      before.call(this,r,s,cam,t);
      if(t?.texture===canal.material.uniforms.mirrorSampler.value && cam!==eye)prepare(scene,eye);
    };
    try{
      mirror.call(canal,renderer,scene,eye);
    }finally{
      scene.onBeforeRender=before;
      for(const o of hidden)o.visible=true;
      hidden.length=0;
      for(const {copy} of trees)copy.visible=false;
      canal.visible=visible;
      renderer.xr.enabled=xr;renderer.shadowMap.autoUpdate=shadow;
      if(renderer.getRenderTarget()!==target)renderer.setRenderTarget(target);
    }
  }
  return {register,render};
}
