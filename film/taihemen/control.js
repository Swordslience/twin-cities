import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export async function decode(bytes) {
  const gltf=await new GLTFLoader().parseAsync(bytes,'');
  const model=gltf.scene, clip=gltf.animations[0];
  const mixer=new THREE.AnimationMixer(model);
  const action=mixer.clipAction(clip);
  action.setLoop(THREE.LoopOnce,1); action.clampWhenFinished=true;
  action.play(); action.paused=true;
  model.traverse(n=>{ if(n.isMesh){n.castShadow=true;n.receiveShadow=true;} });
  const west=model.getObjectByName('Hinge_West'),east=model.getObjectByName('Hinge_East');
  if (!west || !east || clip.duration!==6) throw Error('A01 asset mismatch');
  function sample(t) {
    if (!Number.isFinite(t)) throw TypeError('Time must be numeric');
    action.time=Math.min(clip.duration,Math.max(0,t));mixer.update(0);
    model.updateMatrixWorld(true);
    return THREE.MathUtils.radToDeg(west.rotation.y);
  }
  function setOpen(f){
    const angle=THREE.MathUtils.degToRad(88)*THREE.MathUtils.clamp(f,0,1);
    west.rotation.set(0,angle,0); east.rotation.set(0,-angle,0); model.updateMatrixWorld(true);
  }
  function dispose(){
    mixer.stopAllAction();mixer.uncacheRoot(model);model.removeFromParent();
    const used=new Set();
    model.traverse(n=>{if(n.isMesh){used.add(n.geometry);for(const m of [].concat(n.material)){
      used.add(m);for(const t of Object.values(m)) if(t?.isTexture) used.add(t);
    }}});
    for(const o of used){o.dispose();if(o.isTexture)o.image?.close?.();}
  }
  sample(0);return {model,clip,sample,setOpen,dispose}
}
export async function install(scene,bytes,api,anchor=[0,3.6,300]){
  if(!scene?.isScene)throw Error('A01 needs a local THREE.Scene');
  if(scene.getObjectByName('THM_A01'))throw Error('A01 already installed');
  const gate=await decode(bytes);
  gate.model.position.fromArray(anchor);scene.add(gate.model);
  let prev,last;
  const dirty=()=>api?.markShadowDirty?.();
  const time=t=>{
    if(t===prev)return last;
    const a=gate.sample(t);prev=t;last=a;dirty();return a;
  };
  time(0);
  return {model:gate.model,time,angleFraction:f=>{prev=undefined;gate.setOpen(f);dirty()},dispose:()=>{gate.dispose();dirty()}};
}

