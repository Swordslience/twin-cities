// Inlined before the first external script. The atlas works without the 3D bundle.
(()=>{
 const $=id=>document.getElementById(id), overlay=$('loading-overlay');
 const city=document.body.dataset.chapter, q=new URLSearchParams(location.search);
 const atlas=new URL('../atlas/index.html',location.href);
 if(window.TCPhone&&city==='beijing'&&!q.get('shot')){
  overlay.style.backgroundImage="linear-gradient(#07191895,#061915cc),url('../atlas/view/fc_joint.webp')";
 }
 {
  const params=new URLSearchParams({city,shot:q.get('shot')||''}),asked=q.get('quality');
  if(['fast','ultra','baked','baked-hd'].includes(asked))params.set('quality',asked);
  atlas.search=params;
 }
 const link=document.createElement('a');
 link.className='reading';link.textContent='先看图览　↗';link.href=atlas;overlay.append(link);
 let timer,pulseAt=0,failed=false,ready=false;
 const liveAbort=new Set();
 function abortLive(){for(const c of liveAbort)try{c.abort()}catch{}liveAbort.clear()}
 const PULSE=900000;
 function pulse(){
   clearTimeout(timer);
   if(!failed&&!ready){pulseAt=Date.now();timer=setTimeout(()=>{
     // 后台标签/息屏时定时器会被大幅节流：回到前台后先重新计时，不把“被暂停”当成无响应。
     if(Date.now()-pulseAt-PULSE>12000||document.visibilityState==='hidden'){pulse();return}
     fail(Error('载入长时间无响应，请检查网络或离线包是否完整'))
   },PULSE)}
 }
 const observer=new MutationObserver(pulse);
 observer.observe($('loading-status'),{subtree:true,childList:true,characterData:true});
 function finish(){clearTimeout(timer);observer.disconnect()}
 function hold(){clearTimeout(timer);observer.disconnect()}
 function fail(reason){
   if(failed||window.TC?.closing||window.__TC_CHOOSE__)return;
   failed=true;finish();abortLive();console.error(reason);
   const box=document.createElement('section');box.id='startup-error';box.setAttribute('role','alert');
   box.style.cssText='position:fixed;inset:0;z-index:2147483647;display:grid;place-content:center;justify-items:center;text-align:center;background:#102c29f5;color:#fff;padding:20px;line-height:1.7;font:16px/1.7 system-ui;overflow-wrap:anywhere';
   const h=document.createElement('h2');h.textContent=ready?'三维画面已中断':'本章未能载入';
   const p=document.createElement('p');p.textContent=String(reason?.message||reason).slice(0,158);
   const help=document.createElement('p');help.textContent=location.protocol==='file:'?'请完整解压离线包，保留原有文件夹。':'请联网刷新，或回到章节目录重新缓存本档。';
   if(p.textContent.includes('图形上下文丢失'))help.textContent='显存或 C 盘剩余空间不足会导致中断。请先关闭其他三维页面/视频，并清理 C 盘至少数 GB 后再重新载入；也可直接切换图览。';
   const retry=document.createElement('button');retry.textContent='重新载入';retry.onclick=()=>location.reload();
   retry.style.cssText='padding:10px 20px;margin:16px;background:#e8d5a7;color:#182f2a;border:0;border-radius:6px;cursor:pointer';
   link.textContent='切换图览 ↗';
   const back=document.createElement('a');back.textContent='返回入口';back.href='../index.html';back.style.color='#fff';
   box.append(h,p,help,retry,link,back);overlay.replaceChildren(box);overlay.classList.remove('hidden');
   overlay.style.cssText='visibility:visible;opacity:1;pointer-events:auto;display:block;z-index:2147483647';
   retry.focus()
 }
 function firstFrame(){if(!failed){ready=true;finish();overlay.classList.add('hidden')}}
 addEventListener('error',e=>{if(!ready&&e instanceof ErrorEvent)fail(e.error||Error(e.message||'启动脚本执行失败'))});
 addEventListener('unhandledrejection',e=>{if(!ready)fail(e.reason||Error('启动任务中断'))});
 addEventListener('pagehide',finish,{once:true});
 const hashes=__SCRIPT_HASHES__;
 function load(path,deadline=120000){
  return new Promise((ok,no)=>{
   const t=document.createElement('script'),hash=hashes[path];
   const finish=bad=>{clearTimeout(timeout);t.onload=t.onerror=null;t.remove();
    if(bad)no(Error('文件缺失、超时或版本不一致 · '+path));else ok()};
   const timeout=setTimeout(()=>finish(true),deadline);
   t.onload=()=>finish(false);t.onerror=()=>finish(true);
   t.src='../'+path;
   if(hash&&location.protocol!=='file:'){
     t.src+='?v='+hash;
     t.integrity='sha256-'+btoa(hash.match(/../g).map(s=>String.fromCharCode(parseInt(s,16))).join(''))
   }
   document.head.appendChild(t)
  })
 }
 // 分包流式读取：只要还在持续收到字节就不超时；只有连续 45 秒没有新数据才中断并重试（最多 3 次）。
 // 每次尝试都从 0 字节重下（Cloudflare Pages 不支持断点续传），进度会回到该分包的起点。
 // 定时器被主线程长任务（模型解析/贴图解码）或后台标签节流拖晚时不算网络卡死，重新计时。
 function fetchPart(path,onBytes,stall=45000){
  return (async()=>{
   for(let n=0;;n++){
    if(failed)throw Error('已停止');
    const ctrl=new AbortController();liveAbort.add(ctrl);
    let stallTimer,armedAt=0,got=0;const bufs=[];
    const arm=()=>{clearTimeout(stallTimer);armedAt=Date.now();stallTimer=setTimeout(onStall,stall)};
    const onStall=()=>{
     const now=Date.now();
     if(document.visibilityState==='hidden'||now-armedAt>stall+5000){arm();return}
     try{ctrl.abort()}catch{}
    };
    try{
     arm();
     const resp=await fetch('../'+path,{signal:ctrl.signal});
     if(!resp.ok)throw Error('HTTP '+resp.status+' · '+path);
     const reader=resp.body&&resp.body.getReader?resp.body.getReader():null;
     if(reader){
      for(;;){const {done,value}=await reader.read();if(done)break;arm();bufs.push(value);got+=value.length;onBytes&&onBytes(got)}
     }else{
      const b=new Uint8Array(await resp.arrayBuffer());bufs.push(b);got=b.length;onBytes&&onBytes(got)
     }
     clearTimeout(stallTimer);liveAbort.delete(ctrl);
     const out=new Uint8Array(got);let off=0;for(const b of bufs)out.set(b,off),off+=b.length;
     return out
    }catch(e){
     clearTimeout(stallTimer);liveAbort.delete(ctrl);
     if(failed)throw Error('已停止');
     if(n>=7)throw Error('网络中断或超时（已重试 8 次） · '+path);
     onBytes&&onBytes(0);pulse();
     await new Promise(r=>setTimeout(r,Math.min(900*(n+1),6000)))
    }
   }
  })()
 }
 function execText(text){
  return new Promise((ok,no)=>{
   const url=URL.createObjectURL(new Blob([text],{type:'text/javascript'})),t=document.createElement('script');
   const done=bad=>{clearTimeout(timeout);t.onload=t.onerror=null;t.remove();URL.revokeObjectURL(url);bad?no(Error('资源执行失败')):ok()};
   const timeout=setTimeout(()=>done(true),20000);
   t.onload=()=>done(false);t.onerror=()=>done(true);t.src=url;document.head.appendChild(t)
  })
 }
 async function fetchCode(path,onBytes){
  const bytes=await fetchPart(path,onBytes);
  await execText(new TextDecoder().decode(bytes))
 }
 window.TCGuard={load,fail,firstFrame,link,hashes,hold,fetchPart,execText,fetchCode,get failed(){return failed}};
 pulse();
 (async()=>{
   await load('shared/index.js',40000);
   if(!window.TC_INDEX?.uploads)throw Error('章节清单损坏');
   await load('shared/boot.js',40000);
   if(!window.TC&&!TCGuard.booting&&!TCGuard.redirecting)throw Error('启动脚本未执行');
 })().catch(fail)
})();