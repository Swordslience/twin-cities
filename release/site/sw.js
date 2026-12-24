// The build injects an immutable snapshot. Do not import an independently cached book.
const release=__RELEASE_SNAPSHOT__;
const root=self.registration.scope,store='twin17@'+root+'|objects';
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('message',e=>{
 if(e.data==='tc-version')e.ports[0]?.postMessage({id:release.id,root});
 if(e.data==='tc-claim')e.waitUntil(self.clients.claim())
});
self.addEventListener('fetch',e=>{
 const req=e.request;
 if(req.method!=='GET'||!req.url.startsWith(root))return;
 const rel=req.url.slice(root.length).split('?')[0].split('#')[0];
 const p=rel===''||rel.endsWith('/')?rel+'index.html':rel;
 if(!Object.prototype.hasOwnProperty.call(release.files,p))return;
 const [key,version]=release.files[p],asked=new URL(req.url).searchParams.get('v');
 // A page already open during an upgrade may ask for an earlier script.
 // Let its integrity check decide. Never substitute another build from the cache.
 const remote=()=>fetch(req,{cache:'no-store'});
 const hitKey=k=>caches.open(store).then(c=>c.match(root+'.cached/'+k)).catch(()=>null);
 const hit=()=>hitKey(key);
 if(asked&&asked!==version){
   // 老页面在换版瞬间请求旧脚本：若本地缓存里恰好有该精确哈希的对象就还给它（SRI 一致），否则联网。
   e.respondWith((async()=>{const exact=await hitKey(asked);return exact||remote()})());
   return;
 }
 // 在线导航/无版本参数的 HTML 一律先联网取最新页面（保证有缓存的用户打开书签也能拿到新版）；
 // 断网（离线教室）时才回退到「课前缓存」保存的完整副本。
 if(req.cache==='reload'||req.mode==='navigate'||req.destination==='document'||(p.endsWith('.html')&&!asked)){
   e.respondWith((async()=>{try{return await remote()}catch(err){const h=await hit();if(h)return h;throw err}})());
   return;
 }
 e.respondWith((async()=>{
   const h=await hit();
   if(h)return h;
   return remote()
 })());
});
