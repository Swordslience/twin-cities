import {chromium} from 'playwright-core';import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';
const [site,folder,city='beijing',tier='fast',shots='fc_square,sq_greathall,sq_monument,fc_taihe,sq_memorial',px='1440']=process.argv.slice(2);
const start=Date.now();const w=Number(px),h=Math.round(w*9/16);
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--disable-background-networking','--no-first-run','--disable-sync']});
const ct=await browser.newContext({viewport:{width:w,height:h}});const page=await ct.newPage();
const pathUrl=site.startsWith('http')?site:pathToFileURL(site+'/').href;
fs.mkdirSync(folder,{recursive:true});let errors=[],warn=0;const stat={};
page.on('pageerror',e=>{console.log('pageerror',e.stack?.slice(0,490));errors.push(e.message)});
page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,450));if(['error','warning'].includes(m.type())&&warn++<9)console.log(m.type(),m.text().slice(0,455))});
page.on('requestfailed',r=>{if(!r.url().startsWith('blob'))console.log('failed',r.url().slice(-105))});
const snap=id=>page.screenshot({path:folder+'/'+id+'.jpg',type:'jpeg',quality:91});
const inspect=()=>page.evaluate(()=>window.__TWIN_CITIES__?.inspect());
async function go(id){await page.goto(pathUrl+city+'/index.html?quality='+tier+'&shot='+id);
 await page.waitForFunction(()=>window.__TWIN_CITIES__?.inspect().ready||document.querySelector('#loading-overlay button'),null,{timeout:110000});
 if(!await inspect())throw Error('load failed');
 await page.waitForSelector('#loading-overlay.hidden',{state:'attached',timeout:5000});console.log('opened',id,Date.now()-start,JSON.stringify(await inspect()).slice(0,510))}
const pause=t=>page.waitForTimeout(t);
async function settle(){await pause(470);await page.waitForFunction(()=>{const s=window.__TWIN_CITIES__.inspect();return !s.stream.queued&&!s.stream.pending&&!s.network.pending&&!s.motion},null,{timeout:105000});await pause(230)}
const fixtures=JSON.parse(fs.readFileSync('fixtures.json'));const cases=Object.entries(fixtures[tier]).sort(([,a],[,b])=>a.shot.localeCompare(b.shot)||a.cam[2]-b.cam[2]);const missing=[];
try{
 await go('fc_joint');await settle();let first=await inspect();
 const exact=fixtures.points.filter(({name,world_xyz:v})=>first.sockets[name]&&v.every((t,i)=>Math.abs(t-first.sockets[name][i])<.002)).length;
 console.log('sockets',exact,first.render.triangles,first.render.calls);
 await page.evaluate(()=>{document.body.classList.add('view-only');const d=document.querySelector('.square-caption');if(d)d.style.display='none'});
 await snap('joint');
 let prev='';
 for(const [id,r] of cases){
 const delta=prev!==r.shot;prev=r.shot;
 await page.evaluate(async r=>{
  const t=window.__TWIN_CITIES__;if(t.inspect().shot!==r.shot)t.selectShot(r.shot,true);t.setPins(false);
  t.setMood(r.mood);t.setCam(r.cam,r.target);await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(ok))))
 },r);
 const image=['61','65','F2','F1','PB','40','MS','90','06','03','04','67','73','NR','99','15','02','LE','97','66','70','60','57'].includes(id);
 if(delta||image||(await inspect()).stream.queued)await settle();
 else await pause(123);
 const s=await inspect();
 if(image)await snap(id);
 const ok=s.gl===0&&s.simultaneous&&s.roots.length===1&&s.ready&&s.render.triangles>0&&!s.stream.errors.length&&s.shot===r.shot&&s.cam.every((n,i)=>Math.abs(n-r.cam[i])<.01);
 if(!ok)missing.push(id);
 delete s.models;delete s.sockets;stat[id]=s;
 console.log(id,ok,s.render.triangles,s.render.calls,s.stream.near.join('/'),s.stream.errors.join('/').slice(0,160));
 }
 fs.writeFileSync(folder+'/matrix.json',JSON.stringify({first,exact,errors,missing,stat}));console.log('finished',Object.keys(stat).length,missing,errors.length);
}catch(e){console.log('failed',e.message,await inspect().then(s=>s?.stream));await snap('error');process.exitCode=1}finally{await browser.close()}

