import {chromium} from 'playwright-core';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import assert from 'node:assert/strict';
const [site,folder='fault']=process.argv.slice(2);
fs.mkdirSync(folder,{recursive:true});
const checks={},read=f=>fs.readFileSync(path.join(site,f));
let mode='',affected=0;
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost'),name=url.pathname.slice(6)||'index.html';
 const send=(status,mime,body)=>{res.writeHead(status,{'Content-Type':mime,'Cache-Control':'no-store'});res.end(body)};
 const js=body=>send(200,'application/javascript',body);
 if(url.pathname==='/host')return send(200,'text/html','<title>Host</title>');
 if(url.pathname==='/parent.js')return js("self.onactivate=e=>e.waitUntil(self.clients.claim());");
 if(!url.pathname.startsWith('/twin/')||!fs.existsSync(path.join(site,name)))return send(404,'text/plain','missing');
 if(mode==='missing'&&name==='shared/index.js')return send(404,'text/plain','missing');
 if(mode==='old'&&name==='shared/boot.js')return js('window.WRONG_VERSION=true');
 if(mode==='timeout'&&name==='shared/boot.js')return;
 if(mode==='stage'&&name==='shared/stage.js')return js('window.WRONG_VERSION=true');
 if(mode==='part'&&name.startsWith('packs/')){affected++;return send(404,'text/plain','missing')}
 if(mode==='book'&&name==='book.js')return js('self.BOOK={release:"old"}');
 if(mode==='worker'&&name==='sw.js')return js(read(name).toString().replace('id:release.id','id:"old"'));
 if(mode==='corrupt'&&name==='shared/boot.js'){affected++;return js('/* bad bytes */')}
 const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.webp':'image/webp'};
 send(200,mime[path.extname(name)],read(name))
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const root='http://127.0.0.1:'+server.address().port+'/twin/';
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--disable-background-networking','--no-first-run','--disable-sync']});
try{
 for(mode of ['missing','old','stage','part','timeout','book','worker','foreign','corrupt']){
  const ct=await browser.newContext({viewport:{width:1180,height:700}});
  const page=await ct.newPage();
  let first=Date.now();affected=0;
  if(mode==='foreign'){
   await page.goto(root+'../host');
   await page.evaluate(async()=>{await navigator.serviceWorker.register('/parent.js');await navigator.serviceWorker.ready});
  }
  if(['book','worker','foreign','corrupt'].includes(mode)){
   await page.goto(root+'?city=beijing&quality=fast');
   if(mode==='book'){
    await page.waitForFunction(()=>document.querySelector('#note').textContent.includes('清单缺失'));
    assert(await page.isDisabled('#cache'));await page.click('a[href^="atlas"]');
    await page.waitForFunction(()=>document.querySelector('#image')?.naturalWidth>0)
   }else{
    await page.click('#cache');
    if(mode==='foreign'){
     await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('其他缓存服务'));
     assert(!await page.isVisible('#save'));
     assert.deepEqual(await page.evaluate(async()=> (await navigator.serviceWorker.getRegistrations()).map(x=>x.scope)),[new URL('/',root).href])
    }else{
     await page.click('#save');
     await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('缓存未完成'));
     assert(!await page.isVisible('#open'));
     if(mode==='corrupt')assert(affected>=3)
    }
   }
  }else{
   await page.goto(root+'beijing/index.html?shot=sq_monument&quality=fast',{waitUntil:'domcontentloaded'});
   await page.waitForSelector('#startup-error',{timeout:34000});
   assert(!await page.evaluate(()=>window.WRONG_VERSION));
   assert(await page.isVisible('#startup-error button'));
   if(mode==='part')assert(affected>=3);
   if(mode==='old')await page.screenshot({path:folder+'/fallback.png'});
   await page.click('#startup-error .reading',{timeout:7000});
   await page.waitForFunction(()=>document.querySelector('#image')?.naturalWidth>0);
   assert((await page.locator('#image').getAttribute('src')).includes('sq_monument'))
  }
  checks[mode]={pass:true,ms:Date.now()-first,affected};
  console.log(mode,checks[mode]);fs.writeFileSync(folder+'/checks.json',JSON.stringify(checks,null,2));
  await ct.close()
 }
}finally{await browser.close();server.closeAllConnections();server.close()}
