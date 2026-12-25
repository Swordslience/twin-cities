(async()=>{'use strict';TCGuard.booting=true;
const $=id=>document.getElementById(id),q=new URLSearchParams(location.search),city=document.body.dataset.chapter,bj=city==='beijing';
const mobile=window.TCIsMobile?window.TCIsMobile():/iPhone|iPod|iPad|Android/i.test(navigator.userAgent)||((navigator.maxTouchPoints||0)>1&&/Macintosh/i.test(navigator.userAgent));
// R29.2: 站内只保留 最高画质 / 贴图模式（高清版） / 贴图模式 / 轻量模式 四档；均衡档暂时下线。
const hdAvailable=bj&&!!TC_INDEX.uploads['beijing-baked-hd'];
const editionKey=t=>city+'-'+t;
const known=['fast','ultra','baked',...(hdAvailable?['baked-hd']:[])].filter(t=>TC_INDEX.uploads[city+'-'+t]),fixed=known.length===1;
const root=new URL('../',location.href).href;
let stored=[];
function choices(){return !navigator.onLine&&stored.length?stored:known}
async function checkEditions(){
 if(location.protocol==='file:'||!('caches' in window))return;
 const cc=await caches.open('twin17@'+root+'|objects'),sets=await caches.open('twin17@'+root+'|sets');
 const present=new Set((await cc.keys()).map(r=>r.url)),avail=[];
 for(const t of known){
  let r=await sets.match(root+'.sets/'+editionKey(t));
  if(!r)continue;
  const paths=await r.json();
  if(paths.every(url=>present.has(url))&&Object.values(TCGuard.hashes).every(h=>paths.includes(root+'.cached/'+h)))avail.push(t)
 }
 stored=avail;
}
const checked=checkEditions().catch(()=>{});window.addEventListener('offline',()=>checkEditions().catch(()=>{}));

// No automatic tier: a chapter without an explicit, valid quality always opens the three-way chooser.
const TIERS={
 ultra:{icon:'🏔',name:'最高画质',tag:'电脑 · RTX 3060 以上',desc:'高精度模型与高清贴图，保留走兽、彩画和砖缝细节。体积大、首次载入久一些，建议先做课前缓存。手机端不要选，会被系统直接关闭。'},
 'baked-hd':{icon:'🖼',name:'贴图模式（高清版）',tag:'电脑 · 原尺寸浮雕',desc:'保留宫城烘焙贴图，使用高清近景、纪念堂雕塑和实时水面倒影。首次载入较慢，老核显建议先选普通贴图模式。手机端不建议选，完整宫城超出手机浏览器内存额度。'},
 baked:{icon:'🖼',name:'贴图模式',tag:'电脑 · 核显 / 旧电脑推荐',desc:'把光影与古建细节预烘进高清贴图，保留彩绘、斗拱、石雕层次，不依赖强力显卡。适合核显笔记本和旧电脑；手机端不建议选，完整宫城超出手机浏览器内存额度。'},
 fast:{icon:'📱',name:'手机',tag:'手机端建议选这个',desc:'为手机精简过的三维场景：中轴、主体殿宇和广场都在，能旋转、切机位、看全景，打开最快最稳。台式机和核显笔记本无需选它。'}
};
function tierMB(t){
 const f=TC_INDEX.uploads[editionKey(t)];if(!f)return 0;
 const ids=[...f.start.map(g=>g.id),...Object.values(f.base),...Object.values(f.near),f.sky?.id];
 let n=0;for(const id of new Set(ids))if(id&&TC_INDEX.map[id])for(const p of TC_INDEX.map[id].parts)n+=p[1];
 return Math.round(n/1e6);
}
let selected=(q.get('quality')||'').trim();
if(fixed)selected=known[0];
// 渲染内核仍用 baked 表示贴图管线；是否启用高清资源由 TC.rich 单独传递。
// R32.8：手机上 baked-hd 等同 baked —— 高清资源在 512 贴图封顶后已看不出差别，
// 但会多吃 ~128MB 显存，iPhone 13 上直接触发 jetsam（实测 671MB 崩、480MB 正常）。
const isHd=selected==='baked-hd';
const quality=isHd?'baked':selected;
let can=false,weak=false,gpuName='';
try{
 let c=document.createElement('canvas');const gl=c.getContext('webgl2');
 if(gl){
  can=true;
  const info=gl.getExtension('WEBGL_debug_renderer_info'),gpu=(info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL)||'')+'';
  gpuName=gpu;
  weak=mobile||/SwiftShader|Basic Render|Intel.*(?:HD|UHD) Graphics|llvmpipe|Adreno|Mali/i.test(gpu)||navigator.hardwareConcurrency<=4||!gl.getExtension('EXT_color_buffer_float');
  gl.getExtension('WEBGL_lose_context')?.loseContext()
 }
}catch{}
// R30.2.2: 老 Intel HD/UHD 核显/软件渲染器显存与共享内存有限，高清档默认自动降载：
// 全部贴图封顶 1024、跳过 18 机位/夜景预热与 HDR 环境球、关闭额外树影与低分辨率水面反射。
// 仍保留贴图模式（高清版）的模型、烘焙贴图、近景陈设与基础光照。
// R30.2.3: 只有明确识别为“现代独显”（NVIDIA GTX/RTX/Quadro、AMD Radeon RX/Pro）才跑全量高清；
// 其余显卡（Intel HD/UHD/Iris、GMA/Express、AMD 核显/老 Radeon、未知 GPU、软件渲染）一律默认低显存兼容。
// 可用 ?hd=full 强制全量（仅建议 8GB 以上显存的 RTX/RX 独显使用）。
const discreteGpu=/NVIDIA.*(?:GeForce\s+(?:GTX|RTX)|RTX|Quadro)|AMD.*Radeon\s+(?:RX|Pro)/i.test(gpuName);
const lowGpu=!discreteGpu||/Intel.*(?:HD|UHD|Iris)|Microsoft Basic (?:Render|Display)|SwiftShader|llvmpipe|GMA|Express Chipset/i.test(gpuName);
const forceFull=q.get('hd')==='full';
const hdLite=(isHd||mobile)&&!forceFull&&(q.get('hd')==='lite'||q.get('hd')==='lite512'||mobile||lowGpu||(!/NVIDIA|AMD|Radeon|GeForce/i.test(gpuName)&&navigator.hardwareConcurrency<=2));
const texCap=mobile?512:(hdLite?(q.get('hd')==='lite512'||q.get('tex')==='512'?512:1024):0);
const fallback=()=>{const url=new URL('../atlas/index.html',location.href);url.searchParams.set('city',city);if(q.get('shot'))url.searchParams.set('shot',q.get('shot'));if(known.includes(selected))url.searchParams.set('quality',selected);if(!can)url.searchParams.set('fallback','1');TCGuard.redirecting=true;location.replace(url)};
if(!can||q.get('view')==='atlas'){fallback();return}
const poster=(bj?/^(fc|sq)_[a-z_]+$/:/^rm_[a-z_]+$/).test(q.get('shot')||'')?q.get('shot'):bj?'fc_joint':'rm_panorama';
function choose(offlineEmpty){
 window.__TC_CHOOSE__=true;TCGuard.hold&&TCGuard.hold();document.body.classList.add('tc-choosing');
 const overlay=$('loading-overlay'),have=new Set(stored),offline=!navigator.onLine&&location.protocol!=='file:';
 const style=document.createElement('style');
 style.textContent=`
 .tc-choose{width:min(96vw,1180px);max-height:100vh;overflow:auto;padding:28px 4px;color:#f2ead8;text-align:center;font-family:"Microsoft YaHei","PingFang SC",system-ui,sans-serif}
 .tc-choose *{box-sizing:border-box}
 .tc-kicker{font-size:12px;letter-spacing:.22em;color:#d9b469;margin-bottom:10px}
 .tc-choose h2{font-size:clamp(22px,3.4vw,32px);letter-spacing:.08em;margin:0 0 10px;color:#fff6df}
 .tc-choose .tc-lead{margin:0 auto 22px;max-width:640px;font-size:13.5px;line-height:1.75;color:#c9c2b4}
 .tc-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;text-align:left}
 .tc-card{appearance:none;display:flex;flex-direction:column;gap:8px;min-height:220px;padding:18px 16px 16px;border-radius:14px;border:1px solid rgba(240,195,104,.32);background:rgba(13,20,26,.82);color:inherit;font:inherit;cursor:pointer;text-align:left;transition:transform .18s ease,border-color .18s ease,background .18s ease}
 .tc-card:hover,.tc-card:focus-visible{transform:translateY(-2px);border-color:#f0c368;background:rgba(24,34,40,.92);outline:none}
 .tc-card.tc-main,.tc-card.tc-baked-main{border-color:rgba(240,195,104,.7);background:linear-gradient(160deg,rgba(32,29,22,.92),rgba(13,20,26,.9))}
 .tc-card.tc-baked-main{border-color:rgba(126,214,170,.66);background:linear-gradient(160deg,rgba(21,35,31,.94),rgba(13,20,26,.9))}
 .tc-badge{display:inline-flex;align-items:center;gap:6px;font-size:11.5px;letter-spacing:.05em;color:#f0c368}
 .tc-card h3{margin:0;font-size:20px;letter-spacing:.06em;color:#fff6df}
 .tc-tag{font-size:12px;color:#e6b869;letter-spacing:.03em}
 .tc-card p{margin:2px 0 0;font-size:12.5px;line-height:1.75;color:#c5bfb2;flex:1}
 .tc-meta{display:flex;justify-content:space-between;align-items:center;gap:8px;padding-top:10px;border-top:1px solid rgba(255,255,255,.09);font-size:12px;color:#a9a294}
 .tc-meta b{color:#8fe0b0;font-weight:600}
 .tc-go{color:#f0c368;font-size:12.5px;white-space:nowrap}
 .tc-foot{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:10px 22px;margin:24px 0 12px;font-size:13px}
 .tc-foot a{color:#f2ead8;text-decoration:none;border-bottom:1px solid rgba(240,195,104,.4);padding-bottom:2px}
 .tc-foot a:hover{color:#f0c368}
 .tc-foot a.tc-cache{color:#10201c;background:#f0c368;border:0;border-radius:8px;padding:8px 16px;font-weight:700}
 .tc-note{max-width:700px;margin:0 auto;font-size:12px;line-height:1.75;color:#9c9689}
 @media(max-width:1040px){.tc-grid{grid-template-columns:repeat(2,1fr)}}
 @media(max-width:760px){.tc-grid{grid-template-columns:1fr}.tc-card{min-height:0;padding:14px}.tc-choose{padding:16px 2px}}
 body.tc-choosing #cinema-canvas,body.tc-choosing #pins-layer,body.tc-choosing .top-bar,body.tc-choosing .story-card,body.tc-choosing #kaogongji-bar,body.tc-choosing #tour,body.tc-choosing #catalog,body.tc-choosing #fps-badge{display:none!important}
 `;
 const wrap=document.createElement('div');wrap.className='tc-choose';wrap.append(style);
 const label=bj?'北京篇 · 紫禁城中轴':'古罗马篇 · 永恒之城';
 const order=(bj?(mobile?['fast','baked','baked-hd','ultra']:['ultra','baked-hd','baked','fast']):['ultra','fast']).filter(t=>known.includes(t));
 const lead=offlineEmpty?'当前离线，本机还没有缓存任何画质。可以联网后刷新重新进入，或者现在先去「课前缓存」把需要的档位下载下来。':offline?'当前离线：只有标着「已缓存」的档位可以离线打开；未缓存的档位需要先联网或做课前缓存。':(mobile&&bj?'手机请选「手机」这一档——它是为手机精简过的三维场景，能稳定打开。其余三档都是完整宫城，超出手机浏览器的内存额度，会被 iOS / 安卓反复关闭（也就是「此网页重复出现问题」），请不要在手机上选。':`${known.length} 档进入后随时能在场景右上角切换。独显电脑需要更多细节可选「贴图模式（高清版）」；核显笔记本和老旧电脑优先选「贴图模式」；手机请选「手机」档；想离线上课的话，可以先到首页做一次「课前缓存」。`);
 const intro=document.createElement('div');
 intro.innerHTML=`<div class="tc-kicker">双城纪 · ${label}</div><h2>${(mobile&&bj)?'手机上请选「手机」档':'先选一档画质再进入'}</h2><p class="tc-lead">${lead}</p>`;
 const grid=document.createElement('div');grid.className='tc-grid';
 for(const t of order){
  const info=TIERS[t];
  const mb=tierMB(t),cached=have.has(t);
  const mainCard=(mobile&&bj)?t==='fast':t==='ultra';
  const b=document.createElement('button');b.type='button';b.className='tc-card'+(mainCard?' tc-main':t==='baked-hd'||t==='baked'?' tc-baked-main':'');b.dataset.tier=t;
  const badge=(mobile&&t==='fast')?'手机推荐 · 最稳':(mobile&&t==='baked')?'电脑推荐 · 手机不建议':(mobile&&t==='baked-hd')?'电脑高清 · 手机不建议':(mobile&&t==='ultra')?'桌面顶配 · 手机不建议':t==='ultra'?'桌面顶配 · 高精度模型':t==='baked-hd'?'电脑 · 原尺寸浮雕':t==='baked'?'低配高清 · 主推':'最轻最快';
  const tagText=(mobile&&t==='fast')?'手机端建议选这个':(mobile&&t==='baked')?'手机不建议 · 易被系统关闭':(mobile&&t==='baked-hd')?'手机不建议 · 易被系统关闭':(mobile&&t==='ultra')?'手机不建议 · 会被直接关闭':info.tag;
  const descText=(mobile&&t==='fast')?'为手机精简的三维场景：中轴、主体殿宇和广场都在，能旋转、切机位、看全景，内存占用低，打开最快最稳。':(mobile&&t==='baked')?'完整宫城拼贴模型，画面更细，但所需显存超出手机浏览器额度，iOS / 安卓会反复关闭页面。请在电脑上使用。':(mobile&&t==='baked-hd')?'完整宫城加高清近景与雕塑，显存需求最高，手机会被系统直接关闭。请在电脑上使用。':info.desc;
  b.innerHTML=`<span class="tc-badge">${info.icon} ${badge}</span><h3>${info.name}</h3><span class="tc-tag">${tagText}</span><p>${descText}</p><span class="tc-meta"><span>三维资源分片约 ${mb} MB${cached?' · <b>已缓存</b>':''}</span><span class="tc-go">选这一档 →</span></span>`;
  b.onclick=()=>{
   if(mobile&&(t==='ultra'||t==='baked'||t==='baked-hd')&&!b.dataset.confirm){b.dataset.confirm='1';const go=b.querySelector('.tc-go');if(go)go.textContent='再点一次确认（手机会被系统关闭）';b.style.borderColor='#e08a5a';setTimeout(()=>{delete b.dataset.confirm;b.style.borderColor='';if(go)go.textContent='选这一档 →'},6000);return}
   const u=new URL(location.href);u.searchParams.set('quality',t);location.replace(u)
  };
  grid.append(b);
 }
 const foot=document.createElement('div');foot.className='tc-foot';
 const cacheTier=bj?(mobile?'fast':(known.includes('baked-hd')?'baked-hd':'baked')):'ultra';
 foot.innerHTML=`<a class="tc-cache" href="../index.html?cache=1&city=${city}&tier=${cacheTier}">↓ 先去课前缓存</a><a href="../atlas/index.html?city=${city}&shot=${poster}">🖼 先看图览</a><a href="../index.html">← 返回目录</a>`;
 const note=document.createElement('p');note.className='tc-note';note.textContent='课前缓存＝把整档模型和贴图提前存到本机，上课时不用等。站内保留四档：手机、贴图模式、贴图模式（高清版）、最高画质。手机端只建议选「手机」档，其余三档是完整宫城，所需显存超出 iPhone / 安卓浏览器额度，会被系统反复关闭。电脑和核显笔记本优先选「贴图模式」或「贴图模式（高清版）」；独显台式机可选「最高画质」。';
 wrap.append(intro,grid,foot,note);
 overlay.replaceChildren(wrap);
}
if(!fixed&&!known.includes(selected)){
 await Promise.race([checked,new Promise(done=>setTimeout(done,900))]);
 choose(false);return;
}
if(!fixed&&!navigator.onLine&&location.protocol!=='file:'){
 await Promise.race([checked,new Promise(done=>setTimeout(done,1800))]);
 if(!stored.includes(selected)){choose(!stored.length);return}
}
// R32.2 跨杀页手机内存护栏（localStorage 账本 + 单向阶梯退让，绝不循环重开同一档位）：
// iOS jetsam 强杀 WebContent 时不触发任何 JS 异常，且 sessionStorage 在杀页后可能丢失、
// firstFrame 后立即清除标记又会导致“首帧后内存峰值”闪退重开同一 URL 的循环（最终触发 Safari「重复出现问题」锁屏）。
// 本账本跨进程存活，并覆盖首帧后 60 秒前台稳定期 + 正常关闭标签页 pagehide 清理：
//   baked-hd 1024 → baked-hd 512 → 普通 baked 512 → fast → 纯 DOM 静态恢复卡（不建 WebGL 上下文，永不再次被杀）。
// 只有 localStorage 可用时才允许自动跳档；不可用则完全关闭自动跳档，杜绝死循环。
const MOB_GK='tc_mob_guard_v2';
let mobLSOk=false,mobFirstFrameDone=false;
try{const t='__tc_ls_probe__';localStorage.setItem(t,'1');localStorage.removeItem(t);mobLSOk=true}catch(_){mobLSOk=false}
function mobReadLedger(){if(!mobLSOk)return null;try{return JSON.parse(localStorage.getItem(MOB_GK)||'null')}catch(_){return null}}
function mobWriteLedger(v){if(!mobLSOk)return false;try{localStorage.setItem(MOB_GK,JSON.stringify(v));return true}catch(_){return false}}
function mobRungOf(tier,qq){if(tier==='baked-hd'||tier==='baked')return(qq.get('hd')==='lite512'||qq.get('tex')==='512')?1:0;return 0}
function mobNextTarget(tier,rung){
 if(tier==='baked-hd'&&rung===0)return{tier:'baked-hd',rung:1,params:{quality:'baked-hd',hd:'lite512',tex:'512'}};
 if(tier==='baked-hd'&&rung===1)return{tier:'baked',rung:1,params:{quality:'baked',tex:'512'}};
 if(tier==='baked'&&rung===0)return{tier:'baked',rung:1,params:{quality:'baked',tex:'512'}};
 if(tier==='baked'&&rung===1)return{tier:'fast',rung:0,params:{quality:'fast'}};
 return{tier:'static',rung:0,params:null};
}
function mobUrlFor(params){
 const u=new URL(location.href);
 for(const k of ['hd','tex','auto'])u.searchParams.delete(k);
 if(params)for(const[k,v]of Object.entries(params))u.searchParams.set(k,v);
 return u;
}
function renderMobSafeCard(why){
 try{
  window.__TC_CHOOSE__=true;
  TCGuard.hold&&TCGuard.hold();
  const overlay=$('loading-overlay');if(!overlay)return;
  overlay.classList.remove('hidden');
  overlay.style.cssText='visibility:visible;opacity:1;pointer-events:auto;display:block;background:linear-gradient(180deg,#071918f2,#061915f8) center/cover;z-index:2147483646';
  const wrap=document.createElement('div');
  wrap.style.cssText='max-width:430px;margin:0 auto;padding:44px 22px 32px;color:#f2ead8;text-align:center;font:14px/1.75 "PingFang SC","Microsoft YaHei",system-ui,sans-serif';
  wrap.innerHTML='<div style="font-size:13px;letter-spacing:.2em;color:#d9b469">双城纪 · 手机内存保护</div>'+
   '<h2 style="margin:10px 0 12px;font-size:22px;color:#fff6df">已避开系统内存红线</h2>'+
   '<p style="margin:0 0 18px;color:#c9c2b4;font-size:13px">当前设备剩余内存不足，继续强开高档位会被 iOS / 安卓系统反复关闭网页（“重复出现问题”）。我们已停止自动重载。若后台开了很多网页或应用，可先清理后台。</p>';
  const mkBtn=(text,params,bg,color)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.style.cssText=`display:block;width:100%;margin:10px 0;padding:13px 14px;border:0;border-radius:10px;font-weight:700;font-size:15px;background:${bg};color:${color};cursor:pointer`;b.onclick=()=>{mobWriteLedger({tier:params.quality,rung:mobRungOf(params.quality,new URLSearchParams(params)),state:'user',t0:Date.now(),chain:0});location.href=mobUrlFor(params).href};wrap.appendChild(b)};
  mkBtn('再试一次贴图模式',{quality:'baked'},'#e8d5a7','#182f2a');
  mkBtn('进入「手机」档（最稳）',{quality:'fast'},'#2c4a44','#fff6df');
  const links=document.createElement('div');links.style.cssText='margin-top:14px;display:flex;justify-content:center;gap:20px;font-size:13px';
  const a1=document.createElement('a');a1.textContent='先看图览';a1.href='../atlas/index.html?city='+city+'&shot='+poster;a1.style.color='#f2ead8';
  const a2=document.createElement('a');a2.textContent='返回目录';a2.href='../index.html';a2.style.color='#f2ead8';
  links.append(a1,a2);wrap.appendChild(links);
  overlay.replaceChildren(wrap);
 }catch(_){}
}
window.TCMobStep=function(why){
 if(!mobile||window.TC?.closing)return false;
 if(!mobLSOk){renderMobSafeCard(why||'nols');return true}
 const curTier=selected,curRung=mobRungOf(selected,q),prev=mobReadLedger();
 const chain=(prev&&typeof prev.chain==='number'?prev.chain:0)+1;
 window.__TC_CHOOSE__=true;TCGuard.hold&&TCGuard.hold();
 // 连续自动跳档＝连续崩溃，Safari 累加几次后就不再加载、直接显示「此网页重复出现问题」黑页，
 // 用户反而到不了能用的档位。所以同一次访问只自动跳一次，且直接落到已知安全的轻量档；
 // 再失败就停在纯 DOM 保护卡（不建 WebGL 上下文），由用户自己点按选择。
 if(chain>=2||curTier==='fast'){
  mobWriteLedger({tier:curTier,rung:curRung,state:'static',t0:Date.now(),chain});
  renderMobSafeCard(why||'ladder-end');return true;
 }
 // 第一次失败后的第二次尝试：不直接掉到轻量档，仍留在用户选的贴图档，只把贴图压到 512 换内存余量。
 if(chain===1&&curTier!=='fast'){
  try{
   const u=new URL(mobUrlFor({quality:curTier}),location.href);
   if(!u.searchParams.get('tex'))u.searchParams.set('tex','512');
   mobWriteLedger({tier:curTier,rung:curRung,state:'nav',t0:Date.now(),chain});
   TCGuard.redirecting=true;location.replace(u.href);return true;
  }catch(_){}
 }
 mobWriteLedger({tier:'fast',rung:0,state:'nav',t0:Date.now(),chain});
 TCGuard.redirecting=true;
 try{location.replace(mobUrlFor({quality:'fast'}))}catch(_){renderMobSafeCard('nav-fail')}
 return true;
};
window.TCMobMarkOk=function(){
 mobFirstFrameDone=true;
 if(!mobile||!mobLSOk)return;
 let visibleMs=0,last=Date.now();
 const iv=setInterval(()=>{
  const now=Date.now(),dt=now-last;last=now;
  if(document.visibilityState==='visible')visibleMs+=dt;
  if(visibleMs<60000)return;
  clearInterval(iv);
  const L=mobReadLedger();
  if(L&&L.state==='booting')mobWriteLedger({...L,state:'ok',t0:Date.now()});
 },3000);
};
addEventListener('pagehide',ev=>{
 if(!ev.persisted&&mobFirstFrameDone&&mobLSOk){const L=mobReadLedger();if(L&&L.state==='booting')mobWriteLedger({...L,state:'ok',t0:Date.now()})}
});
if(mobile&&!fixed&&['baked-hd','baked','fast'].includes(selected)&&location.protocol!=='file:'&&mobLSOk){
 const curRung=mobRungOf(selected,q),L=mobReadLedger(),stale=!L||typeof L.t0!=='number'||(Date.now()-L.t0>21600000);
 if(!stale&&L.state==='nav'&&L.tier===selected&&L.rung===curRung){
  // 刚刚按账本跳到目标档的首次执行：写入 booting 开始计生存期，不触发跳档
  mobWriteLedger({...L,state:'booting',t0:Date.now()});
 }else if(!stale&&(L.state==='booting'||L.state==='static')&&L.tier===selected&&L.rung===curRung){
  // 上一次同档同参数启动后未完成稳定期即被系统杀掉（或已停在静态保护卡）
  if(L.state==='static'){renderMobSafeCard('static-stay');return}
  window.TCMobStep('killed:'+selected+'@'+curRung);return;
 }else{
  mobWriteLedger({tier:selected,rung:curRung,state:'booting',t0:Date.now(),chain:0});
 }
}
// A tier without gzip can start on browsers that have WebGL 2 but no decompressor.
const codecOf=g=>g&&(g.codec||(g.gzip?'gzip':'raw'));
const files=TC_INDEX.uploads[editionKey(selected)];
const startGroups=files.start;
// 纯 JS gunzip（TCGunzipSync）已内联进本脚本：没有 DecompressionStream 的旧 iOS / 安卓 WebView 同样加载三维，不再退回图览。
if(typeof fetch!=='function'&&location.protocol!=='file:'){
 const ids=[...files.start.map(g=>g.id),...Object.values(files.base),...Object.values(files.near),files.sky?.id].filter(Boolean);
 const needsBin=ids.some(id=>TC_INDEX.map[id]&&TC_INDEX.map[id].parts.some(p=>/\.bin$/i.test(String(p[0]))));
 if(needsBin){can=false;fallback();return}
}
const init=q.get('shot');
$('loading-overlay').style.backgroundImage="linear-gradient(#07191895,#061915cc),url('../atlas/view/"+poster+".webp')";
const readLink=TCGuard.link;readLink.href='../atlas/index.html?city='+city+'&shot='+poster+'&quality='+selected;
const parts=new Map(),blobs=new Map(),pending=new Map(),limit=mobile?3:6;
let jobs=0,received=0,dead=false,paintTimer=0;const queue=[],live=new Map(),isFile=location.protocol==='file:';
const stopped=()=>dead||TCGuard.failed;
function enqueue(work){return new Promise((ok,no)=>{if(stopped()){no(Error('已停止'));return}queue.push({work,ok,no});pump()})}
function pump(){while(jobs<limit&&queue.length){const job=queue.shift();if(stopped()){job.no(Error('已停止'));continue}jobs++;Promise.resolve().then(job.work).then(job.ok,job.no).finally(()=>{jobs--;pump()})}}
function paintStatus(){
 if($('loading-overlay').classList.contains('hidden'))return;
 const el=$('loading-status');if(!el)return;
 let extra=0;for(const v of live.values())extra+=v;
 el.textContent=(bj?'北京中轴':'古罗马')+' · 已读取 '+((received+extra)/1e6).toFixed(1)+' MB'
}
function queuePaint(){if(paintTimer)return;paintTimer=setTimeout(()=>{paintTimer=0;paintStatus()},120)}
const delay=ms=>new Promise(done=>setTimeout(done,ms));
const script=TCGuard.load;
// Online .bin packs are streamed as ordinary binary with byte feedback, per-chunk hash checks
// and a stall watchdog (TCGuard.fetchBin). file:// packages keep TC.receive + base64 JS scripts,
// which work without fetch() from local files. A .bin chunk never falls back to script execution.
async function chunkPart(path,size,lk,expectedHash,decoded){
 if(/\.bin$/i.test(path)){
  if(isFile)throw Error('本机直开版不能加载二进制分片 · '+path);
  const got=await TCGuard.fetchBin(path,got=>{live.set(lk,Math.min(got,size));queuePaint()},45000,expectedHash||'',decoded);
  return got.bytes
 }
 if(isFile){await script(path);return}
 try{await TCGuard.fetchCode(path,got=>{live.set(lk,Math.min(got,size));queuePaint()})}
 catch(e){
  if(stopped())throw e;
  // 流式通道连续多次中断时，换浏览器原生 <script> 通道（不同请求栈，且不占 JS 内存缓冲）最后再试一次。
  live.delete(lk);
  $('loading-status').textContent=(bj?'北京中轴':'古罗马')+' · 线路不稳，切换备用通道重试…';
  try{await script(path,240000)}catch(_){throw Error('网络中断或超时 · '+path)}
 }
}
// Limit simultaneous decompression of large groups so low-memory machines do not hold too many
// raw buffers at once. Small texture/audio groups are not delayed by this gate.
let bigInflate=0;const bigWait=[];
async function limitInflate(run){
 while(bigInflate>=(mobile?1:2))await new Promise(done=>bigWait.push(done));
 bigInflate++;
 try{return await run()}finally{bigInflate--;if(bigWait.length)bigWait.shift()()}
}
async function digest20(data){
 try{
  if(!(globalThis.crypto&&crypto.subtle&&crypto.subtle.digest))return '';
  const b=new Uint8Array(await crypto.subtle.digest('SHA-256',data));
  return Array.from(b,x=>x.toString(16).padStart(2,'0')).join('').slice(0,20)
 }catch(_){return ''}
}
async function chunks(id){
 const g=TC_INDEX.map[id],spec=g.parts,codec=codecOf(g),packed=g.packed??spec.reduce((n,p)=>n+p[1],0);
 const decoded=codec==='gzip'&&spec.length===1&&/\.bin$/i.test(spec[0][0])?{id,bytes:g.bytes}:null;
 const pieces=[];parts.set(id,pieces);
 try{
  for(let i=0;i<spec.length;i++){
   const path=spec[i][0],size=spec[i][1],phash=spec[i][2]||'',lk=id+'|'+i;
   try{const got=await enqueue(()=>chunkPart(path,size,lk,phash,decoded));if(got instanceof Uint8Array)pieces[i]=got}
   catch(err){live.delete(lk);if(stopped())throw Error('已停止');queuePaint();throw err}
   live.delete(lk);if(!pieces[i])throw Error('空资源 '+path);
   received+=size;paintStatus();
  }
  const total=pieces.reduce((n,b)=>n+b.length,0);
  const blob=new Blob(pieces);pieces.length=0;
  let data;
  if(codec==='gzip'){
   // If an HTTP Content-Encoding layer was already decoded by the browser (only possible for a
   // single stored gzip member), the fetched body is already the raw payload; never gunzip twice.
   if(decoded&&total===g.bytes&&packed!==g.bytes){data=await blob.arrayBuffer()}
   else{
    const hasNative=typeof window.DecompressionStream==='function';
    const jsGunzip=async()=>{
     if(typeof window.TCGunzipSync!=='function')throw Error('缺少离线解压组件，请刷新重试');
     const raw=new Uint8Array(await blob.arrayBuffer());
     await new Promise(done=>setTimeout(done,0));
     const out=window.TCGunzipSync(raw);
     return out.byteOffset===0&&out.byteLength===out.buffer.byteLength?out.buffer:out.slice().buffer;
    };
    const run=hasNative?async()=>{
     try{
      const out=await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      if(out.byteLength===g.bytes)return out;
     }catch(_){}
     return jsGunzip();
    }:jsGunzip;
    data=await (g.bytes>=8e6||!hasNative?limitInflate(run):run());
    if(!hasNative)await new Promise(done=>setTimeout(done,24));
   }
  }else data=await blob.arrayBuffer();
  if(data.byteLength!==g.bytes)throw Error('分包不完整 '+id);
  // Logical content integrity: the map key is the first 20 hex chars of SHA-256(raw payload).
  // Also check the reconstructed bytes on file:// when SubtleCrypto is available.
  // 手机端跳过整包 SHA-256：每一片在 chunkPart 里已经用 TCGuard.fetchBin(expectedHash) 逐片校验过，
  // 整包再算一次只会多一份完整拷贝并占用主线程（最大一个 GLB 约 26.8MB），对完整性没有新增保障。
  if(!window.TC_SKIP_PAYLOAD_HASH&&!mobile){
   const h=await digest20(data);
   if(h&&h!==id)throw Error('资源校验失败 '+id);
  }
  return data
 }finally{parts.delete(id)}
}
const get=id=>{if(!pending.has(id))pending.set(id,chunks(id).finally(()=>pending.delete(id)));return pending.get(id)};
async function register(rec){
 const data=await get(rec.id);
 for(const [name,start,n,type] of rec.items){
   const url=URL.createObjectURL(new Blob([new Uint8Array(data,start,n)],{type}));blobs.set(name,url)
 }
}
function key(url){return url.replace(/^.*?(?=(?:assets|vendor)\/)/,'').replace('textures/pbr_fast/','textures/pbr/')}
const toURL=url=>/^(data:|blob:)/.test(url)?url:blobs.get(key(url))||url;
function receive(id,i,b64){const dest=parts.get(id);if(!dest)return;
 if(Uint8Array.fromBase64)dest[i]=Uint8Array.fromBase64(b64);
 else{const s=atob(b64),b=new Uint8Array(s.length);for(let j=0;j<s.length;j++)b[j]=s.charCodeAt(j);dest[i]=b}
}
const firstFrame=()=>{mobFirstFrameDone=true;try{sessionStorage.removeItem('tc_ctx_retry');sessionStorage.removeItem('tc_hd_guard_v1')}catch(_){}window.TCMobMarkOk&&window.TCMobMarkOk();TCGuard.firstFrame()},fail=e=>{dead=true;TCGuard.fail(e)};
const audioPack=mobile&&quality!=='ultra'&&files.start.find(g=>g.items[0]?.[0].startsWith('assets/audio/'));
let voice;
function enableAudio(){
 if(!audioPack)return Promise.resolve();
 return voice??=register(audioPack).catch(e=>{voice=null;throw e})
}
// Retain the not-yet-opened study objects as original bytes; parsed city models already live in the scene.
// Phones skip the reserve: it would hold ~100 MB of extra buffers in memory and load everything on cellular.
const used=new Set(),reserve=new Map();
async function complete(){
 if(!bj||quality==='fast'||quality==='baked'||mobile)return;
 const todo=[...new Set(Object.values(files.base))].filter(id=>!used.has(id)&&!pending.has(id));
 const worker=async()=>{while(todo.length){const id=todo.shift();if(!reserve.has(id))reserve.set(id,await get(id))}};
 await Promise.allSettled([worker(),worker(),worker()])
}
window.TC={rich:isHd&&!mobile,isHd,hdLite,texCap,lowGpu,discreteGpu,gpu:gpuName,complete,mobile,enableAudio,firstFrame,city,bj,quality,tier:selected,weak,fixed,choices,files,receive,toURL,register,fail,fallback,
 read:(path,near=false)=>{const id=(near?files.near:files.base)[key(path)];if(!id)throw Error('缺少模型 '+path);used.add(id);return reserve.has(id)?Promise.resolve(reserve.get(id)):get(id)},
 releaseAssetBlobs:paths=>{if(!mobile)return 0;let n=0;for(const p of paths||[]){const k=key(p),u=blobs.get(k);if(!u)continue;try{URL.revokeObjectURL(u)}catch(_){}blobs.delete(k);n++}return n},
 status:()=>({bytes:received,pending:pending.size})};
