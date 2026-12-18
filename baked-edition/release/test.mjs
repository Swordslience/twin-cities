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
 await go(shots==='all'?(city==='beijing'?'fc_joint':'rm_panorama'):shots.split(',')[0]);await settle();
 await snap('start');
 const at=await inspect();if(at.city==='beijing')console.log('sq',JSON.stringify(await page.evaluate(()=>window.__TWIN_CITIES__.getSquareReady())).slice(-175));
 const ids=shots==='all'?(await page.evaluate(()=>window.__TWIN_CITIES__.list.map(a=>a.id))):shots.split(',');
 for(const [idx,id] of ids.entries()){
  if(city==='rome'&&idx)await go(id);
  else if(idx)await page.evaluate(i=>window.__TWIN_CITIES__.selectShot(i,true),id);
  await page.evaluate(()=>{document.body.classList.add('view-only');if(document.querySelector('.square-caption'))document.querySelector('.square-caption').style.display='none';window.__TWIN_CITIES__.setPins(false)});
  await settle();let st=await inspect();
  stat[id]=st;console.log(id,st.render.triangles,st.render.calls,st.network.bytes,st.stream.near.join('/'));await snap(id);
 }
 await page.evaluate(()=>document.body.classList.remove('view-only'));
 await page.click('#show-views');await pause(160);await snap('list');
 await page.keyboard.press('Escape');
 await pause(1230);const a=await inspect();await pause(1300);const b=await inspect();
 console.log('idle',b.drawn-a.drawn,'errors',errors.length);
 fs.writeFileSync(folder+'/result.json',JSON.stringify({stat,errors,idle:b.drawn-a.drawn}));if(errors.length)process.exitCode=2
}catch(e){console.error('fail',e.message.slice(0,400),await page.evaluate(()=>document.querySelector('#loading-status')?.innerText));await snap('error');process.exitCode=1}
finally{await browser.close()}

