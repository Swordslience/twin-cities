(()=>{
'use strict';
const $=i=>document.getElementById(i),param=new URLSearchParams(location.search),file=location.protocol==='file:',root=new URL('./',location.href).href;
const scope='twin17@'+root,local=scope+'|objects',ledger=scope+'|sets',dial=$('storage'),tiers=['fast','ultra','baked','baked-hd'],labels={fast:'手机',ultra:'最高画质',baked:'贴图模式','baked-hd':'贴图模式（高清版）'};
let readySet=new Set(),running=false,generation=0,controller,stopRequested=false,paintTimer=0;const partial=new Map();
const hash=p=>p==='book.js'?BOOK.id:BOOK.files[p][1],size=p=>p==='book.js'?0:BOOK.files[p][0],key=p=>root+'.cached/'+hash(p),idx=k=>root+'.sets/'+k;
const hasHd=!!BOOK.editions['beijing-baked-hd'];
const bakedKey=window.TCDesktopBaked&&hasHd?'beijing-baked-hd':'beijing-baked';
const sizeOf=id=>Object.values(BOOK.editions[id]||[]).flat().reduce((n,p)=>n+size(p),0);
const edition=()=>{const city=$('city').value,tier=$('tier').value;return city==='beijing'&&(tier==='baked'||tier==='baked-hd')?'beijing-'+tier:city+'-'+tier};
const mb=n=>(n/1e6).toFixed(1)+' MB';
$('city').value=param.get('city')==='rome'?'rome':'beijing';
$('tier').value=$('city').value==='beijing'?(window.TCDesktopBaked&&hasHd?'baked-hd':'baked'):'ultra';
function syncTier(){
 const isRome=$('city').value==='rome',noHd=!isRome&&!hasHd;
 for(const v of ['baked','baked-hd']){const opt=$('tier').querySelector('option[value="'+v+'"]');if(opt){const off=isRome||(v==='baked-hd'&&noHd);opt.disabled=off;opt.hidden=off;if(v==='baked-hd')opt.textContent=(window.TCPhone||/iPhone|iPod|Android/i.test(navigator.userAgent))?'贴图模式（高清版 · 手机进阶 · 自动省显存）':'贴图模式（高清版 · 电脑 / 核显笔记本 · 原尺寸浮雕）'}}
 if(isRome&&['baked','baked-hd'].includes($('tier').value))$('tier').value='ultra';
 if(!isRome&&!['ultra','baked','baked-hd','fast'].includes($('tier').value))$('tier').value=(window.TCDesktopBaked&&hasHd)?'baked-hd':'baked';
 if(!isRome&&$('tier').value==='baked-hd'&&noHd)$('tier').value='baked';
}
function showVersion(){
 const el=$('ver');if(!el)return;
 const isRome=$('city').value==='rome';
 const hw=file?'本机直开版':isRome?'桌面端 / 手机：古罗马篇可选「最高画质」或「手机」':(window.TCPhone?'手机：请选「手机」档；完整宫城会超出手机内存，不建议在手机上选':'电脑 / 核显笔记本：'+(window.TCDesktopBaked?'默认贴图模式（高清版），也可在选档页切换':'可在选档页选「贴图模式（高清版）」'));
 el.textContent='版本 R32.9　·　资源清单 '+BOOK.id.slice(0,8)+'　·　'+hw;
}
syncTier();showVersion();
// Entry pages no longer carry a quality preset: every chapter asks the visitor to pick a tier on arrival.
function link(){
 for(const city of ['beijing','rome']){
 const a=city==='beijing'?'pan':'arena';
 $(city).href=city+'/index.html';
 $(a).href=city+'/index.html?shot='+(city==='beijing'?'fc_joint':'rm_colosseum');
 $(city).parentNode.querySelector('a[href^="atlas"]').href='atlas/index.html?city='+city;
 }
 const summary=Array.from(readySet,k=>{const city=k.startsWith('beijing')?'北京':'古罗马',t=k.replace(/^(beijing|rome)-/,'');return city+' · '+(labels[t]||t)}).join('、');
 const base=hasHd?`电脑和核显笔记本可选「贴图模式（高清版）」（约 ${mb(sizeOf('beijing-baked-hd'))}），手机选「手机」档（约 ${mb(sizeOf('beijing-fast'))}）`:`贴图模式约 ${mb(sizeOf('beijing-baked'))}`;
 const fallbackNote=$('city').value==='rome'?`古罗马篇可选「最高画质」（约 ${mb(sizeOf('rome-ultra'))}）或「手机」（约 ${mb(sizeOf('rome-fast'))}）；建议先用右上角「课前缓存」整档下载。`:`${base}，最高画质约 ${mb(sizeOf('beijing-ultra'))}。建议先用右上角「课前缓存」整档下载。`;
 $('note').textContent=file?'本机离线版　·　解压后可直接使用。进入章节后自己选一档画质，手机选「手机」、老电脑选「贴图模式」，图览无需 3D 显卡。':summary?'已缓存　·　'+summary+'。进入章节后仍可自选画质；断网时请选已缓存的档位。':fallbackNote;
}
link();
const enabled=!file&&window.isSecureContext&&'caches' in window&&'serviceWorker' in navigator;
// Check the live controller, not just navigator.serviceWorker.ready (may be an ancestor).
const swURL=root+'sw.js';
async function matches(){
 const sw=navigator.serviceWorker.controller;
 if(!sw||sw.scriptURL.split('?')[0]!==swURL)return false;
 return new Promise(resolve=>{
   const channel=new MessageChannel();
   const stop=value=>{clearTimeout(timer);channel.port1.close();resolve(value)};
   const timer=setTimeout(()=>stop(false),1800);
   channel.port1.onmessage=e=>stop(e.data?.id===BOOK.id&&e.data?.root===root);
   try{sw.postMessage('tc-version',[channel.port2])}catch{stop(false)}
 })
}
const ctrl=enabled&&navigator.serviceWorker.controller;
const ctrlBase=ctrl?ctrl.scriptURL.split('?')[0].replace(/\/[^/]*$/,''):'';
// 嵌套在更大的站点（例如 /history/）下时，父级 SW 仍算“祖先”而不是外来冲突：
// 照常注册本目录 ./sw.js，由本 SW 的 clients.claim() 接管本目录页面。
const foreign=!!(ctrl&&ctrl.scriptURL.split('?')[0]!==swURL&&!(swURL.startsWith(ctrlBase+'/')));
let registrationPromise=null;
function ensureRegistration(){
 if(!enabled||foreign)return Promise.resolve(null);
 if(registrationPromise)return registrationPromise;
 registrationPromise=navigator.serviceWorker.register('./sw.js?v='+encodeURIComponent(BOOK.release),{scope:'./',updateViaCache:'none'}).then(r=>{try{r.update&&r.update().catch(()=>{})}catch{}return r}).catch(()=>{registrationPromise=null;return null});
 return registrationPromise
}
const registration=ensureRegistration();
// 强制刷新（Ctrl+F5）会让当前页面绕过 SW，controller 为空但注册仍处于 active；
// 主动让已激活的 SW 执行 clients.claim()，避免页面永远等不到 controller。
function claimControl(reg){
 const sw=reg&&reg.active;
 if(sw){try{sw.postMessage('tc-claim')}catch{}}
}
registration.then(r=>{if(r&&!foreign)claimControl(r)}).catch(()=>{});
async function connected(){
 if(!enabled||foreign)return false;
 if(await matches())return true;
 const reg=await Promise.race([ensureRegistration(),new Promise(ok=>setTimeout(()=>ok(null),3500))]);
 claimControl(reg);
 for(let i=0;i<18;i++){
   if(await matches())return true;
   if(i%2===0)claimControl(reg);
   await new Promise(ok=>setTimeout(ok,150))
 }
 return false
}
if(enabled)navigator.serviceWorker.addEventListener('controllerchange',async()=>{
 if(await matches()){sessionStorage.removeItem('tc-sw-reload');update().catch(()=>{});return}
 // 旧版 SW 刚被新版接管时自动刷新一次，避免页面停留在旧清单。
 if(!sessionStorage.getItem('tc-sw-reload')){sessionStorage.setItem('tc-sw-reload','1');location.reload();return}
 readySet.clear();link();controller?.abort();
 $('note').textContent='缓存服务已变更。请刷新目录并重新检查课前缓存。';
 $('open').hidden=true;$('save').hidden=true
});
async function existing(){
 if(!(await caches.has(local)))return new Set();
 const cc=await caches.open(local);return new Set((await cc.keys()).map(r=>r.url))
}
async function update(){
 if(!enabled)return;if(!await matches()){readySet.clear();link();return}const hits=await existing();
 if(!(await caches.has(ledger))){readySet.clear();link();return}
 const c=await caches.open(ledger);readySet.clear();
 // R29.2: 均衡档暂时下线，顺手移除旧版本留下的均衡档缓存账本，避免被误认为仍在站内提供。
 for(const old of ['beijing-balanced','rome-balanced'])await c.delete(idx(old));
 for(const [id,obj] of Object.entries(BOOK.editions))if(await c.match(idx(id))&&[...Object.values(obj).flat(),'book.js'].every(p=>hits.has(key(p))))readySet.add(id);
 link()
}
update().catch(()=>{});
function busy(b){running=b;for(const id of ['city','tier','clear','clearall','close'])$(id).disabled=b;$('save').textContent=b?'停止缓存':'一键缓存'}
function paint(groups,hits){
 let total=0,loaded=0;$('packages').replaceChildren();
 for(const [label,paths] of Object.entries(groups)){
 const bytes=paths.reduce((n,p)=>n+size(p),0);
 let done=0;for(const p of paths)done+=hits.has(key(p))?size(p):Math.min(partial.get(p)||0,size(p));
 total+=bytes;loaded+=done;const row=document.createElement('div');row.innerHTML='<span>'+label+'</span><small>'+(file?'本机':done>=bytes?'已齐备':done>0?mb(done)+'（缺 '+Math.max(1,Math.ceil((bytes-done)/1024))+' KB）':'待缓存')+'　/　'+mb(bytes)+'</small>';$('packages').append(row)
 }
 $('status').textContent=file?'本机资源合计 '+mb(total):mb(loaded)+' / '+mb(total)+'　'+Math.floor(100*loaded/total)+'%';$('storage').querySelector('progress').value=file?1:loaded/total
}
function schedulePaint(groups,hits){
 if(paintTimer)return;
 paintTimer=setTimeout(()=>{paintTimer=0;paint(groups,hits)},120)
}
async function menu(){
 const seq=++generation,id=edition(),groups=BOOK.editions[id];
 $('notice').textContent=file?'此为本机直开版，资源随文件提供。保留整个目录即可断网使用。':enabled?'先下载所选章节。断网后用同一浏览器打开目录，选择已缓存的画质。相同资源只下载一次。':'浏览器缓存需要 HTTPS 或 localhost。也可解压独立离线包在本机使用。';
 $('save').hidden=$('clear').hidden=$('clearall').hidden=!enabled;$('open').hidden=true;$('open').href=$('city').value+'/index.html?quality='+$('tier').value;
 let hits=new Set();
 try{if(enabled){await update();hits=await existing()}}catch{$('notice').textContent='浏览器无法使用缓存，请改用离线包。';$('save').hidden=$('clear').hidden=$('clearall').hidden=true}
 if(seq!==generation)return;
 if(foreign){
  $('notice').textContent='检测到其他缓存服务。本页已暂停课前缓存，请使用独立站点或本机离线包。';
  $('save').hidden=$('clear').hidden=$('clearall').hidden=true
 }
 paint(groups,hits);$('open').hidden=!file&&!readySet.has(id);
 if(readySet.has(id))$('save').hidden=true
}
const preview=()=>{showVersion();return menu().catch(e=>$('status').textContent=e.message)};
$('city').onchange=()=>{syncTier();preview()};$('tier').onchange=preview;
$('cache').onclick=()=>{const asked=param.get('tier');if(tiers.includes(asked)&&!($('city').value==='rome'&&asked.startsWith('baked'))&&!(asked==='baked-hd'&&!hasHd))$('tier').value=asked;dial.showModal();preview()};
$('close').onclick=()=>dial.close();dial.oncancel=e=>{if(running)e.preventDefault()};
async function remove(){
 const id=edition();if(!confirm('清除本章此档缓存？其他已缓存档位共用的内容会保留。'))return;
 busy(true);$('save').disabled=true;
 try{
 const c=await caches.open(ledger),data=await caches.open(local);
 await c.delete(idx(id));const keep=new Set();
 // 账本/对象损坏或 C 盘写满时，不能因为某条记录读不出来就中止清理。
 for(const r of await c.keys()){
  const resp=await c.match(r);if(!resp){await c.delete(r);continue}
  try{for(const url of await resp.json())keep.add(url)}catch{await c.delete(r)}
 }
 let left=0;
 for(const r of await data.keys())if(!keep.has(r.url)){try{if(!await data.delete(r))left++}catch(_){left++}}
 if(left)throw Error('有 '+left+' 个缓存文件未能删除。请关闭其他打开本页的标签页；若 C 盘空间不足请先清理磁盘后重启浏览器再试。');
 await update();await menu();
 $('status').textContent='已清除「'+(labels[$('tier').value]||id)+'」缓存。';
 }catch(e){$('status').textContent='清除失败：'+(e.message||e)}finally{busy(false);$('save').disabled=false}
}
async function clearAll(){
 if(!confirm('清除本机保存的全部双城纪缓存（北京/古罗马所有档位）？清除后需重新联网下载才能离线使用。'))return;
 busy(true);$('save').disabled=true;
 try{
  const names=(await caches.keys()).filter(n=>n.startsWith('twin17@'));
  for(const n of names){
   let ok=false;
   try{ok=await caches.delete(n)}catch(_){}
   if(!ok){
    try{
     const c=await caches.open(n),keys=await c.keys();
     for(const r of keys){try{await c.delete(r)}catch(_){}}
     await caches.delete(n);
    }catch(_){}
   }
  }
  // 先校验确实删干净，再进入下一步；否则明确报错，绝不假装清理成功。
  const remain=(await caches.keys()).filter(n=>n.startsWith('twin17@'));
  if(remain.length)throw Error('仍有 '+remain.length+' 个缓存库未能删除。请关闭其他打开本页的标签页；C 盘空间不足时请先清理磁盘并重启浏览器再试。');
  try{for(const r of await navigator.serviceWorker.getRegistrations())if(r.scope===root||r.scope.startsWith(root))await r.unregister()}catch(_){}
  readySet.clear();partial.clear();
  await menu();
  $('status').textContent='已清除全部双城纪缓存（'+names.length+' 个缓存库，0 MB 残留）。';
 }catch(e){$('status').textContent='清除失败：'+(e.message||e)}finally{busy(false);$('save').disabled=false}
}
$('clear').onclick=remove;$('clearall').onclick=clearAll;
async function download(p,c,signal,onBytes){
 for(let n=0;;n++){
 if(signal.aborted)throw Error('已停止');
 const ctrl=new AbortController(),abort=()=>ctrl.abort();signal.addEventListener('abort',abort,{once:true});
 // 45 秒收不到任何字节才算卡住：中断重试；只要字节在流动就不会被总时长掐断。
 let stall=0,armedAt=0;const arm=()=>{clearTimeout(stall);armedAt=Date.now();stall=setTimeout(onStall,45000)};
 const onStall=()=>{const now=Date.now();if(document.visibilityState==='hidden'||now-armedAt>50000){arm();return}abort()};
 try{
  arm();
  const resp=await fetch(root+p,{cache:'reload',signal:ctrl.signal});
  if(!resp.ok)throw Error('下载失败 '+p);
  let buf;
  if(resp.body&&resp.body.getReader){
   const reader=resp.body.getReader(),pieces=[];let got=0;
   for(;;){const {done,value}=await reader.read();if(done)break;arm();pieces.push(value);got+=value.length;onBytes&&onBytes(got)}
   buf=new Uint8Array(got);let off=0;for(const b of pieces){buf.set(b,off);off+=b.length}
  }else{
   const ab=await resp.arrayBuffer();buf=ab;onBytes&&onBytes(ab.byteLength)
  }
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),b=>b.toString(16).padStart(2,'0')).join('');
  if(p==='book.js'?new TextDecoder().decode(buf)!=='self.BOOK='+JSON.stringify(BOOK)+';':digest!==hash(p))throw Error('文件校验失败 '+p);
  const type=p.endsWith('.html')||p.endsWith('.htm')?'text/html':p.endsWith('.js')?'text/javascript':p.endsWith('.mjs')?'text/javascript':p.endsWith('.css')?'text/css':p.endsWith('.webp')?'image/webp':p.endsWith('.png')?'image/png':p.endsWith('.jpg')||p.endsWith('.jpeg')?'image/jpeg':p.endsWith('.json')?'application/json':p.endsWith('.wasm')?'application/wasm':p.endsWith('.bin')?'application/octet-stream':'application/octet-stream';
  const charset=/^(text\/|application\/json)/.test(type)?'; charset=utf-8':'';
  await c.put(key(p),new Response(buf,{headers:{'Content-Type':type+charset}}));return
 }catch(e){onBytes&&onBytes(0);if(signal.aborted)throw Error('已停止');if(e.name==='QuotaExceededError')throw Error('本机空间不足（C 盘可能已满）');if(n>=7)throw Error(/^(文件校验失败|下载失败)/.test(e.message||'')?e.message:'网络中断或超时 · '+p);await new Promise(r=>setTimeout(r,Math.min(800*(n+1),5000)))}
 finally{clearTimeout(stall);signal.removeEventListener('abort',abort)}
 }
}
$('save').onclick=async()=>{
 if(running){stopRequested=true;controller?.abort();return}
 busy(true);stopRequested=false;controller=new AbortController();partial.clear();const id=edition(),groups=BOOK.editions[id];let warn='';
 try{
 ++generation;
 if(foreign)throw Error('本页受其他缓存服务控制，请使用独立路径或离线包。');
 if(!await connected())throw Error('离线服务未就绪，请连接网络并刷新。');
 const hits=await existing(),paths=[...Object.values(groups).flat(),'book.js'],todo=paths.filter(p=>!hits.has(key(p))),cc=await caches.open(local),inc=await caches.open(ledger);
 await inc.put(idx(id),new Response(JSON.stringify(paths.map(key))));
 $('notice').textContent='正在缓存所选档位（共 '+mb(paths.reduce((n,p)=>n+size(p),0))+'）。保持本页开启；可随时点「停止缓存」。';
 let failed=null;
 async function worker(){
  while(todo.length&&!controller.signal.aborted&&!failed){
   const p=todo.shift();
   try{
    await download(p,cc,controller.signal,got=>{if(got)partial.set(p,got);else partial.delete(p);schedulePaint(groups,hits)});
    partial.delete(p);hits.add(key(p));paint(groups,hits)
   }catch(e){
    partial.delete(p);
    if(!controller.signal.aborted&&!failed)failed=e;
    if(failed){try{controller.abort()}catch{}}else if(!stopRequested){/* 外部中止（服务变更） */}
    paint(groups,hits);throw e
   }
  }
 }
 const jobs=await Promise.allSettled([worker(),worker(),worker(),worker()]);
 if(stopRequested)throw Error('已停止');
 if(failed)throw failed;
 if(controller.signal.aborted)throw Error('已停止');
 if(!await matches())throw Error('缓存版本变化，请刷新目录。');
 const confirmed=await existing();
 if(!paths.every(p=>confirmed.has(key(p))))throw Error('仍有未完成资源');
 }catch(e){
  partial.clear();
  warn=stopRequested?'已停止，已完成的资源会保留。':(e.name==='QuotaExceededError'||/空间不足|QuotaExceeded/.test(e.message||''))?'本机/C 盘空间不足，请清理磁盘或清除其他档位后再试。':e.message==='已停止'?'已停止，已完成的资源会保留。':'缓存未完成，可重试。'+e.message
 }
 finally{
 busy(false);
 try{await update();await menu()}catch{warn='浏览器缓存不可用'}
 if(!warn&&!readySet.has(id))warn='缓存未完成，请刷新重试。';
 $('notice').textContent=warn||'本章已准备好。现在可以断网，使用同一浏览器上课。'
 }
};
if(param.has('cache'))$('cache').click();
})();
