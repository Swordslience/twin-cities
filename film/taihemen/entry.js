import * as T from 'three';
import {install} from './control.js';
import {fitScene,camera,closeTarget} from './fit.mjs';
import {seal} from './trim.mjs';
import data from './Taihemen_A01.glb';

// Recessed painted borders on the fixed jambs. The moving leaves remain unchanged.
function borders(root){
  const rail=new T.BoxGeometry(1,1,1);
  const gilt=new T.MeshStandardMaterial({color:0xc29342,metalness:.57,roughness:.44});
  const paint=new T.MeshStandardMaterial({color:0x741d17,metalness:0,roughness:.64});
  const dark=new T.MeshStandardMaterial({color:0x4a110d,metalness:0,roughness:.71});
  const layers=new T.Group();layers.name='A01_Fixed_borders';root.add(layers);
  function part(m,x,y,z,w,h,d){
    const item=new T.Mesh(rail,m);item.position.set(x,y,z);item.scale.set(w,h,d);
    item.receiveShadow=true;layers.add(item);
  }
  for(const k of [-1,0,1]){
    const centre=6.03*k,z=k===0?.372:.326;
    part(paint,centre,6.899,z-.095,5.23,.162,.214);
    part(gilt,centre,6.826,z+.018,4.958,.029,.026);
    for (const sign of [-1,1]){
      const x=centre+sign*2.731;
      part(paint,x,3.51,z-.108,.585,6.70,.235);
      part(gilt,centre+sign*2.457,3.499,z+.018,.024,6.677,.026);
      for (const [lo,hi] of [[.23,2.47],[2.64,3.115],[3.29,6.806]]){
        const xx=x+.038*sign;
        part(dark,xx,(lo+hi)*.5,z+.011,.354,hi-lo,.006);
        part(paint,xx,(lo+hi)*.5,z+.015,.326,hi-lo-.030,.007);
        for(const d of [-1,1]){
          part(gilt,xx+.172*d,(hi+lo)*.5,z+.019,.017,hi-lo+.012,.014);
          part(gilt,xx,d<0?lo:hi,z+.020,.353,.016,.016)
        }
      }
    }
  }
}
export async function attach(scene,api){
  const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
  const gate=await install(scene,bytes.buffer,api,[0,3.6,300]);
  const sides=fitScene(gate);seal(gate);borders(sides);
  const root=gate.model;
  let time=0;
  const ctl=api.taiheGate={
    model:root,anchor:[0,3.6,300],duration:6,
    time(t){if(!Number.isFinite(t))throw TypeError('gate time in seconds');time=Math.max(0,Math.min(6,t));return gate.time(time)},
    angleFraction(f){if(!Number.isFinite(f))throw TypeError('fraction');time=null;gate.angleFraction(Math.max(0,Math.min(1,f)))},
    inspect(){return {seconds:time,angle:root.getObjectByName('Hinge_West').rotation.y*180/Math.PI,anchor:root.position.toArray()}},
    shot(t){const pose=camera(t);ctl.time(t);api.setCam(pose.pos,pose.target);return pose},
    closeTarget, camera
  };
  ctl.time(0);api.markShadowDirty();
  if(!new URLSearchParams(location.search).has('shoot')) preview(api,ctl);
  return ctl;
}
function preview(api,ctl){
 const timer=setInterval(()=>{
   if(!api.inspect().ready || !document.getElementById('loading-overlay')?.classList.contains('hidden'))return;
   clearInterval(timer);
   api.selectShot('fc_courtyard',true);api.setPins(false);api.setMood('morning');
   let play=false,token,t=4.2,view='front',origin;
   const bar=document.createElement('div');
   bar.style.cssText='position:fixed;display:flex;gap:10px;align-items:center;bottom:18px;left:50%;transform:translateX(-50%);padding:10px 15px;z-index:99999;background:#181612e8;border-radius:8px;color:#f4e3bd;font:14px sans-serif;white-space:nowrap;max-width:96vw;';
   bar.innerHTML='<span>太和门</span><button>播放</button><input type="range" min="0" max="6" step="0.001" aria-label="时间" style="width:18vw;accent-color:#deb675"><output></output><button>穿门</button><button>正面</button><button>侧面</button>';
   document.body.append(bar);
   const [button,pass,front,side]=bar.querySelectorAll('button'),slider=bar.querySelector('input'),out=bar.querySelector('output');
   for(const b of bar.querySelectorAll('button'))b.style.cssText='padding:6px 8px;background:#4c3828;color:#fbe4b2;border:1px solid #917753;border-radius:4px;cursor:pointer';
   function show(){
     if(view==='pass')ctl.shot(t);
     else {ctl.time(t);api.setCam(view==='front'?[0,5.3,308]:[4.9,5.5,309.3],view==='front'?[0,6.45,300]:[.2,7.1,300])}
     slider.value=t;out.textContent=t.toFixed(2)+' s';
   }
   function pause(){play=false;cancelAnimationFrame(token);button.textContent='播放'}
   function step(now){if(!play)return;t=Math.max(0,Math.min(6,(now-origin)/1000));show();if(t<6)token=requestAnimationFrame(step);else pause()}
   button.onclick=()=>{if(play){pause();return}if(t>=5.99||t===4.2)t=0;origin=performance.now()-1000*t;play=true;button.textContent='暂停';token=requestAnimationFrame(step)};
   slider.oninput=()=>{pause();t=+slider.value;show()};
   for(const [b,id] of [[front,'front'],[pass,'pass'],[side,'side']])b.onclick=()=>{pause();view=id;t=id==='pass'?0:4.2;show()};
   document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
   show()
 },220)
}
