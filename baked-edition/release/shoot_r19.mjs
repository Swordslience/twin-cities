import {chromium} from 'playwright-core';import fs from 'node:fs';
const [base,folder,tier='ultra',tag='r19']=process.argv.slice(2);
const w=1440,h=810;
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--disable-background-networking','--no-first-run','--disable-sync']});
const ct=await browser.newContext({viewport:{width:w,height:h}});const page=await ct.newPage();
fs.mkdirSync(folder,{recursive:true});
let errors=[],reqs=[];
page.on('pageerror',e=>{console.log('pageerror',e.message);errors.push(e.message)});
page.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,300));console.log('console.error',m.text().slice(0,300))}});
page.on('response',r=>{const u=r.url();if(/chiwen|jialiang|packs\//.test(u))reqs.push([r.status(),u.split('/').slice(-2).join('/')])});
const URL=`${base}/beijing/index.html?quality=${tier}&shot=fc_taihe`;
const t0=Date.now();
await page.goto(URL,{waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>window.__TWIN_CITIES__?.inspect().ready||document.querySelector('#loading-overlay button'),null,{timeout:240000});
await page.waitForSelector('#loading-overlay.hidden',{state:'attached',timeout:90000});
console.log('LOADED',Date.now()-t0,JSON.stringify(await page.evaluate(()=>window.__TWIN_CITIES__.inspect())).slice(0,500));
const pause=t=>page.waitForTimeout(t);
async function settle(){await pause(600);await page.waitForFunction(()=>{const s=window.__TWIN_CITIES__.inspect();return !s.stream.queued&&!s.stream.pending&&!s.network.pending&&!s.motion},null,{timeout:150000});await pause(700)}
await page.evaluate(()=>{document.body.classList.add('view-only');window.__TWIN_CITIES__.setPins(false)});
const views={
  top:{pos:[4,72,126],target:[0,35.2,92]},
  front:{pos:[-0.5,16.5,162],target:[0,25.2,92]},
  seam:{pos:[8.2,37.6,100.5],target:[14.6,35.7,92]},
  west:{pos:[-8.2,37.6,100.5],target:[-14.6,35.7,92]},
  jialiang:{pos:[-13.0,13.5,142],target:[-26,10.6,124]}
};
for(const [name,v] of Object.entries(views)){
  await page.evaluate(([pos,target])=>{const t=window.__TWIN_CITIES__;t.selectShot('fc_taihe',true);t.setCam(pos,target);t.setPins(false)},[v.pos,v.target]);
  await settle();
  const st=await page.evaluate(()=>window.__TWIN_CITIES__.inspect());
  console.log('VIEW',name,'tri',st.render.triangles,'gl',st.gl,'net',JSON.stringify(st.network).slice(0,180));
  await page.screenshot({path:`${folder}/taihe_${name}.jpg`,type:'jpeg',quality:92});
}
console.log('REQS',JSON.stringify(reqs.slice(-12)));
console.log('ERRORS',errors.length,JSON.stringify(errors.slice(0,5)));
await browser.close();


