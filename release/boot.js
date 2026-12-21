(async()=>{'use strict';TCGuard.booting=true;
const $=id=>document.getElementById(id),q=new URLSearchParams(location.search),city=document.body.dataset.chapter,bj=city==='beijing';
const mobile=bj&&!!window.TCPhone;
// R29.1: 高清贴图版不再依赖自动检测，桌面端始终提供可手选的高清档；手机端仍只显示标准贴图档。
const hdAvailable=bj&&!mobile&&!!TC_INDEX.uploads['beijing-baked-hd'];
const editionKey=t=>city+'-'+t;
const known=['fast','balanced','ultra','baked',...(hdAvailable?['baked-hd']:[])].filter(t=>TC_INDEX.uploads[city+'-'+t]),fixed=known.length===1;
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
 ultra:{icon:'🏔',name:'最高画质',tag:'电脑 · RTX 3060 以上',desc:'原始模型与高清贴图，走兽、彩画、砖缝都保留原样。体积大、首次载入久一些，建议先做课前缓存。'},
 'baked-hd':{icon:'🖼',name:'贴图模式 · 高清',tag:'桌面独显 · 原尺寸浮雕',desc:'保留宫城烘焙贴图，使用 4096 细节、高清近景、纪念堂雕塑和实时水面倒影；约 500 MB，需要较好的独立显卡，首次载入较慢。'},
 baked:{icon:'🖼',name:'贴图模式',tag:'低配首选 · 手机 / 核显 / 旧电脑',desc:'把光影与古建细节预烘进高清贴图，保留彩绘、斗拱、石雕层次；不依赖强力显卡，画面接近最高画质，更适合手机和核显。'},
 balanced:{icon:'⚖',name:'均衡画质',tag:'标准电脑 / 备用档',desc:'模型适当精简、贴图压缩，画面依旧干净，适合普通笔记本和备用设备。'},
 fast:{icon:'⚡',name:'轻量模式',tag:'旧电脑 / 省流',desc:'只保留必需模型，打开最快，适合老旧设备或临时网络。'}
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
const isHd=selected==='baked-hd';
const quality=isHd?'baked':selected;
let can=false,weak=false;
try{
 let c=document.createElement('canvas');const gl=c.getContext('webgl2');
 if(gl){
  can=true;
  const info=gl.getExtension('WEBGL_debug_renderer_info'),gpu=info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL)||'';
  weak=mobile||/SwiftShader|Basic Render|Intel.*HD Graphics|llvmpipe|Adreno|Mali/i.test(gpu)||navigator.hardwareConcurrency<=4||!gl.getExtension('EXT_color_buffer_float');
  // 桌面均衡档按标准预算运行，不再吃弱设备降分辨率/关阴影；弱设备判断仅留给轻量模式兜底。
  if(quality==='balanced'&&!mobile)weak=false;
  gl.getExtension('WEBGL_lose_context')?.loseContext()
 }
}catch{}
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
 const order=(bj?['ultra','baked-hd','baked','balanced','fast']:['ultra','baked','balanced','fast']).filter(t=>known.includes(t));
 const lead=offlineEmpty?'当前离线，本机还没有缓存任何画质。可以联网后刷新重新进入，或者现在先去「课前缓存」把需要的档位下载下来。':offline?'当前离线：只有标着「已缓存」的档位可以离线打开；未缓存的档位需要先联网或做课前缓存。':`${known.length} 档进入后随时能在场景右上角切换。桌面独显想试高清贴图选「贴图模式 · 高清」；手机、核显和旧电脑优先选「贴图模式」；想离线上课的话，可以先到首页做一次「课前缓存」。`;
 const intro=document.createElement('div');
 intro.innerHTML=`<div class="tc-kicker">双城纪 · ${label}</div><h2>先选一档画质再进入</h2><p class="tc-lead">${lead}</p>`;
 const grid=document.createElement('div');grid.className='tc-grid';
 for(const t of order){
  const info=TIERS[t];
  const mb=tierMB(t),cached=have.has(t);
  const b=document.createElement('button');b.type='button';b.className='tc-card'+(t==='ultra'?' tc-main':t==='baked-hd'||t==='baked'?' tc-baked-main':'');b.dataset.tier=t;
  const badge=t==='ultra'?'桌面顶配 · 不压缩画质':t==='baked-hd'?'桌面独显 · 原尺寸浮雕':t==='baked'?'低配高清 · 主推':t==='balanced'?'标准备用':'最轻最快';
  b.innerHTML=`<span class="tc-badge">${info.icon} ${badge}</span><h3>${info.name}</h3><span class="tc-tag">${info.tag}</span><p>${info.desc}</p><span class="tc-meta"><span>首次传输约 ${mb} MB${cached?' · <b>已缓存</b>':''}</span><span class="tc-go">选这一档 →</span></span>`;
  b.onclick=()=>{const u=new URL(location.href);u.searchParams.set('quality',t);location.replace(u)};
  grid.append(b);
 }
 const foot=document.createElement('div');foot.className='tc-foot';
 const cacheTier=bj?(known.includes('baked-hd')?'baked-hd':'baked'):'balanced';
 foot.innerHTML=`<a class="tc-cache" href="../index.html?cache=1&city=${city}&tier=${cacheTier}">↓ 先去课前缓存</a><a href="../atlas/index.html?city=${city}&shot=${poster}">🖼 先看图览</a><a href="../index.html">← 返回目录</a>`;
 const note=document.createElement('p');note.className='tc-note';note.textContent='课前缓存＝把整档模型和贴图提前存到本机，上课时不用等。桌面独显可选「贴图模式 · 高清」（保留 4096 细节与原尺寸浮雕）或「最高画质」；手机、核显和旧电脑优先选「贴图模式」；轻量模式仅作最低配兜底。';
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
// A tier without gzip can start on browsers that have WebGL 2 but no decompressor.
const files=TC_INDEX.uploads[editionKey(selected)];
// Phones on balanced keep the full scene geometry but use the light 512px PBR
// surface set from the fast edition: the balanced 1024/1152px maps decode to
// hundreds of MB of GPU textures and get the Safari tab killed on iPhone.
let startGroups=files.start;
if(mobile&&bj&&quality==='balanced'){
 const fk='assets/textures/pbr/',fast=TC_INDEX.uploads[city+'-fast'];
 const fg=fast?.start.find(g=>g.items.some(it=>it[0].startsWith(fk)));
 if(fg){
  const rest=[];
  for(const g of files.start){
   const keep=g.items.filter(it=>!it[0].startsWith(fk));
   if(keep.length===g.items.length)rest.push(g);
   else if(keep.length)rest.push({id:g.id,items:keep});
  }
  rest.push({id:fg.id,items:fg.items.filter(it=>it[0].startsWith(fk))});
  startGroups=rest;
 }
}
if(typeof window.DecompressionStream!=='function'){
 const ids=[...files.start.map(g=>g.id),...Object.values(files.base),...Object.values(files.near),files.sky?.id];
 if(ids.some(id=>id&&TC_INDEX.map[id].gzip)){can=false;fallback();return}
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
 let extra=0;for(const v of live.values())extra+=v;
 $('loading-status').textContent=(bj?'北京中轴':'古罗马')+' · 已读取 '+((received+extra)/1e6).toFixed(1)+' MB'
}
function queuePaint(){if(paintTimer)return;paintTimer=setTimeout(()=>{paintTimer=0;paintStatus()},120)}
const delay=ms=>new Promise(done=>setTimeout(done,ms));
const script=TCGuard.load;
// Online packs are streamed with byte feedback and a stall watchdog (guard.fetchPart);
// file:// offline packages keep using plain script tags, which work without fetch().
async function chunkPart(path,size,lk){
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
async function chunks(id){
 const {parts:spec,gzip,bytes}=TC_INDEX.map[id];
 const pieces=[];parts.set(id,pieces);
 try{
  for(let i=0;i<spec.length;i++){
   const path=spec[i][0],size=spec[i][1],lk=id+'|'+i;
   try{await enqueue(()=>chunkPart(path,size,lk))}
   catch(err){live.delete(lk);if(stopped())throw Error('已停止');queuePaint();throw err}
   live.delete(lk);if(!pieces[i])throw Error('空资源 '+path);
   received+=size;paintStatus();
  }
  let blob=new Blob(pieces);pieces.length=0;
  const data=gzip?await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():await blob.arrayBuffer();
  if(data.byteLength!==bytes)throw Error('分包不完整 '+id);return data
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
const firstFrame=TCGuard.firstFrame,fail=e=>{dead=true;TCGuard.fail(e)};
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
window.TC={rich:isHd,complete,mobile,enableAudio,firstFrame,city,bj,quality,tier:selected,weak,fixed,choices,files,receive,toURL,register,fail,fallback,
 read:(path,near=false)=>{const id=(near?files.near:files.base)[key(path)];if(!id)throw Error('缺少模型 '+path);used.add(id);return reserve.has(id)?Promise.resolve(reserve.get(id)):get(id)},
 status:()=>({bytes:received,pending:pending.size})};
$('cinema-canvas').addEventListener('webglcontextlost',e=>{e.preventDefault();if(!window.TC.closing)fail(Error('图形上下文丢失'))});
window.addEventListener('pagehide',ev=>{if(!ev.persisted){for(const url of blobs.values())URL.revokeObjectURL(url);blobs.clear()}});

Promise.all(startGroups.filter(g=>g!==audioPack).map(register)).then(()=>script('shared/stage.js')).then(()=>{
 if(!window.__TWIN_CITIES__?.inspect)throw Error('三维内核未启动，请检查版本')
}).catch(fail)
})().catch(TCGuard.fail);