$('cinema-canvas').addEventListener('webglcontextlost',e=>{
 e.preventDefault();if(window.TC.closing)return;
 if(mobile){
  // iOS / 安卓切后台、锁屏或显存抖动常触发上下文丢失：优先等 Three.js contextrestored 自动恢复 GPU 资源。
  let box=document.getElementById('ctx-restore-banner');
  if(!box){box=document.createElement('div');box.id='ctx-restore-banner';box.style.cssText='position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 60px);transform:translateX(-50%);z-index:2147483646;background:#132d28f2;color:#fff1d6;padding:11px 18px;border-radius:12px;font:14px/1.5 system-ui;text-align:center;max-width:92vw;border:1px solid #e8d5a766';document.body.append(box)}
  box.textContent='画面正在恢复，请保持页面前台稍候几秒…';
  let restored=false;
  const done=()=>{if(restored)return;restored=true;box.remove();try{window.dispatchEvent(new Event('resize'))}catch(_){}window.__TWIN_CITIES__?.markShadowDirty?.()};
  $('cinema-canvas').addEventListener('webglcontextrestored',done,{once:true});
  setTimeout(()=>{
   if(restored)return;
   const cv=document.getElementById('cinema-canvas');
   const gl=cv&&(cv.getContext('webgl2')||cv.getContext('webgl'));
   if(gl&&!gl.isContextLost()){done();return}
   let retried=false;try{retried=sessionStorage.getItem('tc_ctx_retry')==='1';if(!retried)sessionStorage.setItem('tc_ctx_retry','1')}catch(_){}
   if(window.TCMobStep){box.textContent='正在切换低内存画质以恢复画面…';window.TCMobStep('ctxlost-12s');return}
   if(!retried){box.textContent='正在自动重新载入场景…';location.reload()}
   else{box.remove();fail(Error('图形上下文未恢复，请重新载入，或改用「手机」档'))}
  },(window.TC&&window.TC.mobile)?2200:12000);
  return
 }
 // 高清档遇到驱动重置/显存不足时，自动用低显存兼容参数重载一次（仍保留高清模型与烘焙贴图）。
 if(isHd&&!TC.hdLite){
  try{
   const u=new URL(location.href);u.searchParams.set('hd','lite');
   location.replace(u);return
  }catch(_){}
 }
 // 低显存兼容档仍丢失上下文：再降一级（贴图封顶 512）重载一次。
 if(isHd&&TC.hdLite&&TC.texCap>512){
  try{
   const u=new URL(location.href);u.searchParams.set('hd','lite');u.searchParams.set('tex','512');
   location.replace(u);return
  }catch(_){}
 }
 fail(Error('图形上下文丢失'+(TC.hdLite?'（低显存兼容模式）':'')));
});
window.addEventListener('pagehide',ev=>{if(!ev.persisted){for(const url of blobs.values())URL.revokeObjectURL(url);blobs.clear()}});

Promise.all(startGroups.filter(g=>g!==audioPack).map(register)).then(()=>script('shared/stage.js')).then(()=>{
 if(!window.__TWIN_CITIES__?.inspect)throw Error('三维内核未启动，请检查版本')
}).catch(fail)
})().catch(TCGuard.fail);