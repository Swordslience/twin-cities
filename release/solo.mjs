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
const packages=Object.keys(JSON.parse(fs.readFileSync(path.resolve(site,'editions.json'),'utf8')));
try{
 await ct.setOffline(true);for(const k of packages){if(process.env.BEIJING_ONLY&&!k.startsWith("beijing-"))continue;if(process.env.RESUME&&fs.existsSync(folder+'/result.json')&&k.startsWith('beijing-')&&k!=='beijing-ultra'){stat[k]=JSON.parse(fs.readFileSync(folder+'/result.json')).stat[k];continue}
  const [town,grade]=k.split('-');
  console.log('checking',k);
  await page.goto(pathUrl+k+'/index.html',{waitUntil:'commit'});
  await page.waitForFunction(()=>window.__TWIN_CITIES__?.inspect().ready,null,{timeout:135000});await settle();
  const base=await inspect();
  const shot=town==='rome'?'rm_colosseum':'sq_monument';
  await page.click('#show-views');if(town==='rome')await page.click('#catalog .sections button:nth-child(2)');
  await page.locator('#catalog .locations button').filter({hasText:town==='rome'?/斗兽场/:/英雄纪念碑/}).first().click({timeout:60000});
  await page.waitForFunction(id=>window.__TWIN_CITIES__?.inspect().ready&&window.__TWIN_CITIES__.inspect().shot===id,shot,{timeout:125000});await settle();const other=await inspect();
  await snap(k);await page.click('#chapter-cover');await page.waitForFunction(()=>document.getElementById('image')?.naturalWidth>0);
  const options=await page.locator('#views option').count();
  const pass=options===(town==='rome'?6:48)&&base.city===town&&base.roots.length===1&&base.gl===0&&other.gl===0&&!other.stream.errors.length&&other.city===town;
  console.log(k,pass,base.roots,base.network.bytes,other.stream.near,options);
  stat[k]={pass,base,other,options};fs.writeFileSync(folder+'/result.json',JSON.stringify({stat,errors}))
 }
}catch(e){console.error('failed',e.message.slice(0,330),page.url(),(await page.locator('body').innerText({timeout:1000}).catch(()=>'')).slice(-200));await snap('error');process.exitCode=1}
finally{await browser.close()}
