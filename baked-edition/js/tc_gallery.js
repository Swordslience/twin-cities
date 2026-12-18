import * as THREE from '../vendor/three/build/three.module.js';
import { OrbitControls } from '../vendor/three/jsm/controls/OrbitControls.js';

// The new study has no surveyed mount on the terrace. Keep it in the story card.
export function installGallery(loader) {
  const style=document.createElement('style');
  style.textContent=[
    '#inspect-jialiang{padding:6px 12px;border:1px solid #c3a87575;color:#f6d693;background:#6f52262e;font-size:13px;cursor:pointer;border-radius:6px;margin:6px 0 1px}',
    '#study-view{width:min(88vw,950px);max-height:88dvh;background:#192223;color:#edebdd;padding:0;overflow:auto;border:1px solid #977d52;border-radius:15px;box-shadow:0 24px 100px #0009}',
    '#study-view::backdrop{background:#071214be;backdrop-filter:blur(5px)}',
    '#study-view header,#study-view footer{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:16px 22px;position:static;color:inherit}',
    '#study-view header strong{font:600 23px serif;letter-spacing:.09em}',
    '#study-view small{font-size:12px;letter-spacing:.12em;color:#e4c48c}',
    '#study-view footer{font-size:13px;color:#d9d4bf;flex-wrap:wrap}',
    '#study-view button{cursor:pointer;background:transparent;border:1px solid #bca27770;border-radius:6px;color:#f7dda9;padding:6px 14px}',
    '#study-view article{width:100%;height:min(60vh,550px);display:grid;place-items:center;background:radial-gradient(ellipse at 48% 41%,#645e51,#303634 50%,#192223 84%)}',
    '#study-view article canvas{display:block;width:100%;height:100%;position:static;pointer-events:auto}'
  ].join('\n');
  document.head.append(style);
  const button=document.createElement('button');
  button.id='inspect-jialiang';
  button.textContent='器物细看  ·  嘉量   ↗';
  button.hidden=true;
  document.querySelector('.story-body').append(button);
  const dlg=document.createElement('dialog');
  dlg.id='study-view';
  dlg.setAttribute('aria-label','嘉量三维细看');
  dlg.innerHTML='<header><div><small>太和殿　/　器物细看</small><br><strong>嘉量</strong></div><button>关闭　×</button></header><article></article><footer><span>嘉量是古代校准容量的标准器。此处展示三维复原稿。</span><span>拖动旋转　·　滚轮或双指缩放</span><button>复位</button></footer>';
  document.body.append(dlg);
  const panel=dlg.querySelector('article');
  let work,clean,epoch=0;
  dlg.querySelector('header button').onclick=()=>dlg.close();
  dlg.onclose=()=>{epoch++;clean?.();clean=null;panel.replaceChildren()};
  dlg.onclick=e=>{if(e.target===dlg)dlg.close()};
  button.onclick=async()=>{
    const session=++epoch;
    panel.textContent='正在载入嘉量…';
    dlg.showModal();
    try{
      work??=loader.loadAsync('assets/fine/jialiang-close.glb');
      const gltf=await work;
      if(!dlg.open||epoch!==session)return;
      const scene=new THREE.Scene();
      const piece=gltf.scene.clone();
      piece.rotation.y=-Math.PI/2;
      scene.add(piece,new THREE.HemisphereLight(0xfff4dc,0x938674,1.43));
      for(const [x,y,z,col,i] of [[-2,4,3,0xffebcd,2.68],[2,1,1,0xe3f6ff,1.08],[1,2,-3,0xffe4ad,3.62]]){
        const light=new THREE.DirectionalLight(col,i);
        light.position.set(x,y,z);scene.add(light);
      }
      const contact=new THREE.Mesh(new THREE.PlaneGeometry(1.45,1.06),
          new THREE.ShaderMaterial({transparent:true,depthWrite:false,
            vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
            fragmentShader:'varying vec2 q;void main(){gl_FragColor=vec4(0.02,0.014,0.01,.57*(1.-smoothstep(.15,.5,length(q-.5))));}'}));
      contact.rotation.x=-Math.PI/2;contact.position.y=-.234;scene.add(contact);
      const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
      renderer.setPixelRatio(Math.min(2,devicePixelRatio));
      renderer.toneMapping=THREE.ACESFilmicToneMapping;
      const camera=new THREE.PerspectiveCamera(34,1,.01,12);
      panel.replaceChildren(renderer.domElement);
      const orbit=new OrbitControls(camera,renderer.domElement);
      orbit.enablePan=false;orbit.minDistance=.59;orbit.maxDistance=4.3;
      const draw=()=>renderer.render(scene,camera);
      const home=()=>{camera.position.set(.65,.55,1.47).multiplyScalar(Math.max(1,1.23/camera.aspect));orbit.update();draw()};
      const resize=()=>{
        const w=panel.clientWidth,h=panel.clientHeight;
        if(!w||!h)return;
        camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);draw();
      };
      const watcher=new ResizeObserver(resize);
      watcher.observe(panel);resize();home();
      dlg.querySelector('footer button').onclick=home;
      orbit.addEventListener('change',draw);
      clean=()=>{
        watcher.disconnect();orbit.dispose();
        contact.geometry.dispose();contact.material.dispose();
        dlg.querySelector('footer button').onclick=null;
        renderer.dispose();renderer.forceContextLoss();
      };
      panel.dataset.ready='1';
    }catch(e){work=null;panel.textContent='未能载入嘉量，请检查本地资源。';console.error(e)}
  };
  return {open:()=>dlg.open,showFor:id=>{button.hidden=id!=='fc_taihe';if(button.hidden&&dlg.open)dlg.close()}};
}