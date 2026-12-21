import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {chromium} from 'playwright-core';

const [tag='baseline',ver='28',tier='baked',mode='shots',w='1920',...extra]=process.argv.slice(2);
const width=+w,height=Math.round(width*9/16),root=path.resolve('dist'+ver),dest=path.resolve('r30qa/'+tag);
if(!/^[a-zA-Z0-9_-]+$/.test(tag)||!/^\d+[abc]?$/.test(ver))throw Error('Use a simple test name and version number');
if(fs.existsSync(dest+'/results.json')||tag.startsWith('pair')&&fs.existsSync(dest+'Full/results.json'))throw Error('Use a new tag to keep the old results');
fs.mkdirSync(dest,{recursive:true});
const server=http.createServer((req,res)=>{
 const raw=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 const p=path.resolve(root,'.'+raw+(raw.endsWith('/')?'index.html':''));
 if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);res.end();return}
 const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.webp':'image/webp','.wasm':'application/wasm'};
 res.writeHead(200,{'content-type':mime[path.extname(p)]||'application/octet-stream','content-length':fs.statSync(p).size,'cache-control':'no-cache'});
 fs.createReadStream(p).pipe(res)
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
const mobile=mode==='mobile'||mode==='phoneFile';
const offlineRun=mode==='offline'&&tier==='ultra';
const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,...mobile?{hasTouch:true,isMobile:true,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 16_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.1 Mobile/15E148 Safari/604.1'}:{}});
const page=await context.newPage(),t0=Date.now(),errors=[],rows=[];
const log=(...a)=>{console.log(...a);fs.appendFileSync(dest+'/test.log',a.join(' ')+'\n')};
page.on('pageerror',e=>{errors.push(e.message);log('ERROR',e.message.slice(0,160))});
page.on('console',m=>{if(/CONTEXT_LOST|WebGL:|GL_INVALID|Shader Error|R29|lost context|lost-gl/i.test(m.text()))log(m.type(),m.text().slice(0,210))});
await page.addInitScript(({mode,offlineRun})=>{
 window.lostGL=false;window.addEventListener('webglcontextlost',()=>{console.error('lost-gl');window.lostGL=true},true);
 window.bench=ms=>new Promise(res=>{const ts=[],start=performance.now();function step(t){ts.push(t);if(t-start<ms)requestAnimationFrame(step);else{const d=ts.slice(1).map((x,i)=>x-ts[i]).sort((a,b)=>a-b);res({fps:+(1000*d.length/(ts.at(-1)-ts[0])).toFixed(1),max:Math.round(d.at(-1)),p95:+d[Math.floor(d.length*.95)].toFixed(1),over33:d.filter(x=>x>33.4).length})}}requestAnimationFrame(step)});
 if(mode==='opening'){
   window.longTasks=[];
   if(PerformanceObserver.supportedEntryTypes.includes('longtask')){
     new PerformanceObserver(list=>{
       for(const e of list.getEntries())if(e.duration>=100)
         window.longTasks.push([Math.round(e.startTime),Math.round(e.duration)]);
     }).observe({type:'longtask',buffered:true});
   }
 }
 if(mode==='mem'||mode==='opening'||mode==='offline'&&!offlineRun){
  const gl=WebGL2RenderingContext.prototype,sizes=new Map();let texture,buf;
  window.meter={current:0,peak:0,bySize:{}};
  const update=(k,n)=>{const m=window.meter;m.current+=n-(sizes.get(k)||0);if(n)sizes.set(k,n);else sizes.delete(k);m.peak=Math.max(m.peak,m.current)};
  const bytes=t=>({34842:8,34836:16,33321:1,33323:2,33189:2,33325:2,36194:2,6407:3})[t]||4;
  for(const [k,cb] of Object.entries({bindTexture:(t,b)=>{texture=b},texStorage2D:(t,l,f,x,y)=>{if(!texture)return;const size=x+'x'+y+'/'+f+'/'+l;window.meter.bySize[size]=(window.meter.bySize[size]||0)+1;update(texture,x*y*bytes(f)*(l>1?4/3:1)*(t===34067?6:1))},deleteTexture:t=>update(t,0),bindRenderbuffer:(t,b)=>{buf=b},renderbufferStorageMultisample:(t,n,f,x,y)=>update(buf,x*y*bytes(f)*n),renderbufferStorage:(t,f,x,y)=>update(buf,x*y*bytes(f)),deleteRenderbuffer:b=>update(b,0)})){
    const org=gl[k];gl[k]=function(...a){const v=org.apply(this,a);cb(...a);return v}
  }
 }
},{mode,offlineRun});
const snap=()=>page.evaluate(()=>{const api=window.__TWIN_CITIES__,i=api.inspect(),m=window.meter;return {id:i.shot,draw:i.drawn,cam:i.cam,target:i.target,mood:i.mode,motion:i.motion,lost:window.lostGL,gl:i.gl,prog:i.programs,tex:i.mem.textures,geo:i.mem.geometries,calls:i.render.calls,tris:i.render.triangles,mobile:i.mobile,...api.stats29?.(),...(m?{vram:[m.current,m.peak].map(x=>Math.round(x/1048576))}:{})}});
const select=(id,instant=true)=>page.evaluate(([id,instant])=>window.__TWIN_CITIES__.selectShot(id,instant),[id,instant]);
const sleep=n=>page.waitForTimeout(n);
const save=()=>fs.writeFileSync(dest+'/results.json',JSON.stringify({width,height,tier,mode,errors,rows},null,1));
try{
 if(mode==='phoneFile'){const {pathToFileURL}=await import('node:url');await page.goto(pathToFileURL(root+'/beijing/index.html').href+'?quality=baked');await page.waitForSelector('#phone-skip');await page.tap('#phone-skip')}
 else if(mode==='offline'||mode==='opening'){const {offline}=await import('./offline.mjs');await offline(page,url,context,log,tier)}
 else await page.goto(url+'/beijing/?quality='+tier+(['shots','profile'].includes(mode)?'&freeze=1':'')+(['trace','profile'].includes(mode)?'&prof=1':'')+extra.filter(x=>x.startsWith('&')).join(''),{timeout:150000});
 await page.waitForFunction(()=>window.lostGL||document.getElementById('loading-overlay')?.classList.contains('hidden'),null,{timeout:140000,polling:200});
 if(await page.evaluate(()=>window.lostGL))throw Error('context lost at load');
 log('load',((Date.now()-t0)/1000).toFixed(1),JSON.stringify(await snap()),'sceneSec',await page.evaluate(()=>+(performance.now()/1000).toFixed(1)));await sleep(1200);
 const ids=extra.filter(x=>!x.startsWith('&'));if(!ids.length)ids.push(...await page.evaluate(()=>window.__TWIN_CITIES__.list.map(x=>x.id)));
 if(mode==='stress')ids.splice(0,ids.length,...Array(5).fill(['fc_taihe','fc_column','fc_corner','sq_greathall']).flat());
 if(mobile||mode==='offline'&&!offlineRun)ids.splice(0,ids.length,'fc_joint','fc_taihe','fc_corner','fc_column','sq_greathall');
 const seen=new Set();
 for(const [idx,id] of ids.entries()){
   let trans,drag;
   if(mode==='perf'||mode==='opening'||mode==='trace'||offlineRun){
    const t=page.evaluate(()=>window.bench(2200));await sleep(80);await select(id,false);trans=await t;await sleep(450);
    const d=page.evaluate(()=>window.bench(1200));await sleep(60);const cx=width/2,cy=height/2;
    await page.mouse.move(cx,cy);await page.mouse.down();for(let i=0;i<38;i++){await page.mouse.move(cx+Math.sin(i/7)*110,cy+Math.sin(i/11)*30);await sleep(10)}await page.mouse.up();drag=await d;
   }else{
    await select(id);if(tag.startsWith('ultra28lit'))await page.evaluate(()=>window.__TWIN_CITIES__.markShadowDirty());await sleep(mode==='shots'?530:680);
    if(mode==='stress'){
     await page.evaluate(m=>window.__TWIN_CITIES__.setMood(m),['night','sunset','noon'][idx%3]);await sleep(280);
     await page.mouse.move(width/2,height/2);await page.mouse.down();await page.mouse.move(width*.61,height*.56,{steps:28});await page.mouse.up();await page.mouse.wheel(0,idx%2?-280:200);await sleep(500)
    }
    if(mode==='shots'||mobile||mode==='stress'&&idx<4)await page.screenshot({path:dest+'/'+(mode==='stress'?idx+'-':'')+id+'.png'});
    if(mode==='shots'&&tag.startsWith('pair')){
      const ref=dest+'Full';fs.mkdirSync(ref,{recursive:true});
      const snapA=await snap();
      const toggle=on=>page.evaluate(async on=>{
        const api=window.__TWIN_CITIES__;
        api.referenceMirror(on);
        for(let k=0;k<4;k++)await new Promise(resolve=>requestAnimationFrame(resolve));
      },on);
      await toggle(true);
      const snapB=await snap();
      if(snapB.draw<=snapA.draw||snapB.motion||snapA.motion||snapB.cam.some((x,i)=>Math.abs(x-snapA.cam[i])>1e-5))throw Error('camera not settled '+id);
      await page.screenshot({path:ref+'/'+id+'.png'});
      const file=ref+'/results.json',refs=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):{rows:[]};
      refs.rows.push({id,state:snapB});fs.writeFileSync(file,JSON.stringify(refs));
      await toggle(false);
    }
    if(mode==='profile'){
      const a=await page.evaluate(()=>window.__TWIN_CITIES__.drawStats(10000));
      const fresh=a.top.filter(r=>!seen.has(r.key));fresh.forEach(r=>seen.add(r.key));fs.writeFileSync(dest+'/'+id+'.json',JSON.stringify({fresh,...a}));log('new',fresh.length,fresh.slice(0,7).map(x=>x.key).join(' ').slice(0,320))
    }
   }
   const state=await snap();if(mode==='trace')log('shader',JSON.stringify(state.newPrograms));rows.push({id,state,trans,drag});save();
   log(idx+1,id,JSON.stringify(trans||''),JSON.stringify(drag||''),state.prog,state.tex,state.geo,state.calls,state.tris,JSON.stringify(state.vram||''),state.skip||0,state.shadows||0);
   if(state.lost||state.gl||state.id!==id||mobile&&(!state.mobile||state.rich))throw Error('failed '+JSON.stringify(state))
 }
 if(mode==='opening')log('longTasks',JSON.stringify(await page.evaluate(()=>window.longTasks)));
 if(mode==='mem'||mode==='opening'||mode==='offline'&&!offlineRun)fs.writeFileSync(dest+'/tex.json',JSON.stringify(await page.evaluate(()=>window.meter)));
 if((mode==='perf'&&tag.startsWith('final'))||offlineRun){
    log('perf done',rows.length);
    const stress=[];
    for(let n=0;n<12;n++){
      const id=['fc_taihe','sq_memorial','fc_shenwumen','fc_column','fc_corner','sq_museum','fc_knocker','sq_greathall','fc_boughs','fc_square','fc_bridge','fc_joint'][n];
      const mood=['night','noon','sunset','morning'][n%4];
      const before=Date.now();
      await select(id);await page.evaluate(m=>window.__TWIN_CITIES__.setMood(m),mood);
      await sleep(240);
      await page.mouse.move(width*.51,height*.56);await page.mouse.down();
      for(let k=1;k<=20;k++)await page.mouse.move(width*(.51+.12*Math.sin(k/9)),height*(.56+.09*Math.sin(k/6)));
      await page.mouse.up();await page.mouse.wheel(0,n%2?240:-340);
      await sleep(430);
      const state=await snap();
      log('stress',n+1,id,state.mood,state.nightLights,state.lost,state.gl,state.shadows);
      if(state.id!==id||state.gl||state.lost||state.mood!==mood||(ver.startsWith('29')||ver.startsWith('30'))&&state.nightLights!==(mood==='night'?9:0))throw Error('stress '+JSON.stringify(state));
      stress.push({state,ms:Date.now()-before});fs.writeFileSync(dest+'/stress.json',JSON.stringify(stress,null,2));
      if(n<4)await page.screenshot({path:dest+'/'+id+'-'+mood+'.png'});
    }
   }
   if(mode==='shots' && tier==='ultra' && (tag.startsWith('pair')||tag.startsWith('lightRef'))){
     const {lightViews}=await import('./light_views.mjs');
     await lightViews(page,dest);
   }
   log('done',rows.length,'errors',errors.length);if(errors.length)process.exitCode=1;
 }
catch(e){errors.push(e.message);log('FAILED',e.message.slice(0,400));process.exitCode=1;await page.screenshot({path:dest+'/error.png',timeout:5000}).catch(()=>{})}
finally{save();await browser.close();server.close()}
