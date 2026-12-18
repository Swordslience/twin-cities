import {chromium} from 'playwright-core';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import assert from 'node:assert/strict';
const [site,folder='cold']=process.argv.slice(2);
fs.mkdirSync(folder,{recursive:true});
const profile=fs.mkdtempSync(path.resolve(folder,'edge-'));
const open=()=>chromium.launchPersistentContext(profile,{executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-background-networking','--no-first-run','--disable-sync']});
let pulls=0;
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname.slice(6)||'index.html';
 const filename=path.resolve(site,name);
 if(!filename.startsWith(path.resolve(site)+path.sep)||!fs.existsSync(filename)||!fs.statSync(filename).isFile()){res.writeHead(404);res.end();return}
 if(name.startsWith('packs/'))pulls++;
 const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.webp':'image/webp'};
 res.writeHead(200,{'Content-Type':mime[path.extname(name)],'Cache-Control':'no-store'});
 fs.createReadStream(filename).pipe(res)
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const root='http://127.0.0.1:'+server.address().port+'/twin/';
let ct;
try{
 ct=await open();
 let p=await ct.newPage();
 await p.goto(root+'?city=beijing&quality=ultra');
 await p.click('#cache');await p.click('#save');
 await p.waitForFunction(()=>!document.querySelector('#open').hidden,null,{timeout:200000});
 const saved=await p.innerText('#notice');
 console.log('cached',pulls,saved);
 await ct.close();
 server.closeAllConnections();await new Promise(ok=>server.close(ok));
 ct=await open();await ct.setOffline(true);
 if(process.env.TEST_NO_DECOMPRESS)await ct.addInitScript(()=>Object.defineProperty(window,'DecompressionStream',{value:undefined}));
 p=await ct.newPage();await p.bringToFront();
 p.on('pageerror',e=>console.log('pageerror',e.message.slice(0,280)));
 p.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.type(),m.text().slice(0,200))});
 await p.goto(root+'index.html');
 await p.waitForFunction(()=>/已缓存.*北京高清/.test(document.querySelector('#note')?.textContent));
 const href=await p.getAttribute('#beijing','href');
 assert(href.includes('ultra'));
 await p.click('#beijing');
 await p.waitForFunction(()=>window.__TWIN_CITIES__?.inspect().ready,null,{timeout:240000});
 const state=()=>p.evaluate(()=>({hidden:document.hidden,overlay:document.querySelector('#loading-overlay')?.innerText?.slice(0,200),drawn:window.__TWIN_CITIES__?.inspect()?.drawn}));
 console.log('assets loaded',await state());
 await p.waitForFunction(()=>document.querySelector('#loading-overlay.hidden,#startup-error'),null,{timeout:120000});
 console.log('first paint',await state());
 assert(!await p.locator('#startup-error').count(),'startup error');
 await p.evaluate(()=>window.__TWIN_CITIES__.selectShot('sq_monument',true));
 await p.waitForFunction(()=>window.__TWIN_CITIES__.inspect().shot==='sq_monument'&&!window.__TWIN_CITIES__.inspect().motion);await p.waitForTimeout(1300);
 const report=await p.evaluate(()=>window.__TWIN_CITIES__.inspect());
 const caps=await p.evaluate(()=>({online:navigator.onLine,quality:TC.quality,decompress:typeof window.DecompressionStream==='function'}));
 assert(!caps.online&&caps.quality==='ultra');if(process.env.TEST_NO_DECOMPRESS)assert(!caps.decompress);
 assert(report.gl===0&&report.simultaneous&&!report.stream.errors.length);
 console.log('offline after restart',report.shot,report.network.bytes);
 assert(report.network.bytes>510000000);
 await p.evaluate(()=>window.__TWIN_CITIES__.setCam([0,22,1480],[0,22,1503]));await p.waitForTimeout(1500);
 await p.screenshot({path:folder+'/reopened.jpg'});
 fs.writeFileSync(folder+'/result.json',JSON.stringify({saved,pulls,href,caps,server:'closed',report},null,2));
}catch(err){
 console.log('failed',await ct?.pages().at(-1)?.evaluate(()=>[document.hidden,document.body.innerText.slice(0,450)]).catch(()=>null));throw err
}finally{
 await ct?.close();server.closeAllConnections();server.close()
}
