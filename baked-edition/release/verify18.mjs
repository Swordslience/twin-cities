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
async function go(id){await page.goto(shots==='entry'?pathUrl+'index.html':pathUrl+city+'/index.html?quality='+tier+'&shot='+id);
 await page.waitForFunction(()=>window.__TWIN_CITIES__?.inspect().ready||document.querySelector('#loading-overlay button'),null,{timeout:210000});
 if(!await inspect())throw Error('load failed');
 if(await page.evaluate(()=>window.TC.quality)!==tier)throw Error('wrong quality');
 await page.waitForSelector('#loading-overlay.hidden',{state:'attached',timeout:60000});console.log('opened',id,Date.now()-start,JSON.stringify(await inspect()).slice(0,510))}
const pause=t=>page.waitForTimeout(t);
async function settle(){await pause(470);await page.waitForFunction(()=>{const s=window.__TWIN_CITIES__.inspect();return !s.stream.queued&&!s.stream.pending&&!s.network.pending&&!s.motion},null,{timeout:105000});await pause(230)}

try{
await go('fc_joint');await settle();
const at=await inspect();console.log('initial',at.render,at.network);
await page.evaluate(()=>{document.body.classList.add('view-only');window.__TWIN_CITIES__.setPins(false)});
for(const [key,shot,x,y,z,ty,tz] of [
 ['全景','fc_joint'],['正面','sq_monument',0,22,1480,22,1503],['背面','sq_monument',0,22,1532,22,1509],
 ['大会堂','sq_greathall'],['太和殿','fc_taihe'],['碑文近景','sq_monument',0,20,1516,20,1509]]){
 await page.evaluate(([id,x,y,z,ty,tz])=>{const t=window.__TWIN_CITIES__;t.selectShot(id,false,true);if(z)t.setCam([x,y,z],[0,ty,tz]);t.setPins(false)},[shot,x,y,z,ty,tz]);
 await settle();
 const st=await inspect();console.log(key,st.render.triangles,st.gl,st.network.bytes);await snap(key);
 if(tier==='balanced'&&['全景','大会堂','太和殿'].includes(key))await snap(shot);
 stat[key]=st;
 if(st.gl||!st.simultaneous||st.stream.errors.length||st.network.bytes!==at.network.bytes)throw Error('scene check');
}
const trace=await page.evaluate(async()=>{
 const t=window.__TWIN_CITIES__,a=[];
 for(let i=0;i<20;i++){
 const angle=Math.PI*i/10;t.setCam([39*Math.sin(angle),22,1506-39*Math.cos(angle)],[0,21,1506]);
 await new Promise(requestAnimationFrame);let s=t.inspect();a.push([s.render.triangles,s.gl,s.network.bytes,s.width,s.height])
 }return a
});
if(errors.length||trace.some(([tri,gl,bytes,width,height])=>!tri||gl||bytes!==at.network.bytes||width!==at.width||height!==at.height))throw Error('motion or console');
fs.writeFileSync(folder+'/results.json',JSON.stringify({tier,entry:shots==='entry'?'standalone':'chapter',stat,errors,trace}));
console.log('done',trace.length,errors.length)
}catch(e){console.log(e.stack?.slice(0,280),await page.locator('body').innerText().then(t=>t.slice(0,144)));process.exitCode=1}finally{await browser.close()}
