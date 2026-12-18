import {chromium} from 'playwright-core';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
const [site,folder]=process.argv.slice(2);
fs.mkdirSync(folder,{recursive:true});
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--disable-background-networking','--no-first-run','--disable-sync']});
const ct=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:667,height:375},screen:{width:667,height:375},deviceScaleFactor:2,offline:true});
const p=await ct.newPage(),errors=[];
p.on('pageerror',e=>errors.push(e.message));
await p.addInitScript(()=>Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>4,configurable:true}));
try{
 const cd=await ct.newCDPSession(p),start=Date.now();
 await p.goto(pathToFileURL(path.join(site,'beijing/index.html')).href+'?quality=auto');
 if(await p.locator('#phone-skip').count())await p.tap('#phone-skip');
 await p.waitForSelector('#loading-overlay.hidden',{state:'attached',timeout:120000});
 const data={load:Date.now()-start,errors,views:{}};
 console.log('opened',data.load);
 for(const id of ['fc_joint','sq_greathall','sq_monument']){
  await p.evaluate(id=>window.__TWIN_CITIES__.selectShot(id,false,true),id);
  await p.waitForTimeout(1500);
  await p.screenshot({path:folder+'/'+id+'.jpg',scale:'css'});
  const st=await p.evaluate(()=>{const t=window.__TWIN_CITIES__,s=t.inspect();return {quality:t.tier,width:s.width,height:s.height,bytes:s.network.bytes,gl:s.gl,triangles:s.render.triangles,simultaneous:s.simultaneous}});
  await cd.send('Emulation.setCPUThrottlingRate',{rate:4});
  const r=await p.evaluate(async()=>{
   const t=window.__TWIN_CITIES__,s=t.inspect(),[x,y,z]=s.cam,[a,b,c]=s.target,ms=[];
   let stamp=performance.now();
   for(let i=0;i<104;i++){
    const th=Math.sin(i*Math.PI/52)*.24,co=Math.cos(th),si=Math.sin(th);
    t.setCam([a+(x-a)*co+(z-c)*si,y,c-(x-a)*si+(z-c)*co],[a,b,c]);
    await new Promise(requestAnimationFrame);
    const now=performance.now();if(i>=8)ms.push(now-stamp);stamp=now
   }
   return {fps:+(ms.length*1000/ms.reduce((a,b)=>a+b,0)).toFixed(1),p95:+ms.sort((a,b)=>a-b)[91].toFixed(1),drawn:t.inspect().drawn-s.drawn}
  });
  await cd.send('Emulation.setCPUThrottlingRate',{rate:1});
  data.views[id]={...st,...r};console.log(id,JSON.stringify(data.views[id]));
  fs.writeFileSync(folder+'/bench.json',JSON.stringify(data,null,2))
 }
}finally{await browser.close()}
