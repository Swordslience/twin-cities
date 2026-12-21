import assert from 'node:assert/strict';
import * as T from '../../vendor/three/build/three.module.js';
import {reflectionWindow,createWaterFilter} from '../../js/tc_reflection.js';
import {SHOTS} from '../../data/twin_cities_lore.js';

const level=-1.42;
const rect=(x,z,w,h)=>new T.Box3(new T.Vector3(x,level,z),new T.Vector3(x+w,level,z+h));
const openings=[rect(-448,-550,59,1100),rect(389,-550,59,1100),
  rect(-448,-550,896,58),rect(-448,492,896,58),rect(-105,362,210,53),
  rect(-243,1078,486,45),rect(-453,1095,906,34)];
const clip=reflectionWindow(),mirror=new T.PerspectiveCamera(42,16/9,.3,10500);
const reflected=([x,y,z])=>new T.Vector3(x,2*level-y,z);
const uv=new T.Matrix4().makeScale(.5,.5,.5).setPosition(.5,.5,.5);
const matrix=new T.Matrix4(),p=new T.Vector4(),probe=new T.Sphere(new T.Vector3(),.001);
function pointAt(shot,aspect){
  mirror.aspect=aspect;mirror.position.copy(reflected(shot.pos));
  mirror.up.set(0,-1,0);mirror.lookAt(reflected(shot.target));
  mirror.near=T.MathUtils.clamp(mirror.position.distanceTo(reflected(shot.target))*.017,.12,48);
  mirror.updateMatrixWorld();mirror.updateProjectionMatrix();
  matrix.copy(uv).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);
}
const shots=SHOTS.filter(s=>s.mode==='beijing');
assert.equal(shots.length,53);
let tested=0,filtered=0;
for(const aspect of [16/9,4/3,9/16])for(const shot of shots){
  pointAt(shot,aspect);
  const height=shot.pos[1]-level;
  if(!clip.update(matrix,openings,level,height,.39,mirror.near))continue;
  filtered++;
  for(const {min,max} of openings)for(let i=0;i<=20;i++)for(let j=0;j<=20;j++){
    const x=T.MathUtils.lerp(min.x,max.x,i/20),z=T.MathUtils.lerp(min.z,max.z,j/20);
    p.set(x,level,z,1).applyMatrix4(matrix);
    if(p.w<mirror.near||p.x<0||p.x>p.w||p.y<0||p.y>p.w)continue;
    const u=p.x/p.w,v=p.y/p.w;
    const distance=Math.hypot(shot.pos[0]-x,height,shot.pos[2]-z);
    const pad=.39*(.001+1/distance)+(Math.abs(z-404)<=62 ? .0336 : .0058)+1/1024;
    for(const du of [-pad,0,pad])for(const dv of [-pad,0,pad]){
      probe.center.set(T.MathUtils.clamp(u+du,0,1)*2-1,T.MathUtils.clamp(v+dv,0,1)*2-1,.95).unproject(mirror);
      assert(clip.intersects(probe),shot.id+' water sample excluded');
      tested++;
    }
  }
}
assert(tested>10000 && filtered>15);
assert.equal(clip.update(matrix,openings,level,.5,.39,.12),false);
console.log('Reflection envelope:',filtered,'views with filtering,',tested,'samples including extreme distortion and bilinear neighbours');

globalThis.TC={renderStats:{}};
const root=new T.Group(),scene=new T.Scene(),eye=new T.PerspectiveCamera();
eye.position.set(0,70,420);
const shot={pos:eye.position.toArray(),target:[0,0,0]};
pointAt(shot,16/9);
const surface=new T.Mesh(),tex={},target={},capture={texture:tex};
surface.position.y=level;
surface.material.uniforms={textureMatrix:{value:matrix},mirrorSampler:{value:tex},distortionScale:{value:.39}};
scene.add(root);root.add(surface);
let active=target;
const renderer={xr:{enabled:true},shadowMap:{autoUpdate:true},getRenderTarget:()=>active,setRenderTarget:t=>active=t};
const filter=createWaterFilter(root,[rect(-10,-10,20,20)],surface);
const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),2);
mesh.frustumCulled=false;
root.add(mesh);
const rows=[0,500].map(x=>({color:new T.Color(1,1,1),matrix:new T.Matrix4().makeTranslation(x,0,0),bound:new T.Sphere(new T.Vector3(x,0,0),1)}));
filter.register(mesh,rows);
const copy=root.children.at(-1),before=scene.onBeforeRender;
function fail(){
  surface.visible=false;renderer.xr.enabled=false;renderer.shadowMap.autoUpdate=false;
  active=capture;scene.onBeforeRender(renderer,scene,mirror,capture);
  assert(!mesh.visible && copy.visible && copy.count===1);
  throw Error('simulated capture failure');
}
assert.throws(()=>filter.render(fail,renderer,scene,eye),/simulated capture failure/);
assert.equal(scene.onBeforeRender,before);assert.equal(active,target);
assert(mesh.visible&&mesh.count===2&&!copy.visible&&surface.visible&&renderer.xr.enabled&&renderer.shadowMap.autoUpdate);
const version=copy.instanceMatrix.version;
filter.render(()=>{scene.onBeforeRender(renderer,scene,mirror,capture);
  assert(copy.visible&&!mesh.visible&&copy.count===1);
  assert.equal(copy.instanceMatrix.version,version);
},renderer,scene,eye);
const oldRow=rows[0];
rows[0]=rows[1];mesh.instanceMatrix.needsUpdate=true;
filter.render(()=>{scene.onBeforeRender(renderer,scene,mirror,capture);assert(!copy.visible&&!mesh.visible);},renderer,scene,eye);
rows[0]=oldRow;mesh.instanceMatrix.needsUpdate=true;
filter.render(()=>{scene.onBeforeRender(renderer,scene,mirror,capture);assert(copy.visible&&!mesh.visible);},renderer,scene,eye);
renderer.shadowMap.needsUpdate=true;
filter.render(()=>{scene.onBeforeRender(renderer,scene,mirror,capture);assert(mesh.visible&&!copy.visible);},renderer,scene,eye);
renderer.shadowMap.needsUpdate=false;
assert.equal(copy.material,mesh.material);
assert.equal(copy.geometry,mesh.geometry);
root.matrixWorld.makeScale(1,2,1);
filter.render(()=>{scene.onBeforeRender(renderer,scene,mirror,capture);assert(mesh.visible&&!copy.visible);},renderer,scene,eye);
console.log('Original tree slots, render target, shadow, XR, scene callback and scaled fallback OK');
