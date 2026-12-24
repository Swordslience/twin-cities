// Inlined on the portal and both chapter routes. Do not require a network module to offer fullscreen.
(()=>{
 const ua=navigator.userAgent||'';
 const touch=navigator.maxTouchPoints>0||matchMedia('(pointer: coarse)').matches;
 const coarse=typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches;
 const ios=/iPhone|iPod|iPad/i.test(ua)||(/Macintosh/i.test(ua)&&((navigator.maxTouchPoints||0)>1||coarse));
 const shortSide=Math.min(screen.width||innerWidth,screen.height||innerHeight);
 // 安卓覆盖所有手机/平板（很多国产浏览器和平板 UA 不带 Mobile）；
 // 但大屏安卓教学一体机（短边 CSS 尺寸 ≥1000，如 1080p 希沃）不按手机处理，保护教室触控大屏画质。
 const android=/Android/i.test(ua)&&shortSide<1000;
 const otherTouch=touch&&matchMedia('(pointer: coarse)').matches&&shortSide<=900;
 const qp=new URLSearchParams(location.search);
 const mobile=qp.get('desktop')==='1'||qp.get('mobile')==='0'?false:qp.get('mobile')==='1'?true:(ios||android||otherTouch);
 window.TCIsMobile=()=>mobile;
 window.__TC_IS_MOBILE=mobile;
 // Shared by the classroom cache and the chapter. No extra network probe on phones or whiteboards.
 window.TCDesktopBaked=false;
 if(!mobile && !/iPad|Android/i.test(ua) && !((navigator.maxTouchPoints||0)>1 && /Macintosh/.test(ua))
    && navigator.hardwareConcurrency>4 && (!navigator.deviceMemory||navigator.deviceMemory>=8)){
   let probe;
   try{
     probe=document.createElement('canvas').getContext('webgl2');
     const info=probe?.getExtension('WEBGL_debug_renderer_info');
     const gpu=info?probe.getParameter(info.UNMASKED_RENDERER_WEBGL):'';
     // WebGL does not expose free VRAM. Only opt in known desktop families with large textures.
     window.TCDesktopBaked=!!(gpu && /GeForce RTX|Radeon RX (?:[67]\d{3})|Apple M[2-9]|Arc\(TM\) A[57]/i.test(gpu)
       && !/RTX (?:2050|3050)|RX (?:6400|6500)/i.test(gpu)
       && probe.getParameter(probe.MAX_TEXTURE_SIZE)>=8192 && probe.getExtension('EXT_color_buffer_float'));
   }catch(_){window.TCDesktopBaked=false;}
   finally{probe?.getExtension('WEBGL_lose_context')?.loseContext();}
 }
 if(!mobile&&!(window.frameElement?.id==='beijing-screen'))return;
 const root=document.documentElement;
 root.classList.add('phone');
 const portal=!!document.getElementById('beijing'),chapter=document.body.dataset.chapter==='beijing';
 let host;
 try{if(window.frameElement?.id==='beijing-screen')host=parent.TCPhone}catch{}
 const full=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);
 let locked=false,timer,frame;
 const toast=document.createElement('div');
 toast.id='phone-tip';toast.setAttribute('role','status');toast.hidden=true;
 document.body.append(toast);
 function tip(text){
  clearTimeout(timer);toast.textContent=text;toast.hidden=false;
  timer=setTimeout(()=>toast.hidden=true,4400)
 }
 function sync(){
  const active=host?host.active():full();
  if(!active&&locked){try{screen.orientation.unlock()}catch{}locked=false}
  const btn=document.getElementById(portal?'phone-mode':'btn-fullscreen');
  if(btn){btn.textContent=active?'退出全屏':'全屏横屏';btn.setAttribute('aria-pressed',String(active))}
  try{frame?.contentWindow.TCPhone?.sync()}catch{}
 }
 async function enter(){
  if(host){await host.enter();sync();return}
  try{
   if(!full()){
    const request=root.requestFullscreen||root.webkitRequestFullscreen;
    if(!request)throw Error();
    await request.call(root);
   }
   try{
    await screen.orientation.lock('landscape');locked=true
   }catch{if(innerHeight>innerWidth)tip('已请求全屏。请关闭方向锁定，将手机横过来。')}
  }catch{tip(innerHeight>innerWidth?'浏览器未允许全屏，请关闭方向锁定后手动横屏。':'浏览器未允许全屏，可在当前横屏下继续。')}
  sync()
 }
 async function toggle(){
  if(host){await host.toggle();sync();return}
  if(!full()){await enter();return}
  try{await (document.exitFullscreen||document.webkitExitFullscreen).call(document)}catch{tip('请使用浏览器的退出全屏按钮。')}
  sync()
 }
 function close(){
  if(!frame)return;
  frame.remove();frame=null;root.classList.remove('stage-open');
  const d=document.getElementById('storage');if(d?.open)d.close();
  sync()
 }
 window.TCPhone={active:host?host.active:full,enter,toggle,tip,sync,close};
 for(const name of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(name,sync);
 addEventListener('resize',()=>{if(innerWidth>innerHeight)toast.hidden=true});
 addEventListener('pagehide',()=>{if(locked)try{screen.orientation.unlock()}catch{}});
 // iOS 双指在画布上捏合时阻止页面整体缩放，避免三维画面被手势放大跑位。
 const cv=document.getElementById('cinema-canvas');
 if(cv){
  const stopGesture=e=>{if(e.target===cv||cv.contains(e.target))e.preventDefault()};
  for(const t of ['gesturestart','gesturechange'])document.addEventListener(t,stopGesture,{passive:false});
 }
 if(host){
  document.addEventListener('click',e=>{
    const a=e.target.closest('a[href]');if(!a)return;
    const href=new URL(a.href);
    if(href.origin===location.origin&&href.pathname===parent.location.pathname.replace(/\/$/,'/index.html')){
     e.preventDefault();host.close()
    }
  },true);
  sync();return
 }
 if(portal){
  const guide=document.querySelector('a[href^="atlas/index.html?city=beijing"]');
  if(guide&&window.CHAPTERS)guide.textContent='图览 · '+CHAPTERS.filter(s=>s.mode==='beijing').length+' 幅';
  const btn=document.createElement('button');btn.id='phone-mode';btn.type='button';btn.onclick=toggle;
  document.querySelector('.heading').append(btn);
  // Preserve the fullscreen document across chapter/atlas navigations. Only one child can be mounted.
  document.addEventListener('click',e=>{
   const a=e.target.closest('a[href]');if(!a||frame||e.defaultPrevented)return;
   const base=new URL('./',location.href);
   let url=new URL(a.href);
   if(!full()||location.protocol==='file:')return;
   if(url.origin!==base.origin||!(url.pathname===base.pathname+'beijing/index.html'||url.pathname===base.pathname+'atlas/index.html'&&url.searchParams.get('city')==='beijing'))return;
   e.preventDefault();
   const dialog=document.querySelector('#storage');if(dialog?.open)dialog.close();
   frame=document.createElement('iframe');frame.id='beijing-screen';frame.allow='fullscreen';frame.title='双城纪 · 北京篇';
   frame.src=url.href;root.classList.add('stage-open');document.body.appendChild(frame);
   frame.onload=()=>{try{if(frame?.contentWindow.location.pathname===base.pathname+'index.html')close()}catch{}};
  })
 }
 sync();
 const key='twin17-phone:'+new URL(chapter?'../':'./',location.href).pathname;
 try{if(sessionStorage.getItem(key))return}catch{}
 if(!portal){
  // 章节页：不再用模态框盖住画质选择；首帧渲染完成后再给一次不打断操作的轻提示。
  if(full())return;
  const ov=document.getElementById('loading-overlay');
  const checkReady=()=>{
   if(window.__TWIN_CITIES__?.inspect?.().ready||ov?.classList.contains('hidden')){
    clearInterval(poll);try{mo.disconnect()}catch{}
    if(innerHeight>innerWidth){
     try{sessionStorage.setItem(key,'1')}catch{}
     setTimeout(()=>tip(chapter?'横过手机，中轴全景看得更全':'横过手机，斗兽场与全城看得更全'),1600)
    }
   }
  };
  const poll=setInterval(checkReady,1200),mo=ov?new MutationObserver(checkReady):{disconnect(){},observe(){}};
  if(ov)mo.observe(ov,{attributes:true,attributeFilter:['class']});
  setTimeout(()=>{clearInterval(poll);try{mo.disconnect()}catch{}},300000);
  return
 }
 if(full())return;
 const dlg=document.createElement('dialog');dlg.id='tc-phone';dlg.setAttribute('aria-labelledby','phone-title');
 dlg.innerHTML=`<button id="phone-x" aria-label="关闭">×</button>
 <svg width="68" height="44" viewBox="0 0 68 44" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
 <rect x="12" y="10" width="50" height="29" rx="5"/><path d="M55 20v9M18 30h30M22 30v-6h19v6M17 24q8-1 14-7 7 6 15 7M2 23Q1 3 22 3m-5-2 5 2-4 5" stroke-linecap="round" stroke-linejoin="round"/></svg>
 <h2 id="phone-title">横屏看中轴全景</h2>
 <p>横过手机，广场两侧和故宫中轴看得更全。浏览器不支持自动旋转时，请手动横屏。</p>
 <button id="phone-go">全屏横屏</button><button id="phone-skip">保持当前方向</button>`;
 document.body.appendChild(dlg);
 function dismiss(){
  try{sessionStorage.setItem(key,'1')}catch{}
  if(dlg.close)dlg.close();dlg.remove()
 }
 dlg.querySelector('#phone-x').onclick=dlg.querySelector('#phone-skip').onclick=dismiss;
 dlg.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
 dlg.querySelector('#phone-go').onclick=()=>{dismiss();enter()};
 if(dlg.showModal)dlg.showModal();else dlg.setAttribute('open','')
})();
