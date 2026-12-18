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
 await go('fc_joint');await settle();const timeline=await page.evaluate(()=>window.samples);console.log(JSON.stringify(timeline.slice(-10)));const device=await page.evaluate(()=>{const gl=document.getElementById('cinema-canvas').getContext('webgl2'),e=gl.getExtension('WEBGL_debug_renderer_info');return [gl.getParameter(e.UNMASKED_RENDERER_WEBGL),TC.weak]});
 const trace={device,timeline,start:Date.now()-start,stat,errors};
 for(const id of ['fc_joint','sq_greathall','sq_monument','fc_taihe']){
  await page.evaluate(i=>window.__TWIN_CITIES__.selectShot(i,true),id);await settle();await snap(id);
  const st=await inspect();if(windowProfile())st.top=await page.evaluate(()=>window.__TWIN_CITIES__.profile?.());function windowProfile(){return !!process.env.PROFILE}
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
  const trials=[];for(let pass=0;pass<3;pass++){const sample=await page.evaluate(async()=>{
   const t=window.__TWIN_CITIES__,s=t.inspect(),[x,y,z]=s.cam,[a,b,c]=s.target;
   const dt=[],out=[];let n0=performance.now();
   for(let i=0;i<104;i++){
    const th=Math.sin(i*Math.PI/52)*.24,co=Math.cos(th),si=Math.sin(th);
    t.setCam([a+(x-a)*co+(z-c)*si,y,c-(x-a)*si+(z-c)*co],[a,b,c]);
    await new Promise(done=>requestAnimationFrame(done));
    const now=performance.now();if(i>=8)dt.push(now-n0);n0=now;
    
   }
   const drawn=t.inspect().drawn-s.drawn;t.setCam(s.cam,s.target);return {drawn,fps:+(dt.length*1000/dt.reduce((a,b)=>a+b,0)).toFixed(1),p95:+dt.sort((a,b)=>a-b)[Math.floor(dt.length*.95)].toFixed(1),out}
  });
  trials.push(sample)}
  const res={...trials.slice().sort((a,b)=>a.fps-b.fps)[1],trials};
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
  await settle();await pause(1000);const from=await inspect();await pause(1600);const to=await inspect();res.idle=to.drawn-from.drawn;
  delete st.sockets;delete st.models;stat[id]={st,...res};console.log(id,JSON.stringify(res));fs.writeFileSync(folder+'/perf.json',JSON.stringify(trace));
 }
}catch(e){console.log(e.message.slice(0,280));process.exitCode=1}finally{await browser.close()}

