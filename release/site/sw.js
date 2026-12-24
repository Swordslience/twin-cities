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
 const hit=()=>caches.open(store).then(c=>c.match(root+'.cached/'+key)).catch(()=>null);
 if(asked&&asked!==version){e.respondWith(remote());return}
 // Reload normally goes to the network so an online refresh can pick up a new build;
 // if the network is unavailable (offline classroom), fall back to the complete cached copy.
 if(req.cache==='reload'){e.respondWith((async()=>{try{return await remote()}catch(err){const h=await hit();if(h)return h;throw err}})());return}
 e.respondWith((async()=>{
   const h=await hit();
   if(h)return h;
   return remote()
 })());
});
