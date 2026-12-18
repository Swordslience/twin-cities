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
import http from 'node:http';
let rootURL,server,responses={},flag=false;
try{
 server=http.createServer((req,res)=>{
   const pathname=decodeURIComponent(new URL(req.url,rootURL||'http://localhost/').pathname).replace(/^\/courses\/twin\//,'');
   const name=pathname.endsWith('/')||pathname===''?pathname+'index.html':pathname,p=path.join(site,name);
   if(!path.resolve(p).startsWith(path.resolve(site)+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);res.end();return}
   responses[name]=(responses[name]||0)+1;
   res.writeHead(200,{'Content-Type':({'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css','.webp':'image/webp'})[path.extname(p)]||'application/octet-stream','cache-control':'no-store'});
   if(flag&&name.startsWith('packs/'))setTimeout(()=>fs.createReadStream(p).pipe(res),135);else fs.createReadStream(p).pipe(res)
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));rootURL='http://127.0.0.1:'+server.address().port+'/courses/twin/';
 const count=()=>Object.entries(responses).filter(([n])=>n.startsWith('packs/')).reduce((n,[k,c])=>n+c,0);
 const timed=async(cb)=>{let t=Date.now();await cb();return Date.now()-t};
 const ready=async()=>{await page.waitForFunction(()=>!!window.__TWIN_CITIES__?.inspect().ready,null,{timeout:110000});await settle()};
 const menu=async(city,tier)=>{await page.goto(rootURL+'?cache=1&city='+city+'&tier='+tier);await page.waitForSelector('#storage[open]');await pause(250)};
 const save=async()=>{await page.click('#save');await page.waitForFunction(()=>!document.getElementById('open').hidden||document.querySelector('#notice').textContent.includes('失败'),null,{timeout:60000});if(!await page.isVisible('#open'))throw Error(await page.innerText('#notice'))};
 const clear=async()=>{page.once('dialog',d=>d.accept());await page.click('#clear');await page.waitForFunction(()=>!document.querySelector('#save').hidden);await pause(200)};
 console.log('serving',rootURL);await page.goto(rootURL);await snap('cover');stat.entry=[Object.keys(responses),count()];
 await page.setViewportSize({width:390,height:844});await snap('mobile');await page.click('a[href^="compare"]');await page.click('#tabs button:last-child');await snap('compare');await page.setViewportSize({width:w,height:h});
 await menu('beijing','fast');flag=true;await page.click('#save');await page.waitForFunction(()=>document.querySelector('progress').value>.22);await page.click('#save');await pause(320);
 const pre=count();console.log('stopped',pre,await page.innerText('#notice'));flag=false;stat.resume=await timed(save);stat.received=[pre,count()];console.log('resume',count());await snap('saved');
 await menu('beijing','balanced');const last=count();await save();stat.more=count()-last;await snap('balanced');console.log('cache balanced',stat.more);await clear();await menu('beijing','fast');if(!await page.isVisible('#open'))throw Error('lost shared cache');console.log('kept fast');
 if(!process.env.BEIJING_ONLY){await menu('rome','balanced');await save()}stat.on=count();
 await page.goto(rootURL);await ct.setOffline(true);
 await page.goto(rootURL+'index.html');await page.waitForFunction(()=>document.getElementById('note').textContent.includes('已缓存'));
 console.log('offline',await page.innerText('#note'));await page.click('#beijing');
 await page.waitForSelector('.tc-card');stat.offlineChooser=await page.evaluate(()=>[...document.querySelectorAll('.tc-card')].map(b=>b.dataset.tier+':'+b.innerText.replace(/\s+/g,' ').slice(-32)));
 await page.click('.tc-card[data-tier="fast"]');await ready();stat.bj=await inspect();console.log('offline Beijing',stat.bj.shot,stat.bj.city,stat.bj.gl);await snap('offline');
 await page.setViewportSize({width:390,height:844});await pause(800);await snap('mobile-bj');await page.click('#show-views');await pause(200);await snap('mobile-list');await page.keyboard.press('Escape');
 await page.click('#chapter-cover');await page.waitForFunction(()=>document.getElementById('note').textContent.includes('已缓存'));
 if(!process.env.BEIJING_ONLY){await page.click('#rome');await page.waitForSelector('.tc-card');await page.click('.tc-card[data-tier="balanced"]');await ready();stat.rm=await inspect();await snap('mobile-rm');console.log('offline Rome',stat.rm.shot,stat.rm.city,stat.rm.gl)}
 await page.goto(rootURL+'compare/');await page.click('#tabs button:nth-child(2)');await pause(180);
 await page.click('#cards article:first-child a');await page.click('#next');await page.waitForFunction(()=>document.getElementById('image').naturalWidth>0);stat.atlas=await page.innerText('h2');console.log('atlas',stat.atlas);stat.off=count(); 
 await page.addInitScript(()=>{const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:orig.call(this,type,...args)}});
 await page.goto(rootURL+'beijing/index.html?quality=fast&shot=sq_greathall');await page.waitForFunction(()=>document.querySelector('#image')?.naturalWidth>0);stat.fallback=await page.innerText('h2');await snap('fallback');
 console.log('no GL',stat.fallback,'errors',errors.length);fs.writeFileSync(folder+'/result.json',JSON.stringify({stat,errors,responses}));
}catch(e){console.error('fail',e.message.slice(0,330),page.url(),(await page.locator('body').innerText({timeout:1000}).catch(()=>'' )).slice(-200));await snap('error');process.exitCode=1}
finally{await browser.close();server?.closeAllConnections();server?.close()}
