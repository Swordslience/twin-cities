import {chromium} from 'playwright-core';
import fs from 'node:fs';import path from 'node:path';import http from 'node:http';
import assert from 'node:assert/strict';
const [site,folder='phone']=process.argv.slice(2);
fs.mkdirSync(folder,{recursive:true});
const errors=[],data={errors};let traffic=0,parts=0;
const server=http.createServer((req,res)=>{
 let name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(6);
 if(name===''||name.endsWith('/'))name+='index.html';
 const f=path.resolve(site,name);
 if(!f.startsWith(path.resolve(site)+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);res.end();return}
 const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.webp':'image/webp','.mp3':'audio/mpeg','.m4a':'audio/mp4','.wav':'audio/wav','.json':'application/json'};
 traffic+=fs.statSync(f).size;if(name.startsWith('packs/'))parts++;
 res.writeHead(200,{'Content-Type':(mime[path.extname(name)]||'application/octet-stream'),'Cache-Control':'no-store'});fs.createReadStream(f).pipe(res)
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const root='http://127.0.0.1:'+server.address().port+'/twin/';
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--disable-background-networking','--no-first-run','--disable-sync']});
let ct,p;
const first={width:375,height:667},side={width:667,height:375};
async function setup(size=first){
 if(ct)await ct.close();
 ct=await browser.newContext({isMobile:true,hasTouch:true,viewport:size,screen:size,deviceScaleFactor:2});
 p=await ct.newPage();p.setDefaultTimeout(9000);
 p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
 await p.addInitScript(()=>{const lock=screen.orientation?.lock;window.locks=[];if(lock)screen.orientation.lock=function(s){window.locks.push(s);return lock.call(this,s)}})
}
const snap=name=>p.screenshot({path:folder+'/'+name+'.jpg',scale:'css',quality:93});
const ready=async frame=>{await frame.waitForSelector('#loading-overlay.hidden',{state:'attached',timeout:120000});await p.waitForTimeout(1300)};
try{
 await setup({width:320,height:568});
 await p.goto(root);
 await p.tap('#phone-x');assert(!await p.locator('#tc-phone').count());
 await p.reload();assert(!await p.locator('#tc-phone').count());data.dismiss=true;
 await snap('small');await p.setViewportSize({width:568,height:320});await snap('small-horizontal');
 await setup();await p.addInitScript(()=>{Element.prototype.requestFullscreen=()=>Promise.reject(Error('denied'))});
 await p.goto(root);await p.tap('#phone-go');
 await p.waitForSelector('#phone-tip');data.denied=await p.innerText('#phone-tip');await snap('denied');
 await setup();await p.goto(root);await p.waitForFunction(()=>!document.querySelector('#cache').disabled);await snap('prompt');
 assert(parts===0);await p.tap('#phone-go');await p.waitForTimeout(400);
 data.full=await p.evaluate(()=>!!document.fullscreenElement);data.locks=await p.evaluate(()=>window.locks);
 console.log('fullscreen',data.full,data.locks);assert(data.full);
 await p.setViewportSize(side);await p.waitForTimeout(350);await snap('home');
 await p.tap('#beijing');const frame=await (await p.waitForSelector('#beijing-screen')).contentFrame();
 await frame.waitForSelector('.tc-card[data-tier="fast"]',{timeout:20000});
 data.chooser=await frame.evaluate(()=>({cards:document.querySelectorAll('.tc-card').length,head:document.querySelector('.tc-choose h2')?.textContent,tour:getComputedStyle(document.getElementById('tour')).display}));
 assert(data.chooser.cards===3&&data.chooser.tour==='none');
 await frame.tap('.tc-card[data-tier="fast"]');
 await ready(frame);
 assert(await p.evaluate(()=>!!document.fullscreenElement));data.stillFull=true;
 const inspect=()=>frame.evaluate(()=>window.__TWIN_CITIES__.inspect());
 const firstView=await inspect();console.log('loaded',firstView.width,firstView.asleep,firstView.network);
 assert(firstView.mobile&&firstView.simultaneous&&firstView.gl===0&&firstView.asleep);
 assert(!await frame.locator('#tc-phone').count());data.picked=await frame.evaluate(()=>TC.quality);assert(data.picked==='fast');
 await snap('full');
 await frame.tap('#show-views');await p.waitForTimeout(450);await snap('menu');
 await frame.locator('#catalog .locations button').filter({hasText:'英雄纪念碑'}).tap();
 await p.waitForTimeout(2500);await snap('monument');const before=await inspect();assert(before.shot==='sq_monument');
 const cd=await ct.newCDPSession(p);
 const touch=async(type,points)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:points});
 await touch('touchStart',[{x:260,y:190}]);for(let i=1;i<=8;i++){await touch('touchMove',[{x:260+i*12,y:190}]);await p.waitForTimeout(40)}
 await touch('touchEnd',[]);await p.waitForTimeout(2100);
 const moved=await inspect();data.drag=Math.hypot(...moved.cam.map((n,i)=>n-before.cam[i]));assert(data.drag>1);
 await touch('touchStart',[{x:265,y:178,id:1},{x:390,y:178,id:2}]);
 for(let i=1;i<=5;i++)await touch('touchMove',[{x:265-i*8,y:178,id:1},{x:390+i*8,y:178,id:2}]);
 await touch('touchEnd',[]);await p.waitForTimeout(2300);
 const pinch=await inspect();data.pinch=Math.hypot(...pinch.cam.map((n,i)=>n-moved.cam[i]));assert(data.pinch>1);
 console.log('gestures',data.drag,data.pinch);
 await p.setViewportSize(first);await p.waitForTimeout(800);await snap('portrait');
 assert((await inspect()).shot==='sq_monument');
 await p.setViewportSize(side);await p.waitForTimeout(700);await frame.tap('#tools-toggle');await p.waitForTimeout(380);await snap('tools');
 const bytesBeforeAudio=(await inspect()).network.bytes;await frame.tap('#btn-audio');await frame.waitForFunction(b=>TC.status().bytes>b+1000000,bytesBeforeAudio,{timeout:30000});await p.waitForTimeout(500);
 data.voiceBytes=(await inspect()).network.bytes-firstView.network.bytes;
 await frame.tap('#tools-toggle');await frame.tap('#btn-fullscreen');await p.waitForFunction(()=>!document.fullscreenElement);
 data.exit=true;
 await frame.tap('#chapter-cover');await p.waitForSelector('#beijing-screen',{state:'detached'});
 await p.tap('#cache');await p.waitForSelector('#tier');data.defaultTier=await p.inputValue('#tier');assert(['baked','baked-hd'].includes(data.defaultTier));
 await p.tap('#close');console.log('exit',data.exit,data.voiceBytes);
 await setup();
 await p.addInitScript(()=>Object.defineProperty(navigator,'connection',{value:{saveData:true}}));
 await p.goto(root);await p.tap('#phone-skip');const initialParts=parts;
 await p.tap('#beijing');await p.waitForSelector('.tc-card');
 // No automatic tier, even on Save-Data: the chooser appears and nothing heavy is fetched yet.
 assert(parts===initialParts);data.saver=await p.evaluate(()=>({cards:document.querySelectorAll('.tc-card').length,url:location.href}));
 assert(data.saver.cards===3&&!data.saver.url.includes('quality='));
 await setup();traffic=0;parts=0;await p.goto(root+'atlas/index.html?city=beijing');
 await p.waitForFunction(()=>document.querySelector('#image')?.naturalWidth>0);data.guideBytes=traffic;assert(parts===0);
 await snap('guide');await p.tap('#next');
 await setup();await p.addInitScript(()=>{const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:original.call(this,type,...args)}});
 await p.goto(root+'beijing/index.html?shot=sq_greathall',{waitUntil:'commit'});
 await p.waitForFunction(()=>document.querySelector('#image')?.naturalWidth>0);
 data.noGL=await p.innerText('h2');assert(data.noGL.includes('大会堂'));
 assert.deepEqual(errors,[]);
 fs.writeFileSync(folder+'/checks.json',JSON.stringify(data,null,2));console.log('passed',JSON.stringify(data))
}catch(e){console.log('failed',e.stack?.slice(0,490));await snap('error').catch(()=>{});process.exitCode=1}
finally{await browser.close();server.closeAllConnections();server.close()}
