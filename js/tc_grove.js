import * as T from '../vendor/three/build/three.module.js';

// Each source primitive retains its own geometry, shader, colours and transform order.
// Compact visible rows once for the union of all readers before Three uploads the instance buffers.
export function createGrove(reflection){
  const groups=[],vp=new T.Matrix4(),view=new T.Frustum(),sphere=new T.Sphere();
  const old=new T.Matrix4(),world=new T.Matrix4();
  const identity=new T.Matrix4();
  let previousShadow=true,previousWater=true;
  function add(root,part,sectors,stands,full){
    const entries=[];
    if(!part.geometry.boundingSphere)part.geometry.computeBoundingSphere();
    for(const [key,transforms] of sectors){
      const stand=stands.get(key);
      for(const matrix of transforms){
        const tone=.85+.27*Math.sin(matrix.elements[12]*7.34+matrix.elements[14]*.56);
        const color=new T.Color(.60+tone*.61,.49+tone*.55,.56+tone*.50);
        const bound=part.geometry.boundingSphere.clone().applyMatrix4(matrix);
        bound.radius+=1.0;
        entries.push({matrix,color,bound,stand});
      }
    }
    if(!entries.length)return;
    const mesh=new T.InstancedMesh(part.geometry,part.material,entries.length);
    mesh.name='Grove '+part.name;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.frustumCulled=false;
    mesh.setColorAt(0,entries[0].color);
    mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    mesh.count=0;mesh.visible=false;root.add(mesh);
    const previous=[];groups.push({mesh,entries,previous,full});
    reflection?.register(mesh,previous);
  }
  function update(camera,root,shadow,water){
    if(!groups.length)return;
    root.updateWorldMatrix(true,false);
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(!shadow&&!previousShadow&&water===previousWater&&old.equals(vp)&&world.equals(root.matrixWorld))return;
    old.copy(vp);world.copy(root.matrixWorld);previousShadow=!!shadow;previousWater=water;
    view.setFromProjectionMatrix(vp);
    const level=-1.42*root.scale.y;
    const local=reflection && identity.equals(world);
    let shown=0;
    for(const {mesh,entries,previous,full} of groups){
      let n=0,dirty=false;
      for(const row of entries){
        if(!full&&!row.stand.detail)continue;
        sphere.copy(row.bound);
        if(!local)sphere.applyMatrix4(world);
        if(!view.intersectsSphere(sphere)&&!shadow?.intersectsSphere(sphere)){
          if(!water)continue;
          // Reflect the bounding sphere across the actual canal plane. Three's oblique
          // clipping can only remove additional points. Keep the reflected frustum conservative.
          sphere.center.y=2*level-sphere.center.y;
          if(!view.intersectsSphere(sphere))continue;
        }
        if(previous[n]!==row){
          mesh.setMatrixAt(n,row.matrix);mesh.setColorAt(n,row.color);previous[n]=row;dirty=true;
        }
        n++;
      }
      mesh.count=n;mesh.visible=n>0;shown+=n;
      if(dirty){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;}
    }
    TC.renderStats.trees=shown;TC.renderStats.treeBatches=groups.length;
  }
  return {add,update};
}
