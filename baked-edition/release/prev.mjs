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
try{
 const cdp=await ct.newCDPSession(page);
 await page.addInitScript(()=>{
 Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>4,configurable:true});
 window.samples=[];let t=performance.now();setInterval(()=>{if(window.samples.length>150)return;let s=document.getElementById('loading-status')?.textContent;if(s!==window.samples.at(-1)?.[1])window.samples.push([Math.round(performance.now()-t),s])},80)
 });
 const file=fs.readdirSync(site).find(f=>f.endsWith('.html'));
 await page.goto(pathUrl+encodeURIComponent(file)+'?quality='+tier+'&shot=fc_taihe&height=original');await page.waitForSelector('#loading-overlay.hidden',{state:'attached',timeout:140000});
 const base=JSON.parse(fs.readFileSync(path.join(path.dirname(folder),'pc-'+tier,'perf.json')));
 const trace={stat,errors};console.log('initial',Date.now()-start);
 for(const id of ['sq_greathall','sq_monument']){
  await page.evaluate(async ([id,s])=>{const t=window.__TWIN_CITIES__;t.selectShot(id,true);await t.getSquareReady();t.setCam(s.cam,s.target);for(let i=0;i<20;i++)await new Promise(requestAnimationFrame)},[id,base.stat[id].st]);
  await pause(1100);await snap(id);
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
  const trials=[];for(let pass=0;pass<3;pass++){const sample=await page.evaluate(async s0=>{
   window.base=s0;const t=window.__TWIN_CITIES__,s=window.base,[x,y,z]=s.cam,[a,b,c]=s.target;
   const dt=[],out=[];let n0=performance.now();
   for(let i=0;i<104;i++){
    const th=Math.sin(i*Math.PI/52)*.24,co=Math.cos(th),si=Math.sin(th);
    t.setCam([a+(x-a)*co+(z-c)*si,y,c-(x-a)*si+(z-c)*co],[a,b,c]);
    await new Promise(done=>requestAnimationFrame(done));
    const now=performance.now();if(i>=8)dt.push(now-n0);n0=now;
    
   }
   t.setCam(s.cam,s.target);return {fps:+(dt.length*1000/dt.reduce((a,b)=>a+b,0)).toFixed(1),p95:+dt.sort((a,b)=>a-b)[Math.floor(dt.length*.95)].toFixed(1),out}
  },base.stat[id].st);
  trials.push(sample)}
  const res={...trials.slice().sort((a,b)=>a.fps-b.fps)[1],trials};
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});stat[id]=res;console.log(id,res.fps,res.p95);fs.writeFileSync(folder+'/prev.json',JSON.stringify(trace))
 }
}catch(e){console.log(e.message.slice(0,255));process.exitCode=1}finally{await browser.close()}
