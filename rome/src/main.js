import {district} from './district.js';
import {domestic} from './domestic.js';
import {course,sections,annotations} from './works.js';
import {unpackImage} from './codec.js';
import {tour,arenaNotes} from './tour.js';
import {setup,V} from './scene.js';
import {icon} from './icons.js';
const $=s=>document.getElementById(s), all=s=>[...document.querySelectorAll(s)], on=(el,event,fn,opts)=>el.addEventListener(event,fn,opts), click=(id,fn)=>on($(id),'click',fn);
const canvas=$('canvas'),body=document.body;
const views=[
 ['全景','overview',[107,-204,79],[4,0,12],39,0],
 ['外墙','arches',[48,-104,4],[28,-70,16],62,0],
 ['雕像','bust',[20,-87.5,18.3],[17,-76,17.15],49,0],
 ['看台','seats',[-40,-13,21],[6,4,11],58,1],
 ['仪仗','flag',[-5.8,-8.9,2.1],[4.3,0,1.88],45,1],
 ['俯视','top',[0,-.8,266],[0,0,16],55,1],
 ['城景','city',[249,-377,155],[0,0,14],40,0]
];
const hasSpring=!!$('fmeta');
if(hasSpring)tour.at(-1)[4].push(
 ['街泉',[111.25,31.87,1.18],[116.45,32.61,-.23],42,0,1,'这座石雕街泉以庞贝素材作类比，位置是教学示意。和广场的大型锥形喷泉相比，街边水池的高度和使用方式可能有什么不同？'],
 ['石雕细部',[114.18,34.46,.95],[117.02,32.42,.28],35,0,1,'观察浮雕、出水管和池沿的磨损。水流和池面为补绘的动态示意。此处采用 Tripo 生成的庞贝风格模型，未推定这个街角在历史上有此实物。']
);
tour.push(['君士坦丁凯旋门','凯旋门','triumph','IX',[
 ['门前广场',[-63, -88, 8.4], [-93, -67.3, 9.5], 50, 0, 0.62,'对照三个拱洞，比较中央拱门与两侧小拱门的高度和宽度。试着找一名行人作为尺度。'],
 ['斗兽场同框',[-79, -97, 19], [-90, -62, 9], 59, 0, 0.5,'从这个方向对照斗兽场的层层拱券和凯旋门上的三座拱门。位置按原作广场调整，供空间关系观察。'],
 ['拱下望泉',[-89.4, -73.1, 1.35], [-103, -52, 4.8], 69, 0, 0.58,'透过中央拱洞看向广场，找出锥形喷泉和右侧高台上的巨像。转动画面，观察拱顶的进深。'],
 ['圆形浮雕',[-79,-81,12], [-83.04,-69.82,10], 29, 0, 0.75,'两块圆形浮雕取自哈德良时期，下方横向浮雕带刻于君士坦丁时期。比较两处人物的比例和队列。为什么一座新建的凯旋门要用前朝的雕刻？'],
 ['铭文立像',[-84.3, -81.1, 16.6], [-93, -67.3, 16.85], 39, 0, 0.8,'凯旋门于公元 315 年落成。柱顶的达契亚俘虏像通常被认为出自图拉真时期，铭文两旁的方形浮雕出自马可·奥勒留时期。部分旧浮雕上的皇帝头像经过改刻。'],
 ['俯看布局',[-85, -111.3, 39], [-92, -62.3, 5], 53, 0, 0.48,'沿道路向上看，找出凯旋门、锥形喷泉与斗兽场的相对位置。在图层里收起凯旋门，可对照原作广场。']
]]);
const archStart=hasSpring?31:29;
tour.push(['城市供排水','供排水','hydro','X',course]);
tour.push(['公寓、商铺与列柱庭院','民居','homes','XI',domestic]);
const houses=archStart+14;
let resident=['ultra','hd'].includes(document.documentElement.dataset.edition);
const lesson=archStart+6,zoneFor=i=>i===solView||i===overview?(resident?'homes':''):i>=houses?'homes':i>=9&&i<=11?'capitol':i>=lesson?i===lesson+3?'water':i===lesson+5||i===lesson+6?'road':'':i>=archStart?'arch':i===25?'road':i===29||i===30?'water':'';
const chapters=[],notes=[],params=new URLSearchParams(location.search);
for(let [title,shortName,g,roman,list] of tour){
 const ids=list?list.map(([name,eye,target,fov,sun,haze,note])=>{
  const i=views.length;views.push([name,g,eye,target,fov,sun,haze]);notes[i]=note;return i;
 }):arenaNotes.map((text,i)=>{notes[i]=text;return i});
 if(hasSpring&&shortName==='街市')ids.splice(1,0,...ids.splice(4,2));
 chapters.push({title,shortName,g,roman,ids});
}
const overview=views.length;
views.push(['城市功能','city',[106,-536,432],[-114,10,18],54,0,.32]);
chapters[0].ids.unshift(overview);
notes.push('先找出斗兽场，再从公共浴场追踪到引水渠和街泉。回到全城，比较城市中交易、居住与公共活动的联系。图钉是功能观察点。场景并置多个年代的建筑，凯旋门和广场的朝向经过调整，未完整呈现台伯河、城墙与罗马广场。');
const solView=views.length;
views.push(['广场巨像','arches',[-128.4,-15.5,2.35],[-110,32,17.58],54.5,0,.74]);
chapters[1].ids.push(solView);
notes[solView]='留意太阳冠、船舵和球体，再用基座旁的行人估计巨像的高度。左肘下的支柱与基座为艺术复原。';
const order=[0,1,8,2,3,4,5,9,6,7,10];
order.forEach((c,i)=>chapters[c].roman=['I','II','III','IV','V','VI','VII','VIII','IX','X','XI'][i]);
const route=order.flatMap(j=>chapters[j].ids);
const start=route.find(i=>String(i)===params.get('view'))??overview;
let autoSun=true;
const layers={roof:'遮阳篷与绳索',statues:'外墙雕像与饰牌',people:'观众与行人',parade:'场内仪仗队',city:'城市建筑与植被'};
layers.arch='君士坦丁凯旋门';
if(hasSpring)layers.fountain='街市石泉 · 庞贝类比';
const guide=[['绕目标旋转','左键拖动'],['平移画面','右键拖动'],['原地转头','Shift + 左键'],['缩放 / 聚焦','滚轮 / 双击'],['前后与左右移动','W A S D'],['下降 / 上升','Q / E'],['上一机位 / 下一机位','← / →'],['斗兽场机位 / 复位','1–7 / R'],['全屏 / 隐藏界面','F / H']];
$('guide').innerHTML=guide.map(([a,b])=>'<div class="line">'+a+'<span class="key">'+b+'</span></div>').join('')+'<p>触屏可单指旋转，双指缩放或平移。自由移动时可穿过墙壁，按 R 回到当前预设。</p><div class="rule"></div>';
$('dock').innerHTML=order.map(i=>{const {title,shortName,g}=chapters[i];return '<button id="area'+i+'" data-icon="'+g+'" title="'+title+'"><span class="fullName">'+(i===10?'民居商铺':i===2?'朱庇特神庙':i===3?'维纳斯神庙':i===4?'公共浴场':shortName)+'</span><span class="smallName">'+shortName+'</span></button>'}).join('');
$('shots').innerHTML=route.map(i=>'<button id="v'+i+'" title="'+views[i][0]+'">'+views[i][0]+'</button>').join('');
$('layersList').innerHTML=Object.entries(layers).map(([k,v])=>'<div class="line"><label for="'+k+'">'+v+'</label><button class="switch" id="'+k+'" aria-label="'+v+'" role="switch"></button></div>').join('');
all('[data-icon]').forEach(b=>{b.insertAdjacentHTML('afterbegin',icon(b.dataset.icon));if(b.title)b.setAttribute('aria-label',b.title)});
let cur=start,ctx,spin=false,still=null,notifyTimer,tipsTimer,raf=0,refine=0,pose,prev=0,shown=null;
const keys=new Set(),ptr=new Map();
function toast(s){$('notice').textContent=s;$('notice').classList.add('show');clearTimeout(notifyTimer);notifyTimer=setTimeout(()=>$('notice').classList.remove('show'),2600)}
function setBtn(e,x){e.classList.toggle('on',x);e.setAttribute(e.role==='switch'?'aria-checked':'aria-pressed',String(x))}
function close(p=null){
 for(let k of ['help','light','layers','info']){$(k+'Panel').hidden=p!==k;setBtn($(k),p===k)}
 shown=p;
}
for(let k of ['help','light','layers','info'])click(k,()=>close(shown===k?null:k));
all('.close').forEach(el=>on(el,'click',()=>close()));
on(document,'pointerdown',e=>{if(shown&&!e.target.closest('.panel,.top,#rail,#why'))close()});
function progress(p,s){$('bar').style.width=p+'%';$('pct').textContent=p+'%';$('message').textContent=s}
function ready(){
 body.dataset.ready=still?'static':'3d';progress(100,'场景就绪');
 requestAnimationFrame(()=>{setTimeout(()=>$('loading').classList.add('hide'),80)});
 tipsTimer=setTimeout(hideTips,7500);
}
function hideTips(){clearTimeout(tipsTimer);$('tips').classList.add('gone')}
function updateOpts(){
 sync();
 setBtn($('sunAuto'),autoSun);setBtn($('detail'),ctx.status.detail);
 $('surface').hidden=!ctx.status.urban;
 $('haze').value=Math.round(ctx.status.haze*100);$('hazeValue').textContent=$('haze').value+'%';
 for(let k of Object.keys(layers))setBtn($(k),ctx.status[k]);
 for(let k of ['quality','sun'])all('#'+k+' button').forEach((b,i)=>setBtn(b,ctx.status[k]===i));
}
function dirty(){ctx.refresh();redraw(false)}
let fetching=null;
function spring(){
 if(!hasSpring||!ctx||ctx.loaded()||fetching)return;
 toast('正在读取街泉雕刻与材质…');
 const owner=ctx;
 fetching=(owner.status.refined&&owner.status.detail&&owner.status.quality===2?ensure('water').catch(()=>owner.attach()):owner.attach()).then(()=>{
  if(owner!==ctx)return;
  body.dataset.loaded='rm08';$('notice').classList.remove('show');dirty()
 }).catch(e=>{
  console.warn(e);if(ctx){ctx.status.fountain=false;updateOpts();toast('街泉读取失败，可重新选择机位重试')}
 }).finally(()=>fetching=null)
}
const examples={"road": [[[-44, -92, 0.85], [-43.23, -94.32, -0.62], 54, 0, 1], [[-44, -92, 1.55], [-41, -97, -0.3], 52, 0, 1], [[-51, -76, 6], [-40, -99, 0], 48, 0, 1]], "water": [[[114.78, 33.55, 1.18], [116.59, 32.53, 0.031], 45, 0, 1], [[111.25, 31.87, 1.18], [116.45, 32.61, -0.23], 42, 0, 1], [[103, 40, 5.2], [116.45, 32.61, -0.18], 39, 0, 1]], "temple": [[[-176, -16, 8.5], [-181.5, -14, 9.2], 48, 1, 1], [[-169, -16, 8], [-181, -14, 11], 49, 1, 1], [[-139, -29, 6], [-170, -22, 8], 48, 1, 1]], "arch": [[[-82.4, -73.27, 16.96], [-87.8, -64.68, 16.91], 34, 0, 0.8], [[-84.3, -81.1, 16.6], [-93, -67.3, 16.85], 39, 0, 0.8], [[-63, -88, 8.4], [-93, -67.3, 9.5], 50, 0, 0.62]], "tree": [[[-146.72, -35.2, 13.6], [-133.2, -30.1, 10.1], 44, 0, 0.62], [[-161.86, -41.66, 20.14], [-112.83, -51.47, 9.1], 46.38, 0, 0.62], [[-1260, 55, 433], [-18, 6, 28], 33, 0, 0.36]], "woods": [[[-145, -42, 12], [-134, -50, 8.1], 48, 0, 0.62], [[-923, -215, 151], [-669, -120, 87], 44, 0, 0.4], [[-735, -301, 232], [-81, -38, 34], 50, 0, 0.26]]};
examples.carve=[[[-80.91293524471507, -71.91244550527686, 16.71105], [-84.54624883849391, -66.1172205459451, 16.71105], 37, 0, 0.8], [[-94.23332128696154, -79.96091299514879, 16.71105], [-97.86663488074038, -74.16568803581703, 16.71105], 37, 0, 0.8], [[-78.41153471467823, -69.33505245253318, 16.95045], [-84.57912942874506, -65.93600678602401, 16.60845], 38, 0, 0.8], [[-105.09129819406247, -62.7709399394729, 16.71105], [-101.45798460028362, -68.56616489880467, 16.71105], 37, 0, 0.8], [[-91.74779272520108, -54.40523538979711, 16.79655], [-88.11447913142223, -60.20046034912888, 16.79655], 37, 0, 0.8], [[-84.02186740851835, -72.97354486484197, 1.8511500000000007], [-86.52885378822575, -68.97483964290306, 0.9961500000000008], 37, 0, 0.8], [[-97.37836062681868, -81.12538102422945, 1.3381500000000008], [-99.87626372254162, -77.14116386468886, 0.9961500000000008], 39, 0, 0.8], [[-78.8614056761059, -71.67574679568526, 4.67265], [-83.08513272887382, -64.93879778046208, 4.67265], 43, 0, 0.8], [[-81.92643999174678, -69.13696473651909, 6.09195], [-82.84791895208666, -64.76989389032815, 5.818350000000001], 33, 0, 0.8], [[-83.31187094477208, -73.88066205763892, 16.437450000000002], [-86.76351885886197, -68.37519834627373, 16.437450000000002], 36, 0, 0.8], [[-74.10911199162271, -97.3155415917912, 8.69115], [-91.18568588238327, -70.0779842829319, 8.69115], 44, 0, 0.8], [[-111.98640620676716, -36.900321390757526, 8.69115], [-94.72816663631765, -64.42763994758343, 8.69115], 44, 0, 0.8], [[-83, -161, 42], [-130, -67, 10], 42, 0, 0.7], [[-79, -84, 87], [-159, -10, 10], 52, 0, 0.7], [[-177, -169, 45], [-107, -75, 10], 47, 0, 0.62], [[-65, -48, 90], [-143, -6, 16], 46, 0, 0.8], [[-75, -97, 14], [-93, -67, 10], 34, 0, 0.75]];
const toCap=([x,y,z])=>[-667+x*.77315217-y*.63422048,371+x*.63422048+y*.77315217,59.4+z];
examples.capitol=[
 [[0,-73,27],[0,-30.88,29.5],43],
 [[14.8,-47.6,43.5],[.2,-28.33,35.96],31],
 [[1.4,-46.35,28.75],[0,-31.61,28.58],32],
 [[-1.2,-43.25,38.4],[0,-28.33,36.76],26]
].map(([a,b,f])=>[toCap(a),toCap(b),f,0,1]);
examples.figures=[[[-97.10808, -81.00278, 16.62726], [-100.25562, -76.49745, 16.5999], 36, 0, 0.72], [[-91.78956, -77.80022, 16.62726], [-94.9371, -73.29488, 16.5999], 36, 0, 0.72], [[-83.62278, -72.88256, 16.62726], [-86.77032, -68.37722, 16.5999], 36, 0, 0.72], [[-78.25591, -69.65087, 16.62726], [-81.40346, -65.14554, 16.5999], 36, 0, 0.72], [[-88.80812, -53.54417, 16.62726], [-85.66058, -58.0495, 16.5999], 36, 2, 0.72], [[-94.24238, -56.81643, 16.62726], [-91.09484, -61.32177, 16.5999], 36, 2, 0.72], [[-102.32858, -61.68557, 16.62726], [-99.18104, -66.19091, 16.5999], 36, 2, 0.72], [[-107.55333, -64.83167, 16.62726], [-104.40578, -69.33701, 16.5999], 36, 2, 0.72], [[-79.36833, -88.92695, 16.69395], [-90.74969, -70.77341, 16.33485], 39, 0, 0.72], [[-106.52735, -45.60765, 16.69395], [-95.146, -63.76119, 16.33485], 39, 2, 0.72], [[-85.28562, -71.09948, 17.29929], [-86.77032, -68.37722, 17.29245], 35, 0, 0.72], [[-81.72005, -68.64204, 17.29245], [-86.77032, -68.37722, 16.57425], 38, 0, 0.72], [[-89.6081, -72.80031, 15.42855], [-86.77032, -68.37722, 16.57425], 39, 0, 0.72], [[-109.99392, -68.11771, 16.23225], [-104.40578, -69.33701, 16.76235], 37, 2, 0.72], [[-83.25384, -69.70455, 17.6772], [-86.77032, -68.37722, 15.5055], 38, 0, 0.72], [[-83.52529, -68.72432, 14.67615], [-86.77032, -68.37722, 16.72815], 42, 0, 0.72]];
const presets={figures:35,capitol:11,carve:35,road:25,water:30,temple:13,arch:35,tree:32,woods:32};
let active='',range=0,ticket=0,freeze=0;
const initial=Object.fromEntries(Object.values(presets).map(i=>[i,views[i]])),waiting={},loaded=new Set();
function ensure(key){
 if(key==='carve'||key==='figures')key='arch';
 if(!key||!ctx||key==='temple'||key==='tree'||key==='woods'||loaded.has(key))return Promise.resolve();
 if(!waiting[key]){
  const owner=ctx;
  waiting[key]=owner.prepareZone(key).then(()=>{
   if(owner===ctx){loaded.add(key);if(key==='homes'&&['ultra','hd'].includes(document.documentElement.dataset.edition)){resident=true;atlas.loaded()}if((key==='arch'||key==='capitol')&&!keys.size&&!spin&&pose)redraw(false);if(key==='water')body.dataset.loaded='rm08'}
  }).catch(e=>{delete waiting[key];throw e});
 }
 return waiting[key]
}
function warm(key){
 if(!ctx||ctx.status.quality!==2||!ctx.status.refined||!ctx.status.detail)return;
 ensure(key).catch(e=>console.warn('近景预取延后',e.message))
}
const pin=annotations($('pins'),V);
let inspect=false;
let marked=true,sectionOpen=true;
function workUI(){
 const n=cur===overview||cur===solView?-1:cur-lesson,s=ctx?.status,site=sections[n],res=cur!==overview&&cur!==solView&&cur>=houses,j=cur-houses;
 $('dwelling').hidden=!res||!ctx;
 if(res&&s){
  $('wallCut').hidden=j>=8;$('roofCut').hidden=(j<8&&j!==0)||j===13;
  $('wallCut').textContent=s.cutHouse?'合回外墙':'剖开公寓';
  $('roofCut').textContent=s.openVilla?'盖回宅顶':'揭开宅顶';
  $('homePins').textContent=inspect?'隐藏标注':'显示标注';
  $('homePeople').textContent=s.people?'隐藏行人':'显示行人';
  $('homeCity').hidden=s.city;
  for(let b of ['wallCut','roofCut','homePeople'])$(b).disabled=!s.city;
  setBtn($('homePins'),inspect);
 }
 body.classList.toggle('waterworks',n>=0);
 $('lesson').hidden=n<0||res||!ctx;
 if(!ctx||n<0||res)return;
 $('lesson').classList.toggle('noStreet',!s.city);
 $('cut').hidden=!site||n===7;
 $('cut').textContent=site===2?(sectionOpen?'收起分水池':'显示分水池'):(sectionOpen?'合上剖面':'打开剖面');
 $('rain').hidden=site!==3||!sectionOpen;
 $('rain').textContent='来水 · '+(s.rate<.5?'小':s.rate>.8?'大':'中');
 $('cover').hidden=site!==3||!sectionOpen||n===7;
 $('cover').textContent=s.lid?'揭开拱顶':'盖回拱顶';
 $('trace').hidden=!site||!sectionOpen;setBtn($('trace'),s.arrows);
 $('flow').hidden=(!site||!sectionOpen)&&n!==3;
 $('flow').textContent=s.clock===null?'暂停水流':'继续流动';
 $('marks').hidden=!!site&&!sectionOpen;setBtn($('marks'),marked);
 $('surfaceBack').hidden=n!==7;
 $('lesson').dataset.section=s.section;
}
function applyLesson(n){
 const s=ctx.status;
 s.section=sectionOpen?sections[n]||0:0;
 if(s.section||n===3){s.city=true;updateOpts()}
 workUI();draw(false);
}
for(const [id,k] of [['wallCut','cutHouse'],['roofCut','openVilla'],['homePeople','people'],['homeCity','city']])click(id,()=>{if(!ctx)return;ctx.status[k]=!ctx.status[k];updateOpts();dirty()});
click('homePins',()=>{inspect=!inspect;workUI();draw(false)});
click('homeNote',()=>$('info').click());
for(let ev of ['pointerenter','focus','touchstart'])on($('area10'),ev,()=>{if(ctx)ensure('homes').catch(()=>{})},{passive:true});
click('cut',()=>{sectionOpen=!sectionOpen;applyLesson(cur-lesson)});
click('rain',()=>{const s=ctx.status;s.rate=s.rate<.5?.64:s.rate>.8?.27:1;workUI();draw(false)});
click('cover',()=>{ctx.status.lid=!ctx.status.lid;workUI();draw(false)});
click('trace',()=>{ctx.status.arrows=!ctx.status.arrows;workUI();draw(false)});
click('marks',()=>{marked=!marked;workUI();draw(false)});
click('showStreet',()=>{ctx.status.city=true;updateOpts();dirty()});
click('flow',()=>$('pauseWater').click());
click('why',()=>$('info').click());
click('surfaceBack',()=>select(lesson+5));
const poolPause=document.createElement('button');
poolPause.id='plazaPause';poolPause.hidden=true;
poolPause.style.cssText='white-space:nowrap;flex:none;display:none';
$('next').after(poolPause);
poolPause.addEventListener('click',()=>$('pauseWater').click());
function poolUI(){
 const s=ctx?.status;
 poolPause.hidden=!(s&&s.quality===2&&s.refined&&s.detail&&s.city&&!active&&cur>=22&&cur<=24);
 poolPause.style.display=poolPause.hidden?'none':'';poolPause.textContent=s?.clock==null?'暂停水流':'继续流动';
 poolPause.setAttribute('aria-pressed',String(s?.clock!=null));
}
function sync(){
 poolUI();
 workUI();
 for(const key in presets)setBtn($('ex-'+key),key===active);
 $('examRange').hidden=!active;
 $('d3').hidden=active!=='capitol';setBtn($('d3'),active==='capitol'&&range===3);
 $('prisoner').hidden=active!=='figures';
 const micro=active==='carve',unavailable=body.dataset.plates!=='ready';
 for(let k of ['d0','d1','d2','ab'])$(k).hidden=micro;
 $('which').hidden=$('swap').hidden=!micro;
 if(micro){
  $('which').value=String(range);
  const where=$('which').selectedOptions[0].textContent;
  $('label').textContent=({ultra:'最高',hd:'高清',baked:'标准',fast:'轻量'}[document.documentElement.dataset.edition]+'　/　')+where;
  $('shotName').textContent=where;
  $('note').textContent=range>11?'拖动、滚轮缩放或开启环绕，观察屋瓦、树冠与立面。':'切换上版与新版只改变局部雕刻材质。上层方形浮雕与部分柱座参考实拍，属于教学近似。铭文沿用扫描。立像可在「八尊立像」里单独切回原扫描。';
  $('swap').hidden=range>11;
  const live=ctx.status.quality===2&&ctx.status.detail&&ctx.status.refined;
  $('swap').disabled=!live||unavailable;
  $('swap').textContent=unavailable?'已回退原扫描':!live?'请开启最高画质与近景增强':ctx.status.carving?'新版 · 看上版':'上版 · 看新版';
  setBtn($('swap'),live&&ctx.status.carving&&!unavailable);
 }
 $('ex-woods').hidden=active!=='tree'&&active!=='woods';
 $('ex-woods').textContent=active==='woods'?'回广场':'沿街与山坡';
 for(let i=0;i<3;i++)$('d'+i).textContent=(active==='woods'?['沿街','林带','俯瞰']:['近','中','远'])[i];
 for(let i=0;i<3;i++)setBtn($('d'+i),range===i);
 const ref=ctx?.status.refined&&ctx.status.quality===2&&ctx.status.detail;
 $('ab').textContent=active==='temple'?'保留原材质':ref?'精修 · 切原版':'原版 · 切精修';
 $('ab').disabled=active==='temple';$('ab').classList.toggle('on',!!ref&&active!=='temple');
 if(active==='figures'){
  setBtn($('ab'),ctx.status.prisoners!==false);
  for(const k of ['d0','d1','d2'])$(k).hidden=true;
  $('prisoner').value=String(range);
  $('ab').disabled=!ref||body.dataset.statues!=='ready';
  $('ab').textContent=!ref?'请开启最高画质':body.dataset.statues!=='ready'?'沿用原扫描':ctx.status.prisoners===false?'查看新立像':'查看原扫描'
 }
 if(active==='capitol'){
  for(let j=0;j<3;j++)$('d'+j).textContent=['正立面','战车','三神'][j];
  $('ab').textContent=!ref?'请开启最高画质与近景增强':body.dataset.capitol!=='ready'?'当前为原版':ctx.status.crown===false?'查看新版':'看初版山花';
  $('ab').disabled=!ref||body.dataset.capitol!=='ready';setBtn($('ab'),ref&&ctx.status.crown!==false)
 }
 $('pauseWater').hidden=!(ref&&(active==='water'||(!active&&(cur===29||cur===30))));
 $('pauseWater').textContent=ctx?.status.clock==null?'暂停水流':'继续流动';
}
function choose(i,reset=false,key='',d=0){
 if(!ctx){renderSelection(i,reset);return}
 const own=++ticket;
 if(reset&&active){key=active;d=range}
 if(key==='carve'||key==='capitol'||key==='figures'){ctx.status.refined=true;ctx.status.detail=true;ctx.status.quality=2}
 const zone=key==='carve'||key==='figures'?'arch':key||zoneFor(i);
 const apply=()=>{
  if(own!==ticket||!ctx)return;
  if(!reset){ctx.status.crown=true;ctx.status.prisoners=true}

  if(active)views[presets[active]]=initial[presets[active]];
  if(active!=='carve'||key!=='carve'||!reset)ctx.status.carving=true;
  active=key;range=d;
  if(key)views[i]=[...initial[i].slice(0,2),...examples[key][d]];
  if(key==='water'&&!reset)ctx.status.fountain=true;
  body.dataset.example=key;body.dataset.range=d;
  renderSelection(i,reset);
  if(!key&&(i===25||i===26||i===27))warm('water');
  if(!key&&(i===32||i===33))warm('arch');
   if(!key&&i===lesson+4)warm('road');
  if(key==='figures'){
    $('label').textContent='君士坦丁凯旋门　/　'+$('prisoner').options[d].text;
    $('note').textContent='南北各四尊达契亚俘虏像，原作通常被认为出自图拉真时期。面向各立面从左到右编号。姿态参照 MM 的原照，背面与缺损处是教学推演。对照仅切换立像与其接缝。';
   }else if(key==='capitol'){
   $('label').textContent='朱庇特神庙　/　'+['正立面','四马战车','三神与鹰','马与御者'][d]+'　·　教学推演';
   $('note').textContent='参照卡比托利欧博物馆 MC0807。朱庇特居中，观者左为朱诺，右为密涅瓦。模型中朱庇特右手持雷电，脚下是展翼的鹰。颜色、战车姿态和背面为推演。';
  }else if(key&&key!=='carve'){
   $('label').textContent=({ultra:'最高',hd:'高清',baked:'标准',fast:'轻量'}[document.documentElement.dataset.edition]+'　/　')+({road:'市集铺石',water:'街泉水景',tree:'广场松柏',woods:'城郊树木',arch:'凯旋门雕刻',temple:'神庙柱廊'})[key]+'　·　'+(key==='woods'?['沿街柏树','近山林带','全城俯瞰']:['近景','中景','远景'])[d];
   $('note').textContent=({road:'沿着原有的石板接缝观察边缘倒角、踩磨和小孔。切换原版可以比较石板表面的起伏。',water:'先观察出水口与水面接触的位置，再沿池边看倒影和浸湿的石材。可以暂停水流，转动视角查看。街泉是庞贝类比示意。',woods:'在屋瓦前观察枝梢。点击林带或俯瞰，再用滚轮连续拉近山坡，比较疏密和轮廓。',tree:'从窄长的柏树向右看伞松。选择中景可以对照喷泉与斗兽场外的树冠，拖动画面检查枝叶层次。',arch:'观察顶部立像、衣纹和两侧的方形浮雕。局部结合原扫描与实拍。铭文未描字。',temple:'柱身与门框已有明显的石材层理。试做版增加了斑点，未保留。这里显示的是原作材质。'})[key];
  }
  sync();
 };
 if((zone==='homes'&&ctx&&!loaded.has('homes'))||(zone==='capitol'||zone==='water'||zone==='road'||zone==='arch')&&!loaded.has(zone)&&ctx.status.quality===2&&ctx.status.refined&&ctx.status.detail){
  const slow=setTimeout(()=>{if(own===ticket)toast(zone==='homes'?'准备公寓、商铺与庭院…':zone==='water'?'准备街泉与水面…':zone==='arch'?'正在读取原扫描细节…':zone==='capitol'?'准备山花和战车…':'准备铺石细节…')},150);
  ensure(zone).then(()=>{if(own===ticket)$('notice').classList.remove('show');apply()}).catch(err=>{
   if(own!==ticket)return;
   console.warn('精修资源',err.message);if(zone==='homes'){if(i===overview){resident=false;atlas.deferred();apply()}toast('民居分包读取失败，请再次选择');return}apply();toast('精修资源暂不可用，保留原材质。')
  }).finally(()=>clearTimeout(slow));return
 }
 apply()
}
function select(i,reset=false){choose(i,reset)}
function example(key,d=0){if(!(key in presets)||!ctx)return;hideTips();choose(presets[key],false,key,d)}
for(let key in presets){
 const b=$('ex-'+key);
 on(b,'click',()=>key==='woods'?(active==='woods'?example('tree',1):example('woods',1)):example(key,key==='figures'?2:0));
 for(const ev of ['pointerenter','focus','touchstart'])on(b,ev,()=>warm(key),{passive:true});
}
on($('which'),'change',()=>example('carve',Number($('which').value)));
click('swap',()=>{if(!ctx||active!=='carve')return;ctx.status.carving=!ctx.status.carving;sync();draw(false)});
for(let i=0;i<4;i++)click('d'+i,()=>example(active,i));
for(let id of ['v31','v32','v33','v34','v35','v36'])on($(id),'pointerenter',()=>warm('arch'));
for(const id of ['v'+(lesson+5),'v'+(lesson+6)])for(const ev of ['pointerenter','focus','touchstart'])on($(id),ev,()=>warm('road'),{passive:true});
for(let id of ['area2','v9','v10','v11'])on($(id),'pointerenter',()=>warm('capitol'));
for(let id of ['area7','v25','v29','v30'])if($(id))on($(id),'pointerenter',()=>warm(id==='area7'||id==='v25'?'road':'water'));
on($('prisoner'),'change',()=>example('figures',Number($('prisoner').value)));
 click('ab',async()=>{
 if(active==='figures'&&ctx){ctx.status.prisoners=ctx.status.prisoners===false;sync();draw(false);return}
 if(active==='capitol'&&ctx){ctx.status.crown=ctx.status.crown===false;sync();draw(false);return}
 if(!ctx)return;
 const s=ctx.status;
 if(s.refined&&s.quality===2&&s.detail)s.refined=false;
 else{
  try{await ensure(active||zoneFor(cur))}
  catch{toast('精修资源读取失败，请重试');return}
  s.quality=2;s.detail=true;s.refined=true
 }
 sync();updateOpts();dirty();
});
click('pauseWater',()=>{
 if(!ctx)return;const s=ctx.status;
 if(s.clock===null){s.clock=performance.now()*.001-s.offset;freeze=performance.now()*.001}
 else{s.offset+=performance.now()*.001-freeze;s.clock=null}
 sync();draw(false)
});
function preloadOnMove(cam){
 if(!ctx||ctx.status.quality!==2||!ctx.status.urban||!ctx.status.refined||!ctx.status.detail)return;
 // No street-level material swap during the first drag in the teaching cutaway.
 if(cur===lesson+7||((cur===lesson+5||cur===lesson+6)&&Math.hypot(cam.x+44,cam.y+93.55)<18))return;
 if(!loaded.has('capitol')&&Math.hypot(cam.x+650,cam.y-350,cam.z-91)<265)warm('capitol');
 if(!loaded.has('arch')&&Math.hypot(cam.x+93,cam.y+67.3,cam.z-14)<78)warm('arch');
 if(!loaded.has('road')&&Math.hypot(cam.x+43,cam.y+95,cam.z)<41)warm('road');
 if(!loaded.has('water')&&Math.hypot(cam.x-116.45,cam.y-32.61,cam.z)<32)warm('water');
}


function renderSelection(i,reset=false){
 if(shown!=='info')close();
 const cross=$('cross'),fade=ctx&&ctx.status.quality!==2&&pose&&i!==cur&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!body.classList.contains('clean');
 if(!fade&&cross.style.display==='block'){cross.getAnimations().forEach(a=>a.cancel());cross.style.display='none';cross.width=cross.height=1}
 if(fade){
  cross.getAnimations().forEach(a=>a.cancel());
  cross.width=canvas.width;cross.height=canvas.height;cross.getContext('2d',{alpha:false}).drawImage(canvas,0,0);
  cross.style.display='block';
 }
 cur=i;body.dataset.view=i;atlas.enter(i===overview);
 const idx=chapters.findIndex(c=>c.ids.includes(i)),{title,ids,roman}=chapters[idx];
 $('place').textContent=title;$('label').textContent='ROMA　/　'+roman+'　·　'+views[i][0];
 if(hasSpring&&i>=29&&i<archStart)$('label').textContent+='　·　庞贝类比';
 $('archCredit').hidden=i<archStart||i>=lesson;
 if(i===overview){$('place').textContent='罗马城的功能';$('label').textContent='ROMA　/　城市读图　·　教学示意'}else if(i===solView){$('label').textContent='斗兽场　/　广场巨像　·　艺术复原'}else if(i>=houses){$('label').textContent='民居　/　'+views[i][0]+'　·　教学推演'}else if(i>=lesson){
  const n=i-lesson;
  $('label').textContent=(n<5?'供水':'排水')+'　/　'+views[i][0]+'　·　'+(n===2||n===3?'庞贝类比':n===4?'原城场景':'教学示意');
 }

 $('eyebrow').textContent=title+'　'+(ids.indexOf(i)+1)+' / '+ids.length;
 $('shotName').textContent=views[i][0];$('note').textContent=notes[i];
 chapters.forEach((c,j)=>setBtn($('area'+j),j===idx));
 for(let j=0;j<views.length;j++){
  const button=$('v'+j);button.style.display=ids.includes(j)?'':'none';setBtn(button,j===i);
 }
 const rail=$('shots'),v=$('v'+i);rail.scrollLeft=v.offsetLeft-rail.offsetLeft+(v.offsetWidth-rail.clientWidth)/2;
 if(still){if(i===solView&&!still[i]){if(Array.isArray(still[22]))still[22]=unpackImage(still[22]);still[i]=still[22]}if(Array.isArray(still[i]))still[i]=unpackImage(still[i]);$('fallback').src=still[i];$('fallback').alt=title+' · '+views[i][0];return}
 if(!ctx)return;
 stopSpin();keys.clear();
 let [name,g,p,t,f,sun]=views[i];
 let point=V(...t),offset=V(...p).sub(point),dist=offset.length();
 pose={point,dist,yaw:Math.atan2(offset.x,-offset.y),pitch:Math.asin(offset.z/dist),fov:f};
 let changed=ctx.status.urban!==(i>=7)||i>=7;
 ctx.status.urban=i>=7;
 if(i>=archStart&&i<lesson&&!reset)ctx.status.arch=true;
 sectionOpen=true;
 ctx.status.home=resident||(i>=houses&&i!==overview&&i!==solView);
 ctx.status.cutHouse=[2,3,4].includes(i-houses);
 ctx.status.openVilla=false;
 ctx.status.section=sections[i-lesson]||0;
 ctx.status.lid=i===lesson+7;
 if(i>=lesson)ctx.status.city=true;
 if(i<lesson||i===overview||i===solView)ctx.status.arrows=false;
 if(i===lesson+3){ctx.status.fountain=true;spring()}
 if(hasSpring&&i>=29&&i<archStart&&!reset){ctx.status.fountain=true;spring()}
 if(autoSun){
  const hour=i>=7?sun:0;
  if(ctx.status.sun!==hour)changed=true;
  ctx.status.sun=hour;ctx.status.haze=views[i][6]??1;
 }
 if(!reset){
  
  if(i===5&&ctx.status.roof){ctx.status.roof=false;changed=true;body.dataset.topRoof='1'}
  else if(i!==5&&body.dataset.topRoof){delete body.dataset.topRoof;ctx.status.roof=true;changed=true}
  for(let [k,idx] of [['statues',2],['parade',4],['city',6]])if((i===idx||k==='city'&&i>=7)&&!ctx.status[k]){ctx.status[k]=true;changed=true}
 }
 if(changed)ctx.refresh();
 updateOpts();draw(false);
 if(fade){
  const a=cross.animate([{opacity:1},{opacity:0}],{duration:145,easing:'ease-out'});
  a.onfinish=()=>{cross.style.display='none';cross.width=cross.height=1};
 }
}
function step(dir){hideTips();select(route[(route.indexOf(cur)+dir+route.length)%route.length])}
chapters.forEach((c,i)=>click('area'+i,()=>{hideTips();select(c.ids[0])}));
click('prev',()=>step(-1));click('next',()=>step(1));
click('detail',()=>{if(!ctx)return;ctx.status.detail=!ctx.status.detail;updateOpts();dirty()});
click('sunAuto',()=>{if(!ctx)return;autoSun=!autoSun;if(autoSun){
 ctx.status.sun=cur>=7?views[cur][5]:0;ctx.status.haze=views[cur][6]??1;dirty()
}updateOpts()});
views.forEach((v,i)=>click('v'+i,()=>{hideTips();select(i)}));
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),up=V(0,0,1);
function draw(motion){
 let {point,dist,yaw,pitch,fov}=pose,cam=ctx.cam;
 let dir=V(Math.sin(yaw)*Math.cos(pitch),-Math.cos(yaw)*Math.cos(pitch),Math.sin(pitch));
 cam.position.copy(point).addScaledVector(dir,dist);
 if(cur===lesson+7){
  const h=cam.position.clone();
  h.x=clamp(h.x,-48.23,-39.78);h.y=clamp(h.y,-94.22,-92.88);
  const rise=Math.sqrt(Math.max(0.,.76*.76-(h.y+93.55)**2));
  h.z=clamp(h.z,-3.80,-3.04+rise);
  point.add(h.sub(cam.position));cam.position.copy(point).addScaledVector(dir,dist);
 }
 const floor=ctx.status.section===3?-3.995:.32;
 if(cam.position.z<floor){point.z+=floor-cam.position.z;cam.position.z=floor}
 cam.lookAt(point);
 let ratio=innerWidth/innerHeight;
 let limit=cur===overview?1.16:cur===5?1.28:cur===3?1.25:cur===2?1.22:1.49;
 let fit=Math.max(1,limit/ratio);
 cam.fov=Math.min(91,Math.atan(Math.tan(fov*Math.PI/360)*fit)*360/Math.PI);
 if(fit>1&&cam.fov>=91&&[0,5,6].includes(cur))cam.position.addScaledVector(dir,dist*(Math.tan(fov*Math.PI/360)*fit/Math.tan(91*Math.PI/360)-1));
 ctx.focus.copy(point);if(motion)preloadOnMove(cam.position);ctx.draw(motion);
 if(cur===overview)atlas.project(cam,ctx.status.city);
 pin(cur===overview||cur===solView?-1:cur-lesson,cam,cur!==overview&&cur!==solView&&(cur>=houses?inspect:marked)&&ctx.status.city&&(!sections[cur-lesson]||sectionOpen)&&!body.classList.contains('fallback'));
}
function redraw(motion=true){
 if(motion&&$('cross').style.display==='block'){
  $('cross').getAnimations().forEach(a=>a.cancel());$('cross').style.display='none';
  $('cross').width=$('cross').height=1;
 }
 if(!ctx)return;
 cancelAnimationFrame(raf);clearTimeout(refine);
 raf=requestAnimationFrame(now=>{
  const dt=Math.min(.06,(now-(prev||now-16))/1000);prev=now;
  if(spin){
     pose.yaw+=dt*.105;
     if(cur===lesson+7){
      const c=Math.cos(pose.pitch);
      pose.point.copy(ctx.cam.position).addScaledVector(V(Math.sin(pose.yaw)*c,-Math.cos(pose.yaw)*c,Math.sin(pose.pitch)),-pose.dist)
     }
    }
  if(keys.size){
   const dx=Number(keys.has('d'))-Number(keys.has('a')),dy=Number(keys.has('w'))-Number(keys.has('s')),dz=Number(keys.has('e'))-Number(keys.has('q'));
   const speed=dt*clamp(pose.dist*.22,3.8,45),cs=Math.cos(pose.yaw),sn=Math.sin(pose.yaw);
   pose.point.addScaledVector(V(dx*cs-dy*sn,dx*sn+dy*cs,dz),speed);
  }
  draw(motion);
  if(spin||keys.size)redraw(true);
  else if(motion)refine=setTimeout(()=>draw(false),165);
 });
}
function stopSpin(){if(!spin)return;spin=false;$('spin').innerHTML=icon('spin')+'<span>环绕</span>';setBtn($('spin'),false);redraw(false)}
click('spin',()=>{if(!ctx)return;hideTips();if(spin){stopSpin();return}spin=true;setBtn($('spin'),true);$('spin').innerHTML=icon('pause')+'<span>暂停</span>';redraw()});
function zoom(factor){
 stopSpin();hideTips();if(cur===lesson+7)pose.fov=clamp(pose.fov*factor,29,85);else pose.dist=clamp(pose.dist*factor,.45,1120);redraw();
}
function pan(dx,dy){
 let scale=2*pose.dist*Math.tan(ctx.cam.fov*Math.PI/360)/innerHeight;
 let horiz=V().setFromMatrixColumn(ctx.cam.matrixWorld,0),vertical=V().setFromMatrixColumn(ctx.cam.matrixWorld,1);
 pose.point.addScaledVector(horiz,-dx*scale).addScaledVector(vertical,dy*scale);
}
function rotate(dx,dy,look=false){
 if(cur===lesson+7)look=true;
 let k=3.7/Math.max(innerHeight,450),dir=look?-1:1;
 pose.yaw-=dx*k*dir;pose.pitch=clamp(pose.pitch+dy*k*dir,-1.556,1.5700);
 if(look)pose.point.copy(ctx.cam.position).addScaledVector(V(Math.sin(pose.yaw)*Math.cos(pose.pitch),-Math.cos(pose.yaw)*Math.cos(pose.pitch),Math.sin(pose.pitch)),-pose.dist);
}
function drag(e){
 if(!ptr.has(e.pointerId))return;
 let a=ptr.get(e.pointerId),b={x:e.clientX,y:e.clientY,btn:a.btn};
 ptr.set(e.pointerId,b);
 if(ptr.size>1){
  let o=[...ptr.values()].find(x=>x!==b);
  let r=Math.hypot(o.x-a.x,o.y-a.y)/Math.max(2,Math.hypot(o.x-b.x,o.y-b.y));
  zoom(clamp(r,.65,1.5));pan((b.x-a.x)*.5,(b.y-a.y)*.5);
 }else if(a.btn===2||e.ctrlKey)pan(b.x-a.x,b.y-a.y);
 else rotate(b.x-a.x,b.y-a.y,e.shiftKey||a.btn===1);
 redraw();
}
on(canvas,'contextmenu',e=>e.preventDefault());
on(canvas,'pointerdown',e=>{
 if(!ctx)return;hideTips();stopSpin();canvas.setPointerCapture(e.pointerId);ptr.set(e.pointerId,{x:e.clientX,y:e.clientY,btn:e.button})
});
on(canvas,'pointermove',drag);
for(let ev of ['pointerup','pointercancel','lostpointercapture'])on(canvas,ev,e=>ptr.delete(e.pointerId));
on(canvas,'wheel',e=>{e.preventDefault();if(ctx)zoom(Math.exp(clamp(e.deltaY*(e.deltaMode?16:1)*.00145,-.34,.34)))},{passive:false});
on(canvas,'dblclick',e=>{
 if(!ctx)return;
 let t=ctx.pick(e.clientX,e.clientY);if(!t)return;
 let off=ctx.cam.position.clone().sub(t),r=off.length();
 pose.point=t;pose.dist=clamp(r*.58,.55,750);pose.yaw=Math.atan2(off.x,-off.y);pose.pitch=Math.asin(off.z/r);redraw(false)
});
click('zoomIn',()=>zoom(.78));click('zoomOut',()=>zoom(1.28));click('reset',()=>select(cur,true));
for(let key of Object.keys(layers))click(key,()=>{
 if(key==='city'&&cur===lesson+7&&ctx.status.city){toast('请先回到街面，再隐藏街区');return}
 ctx.status[key]=!ctx.status[key];if(key==='arch'&&ctx.status[key])ctx.status.city=true;if(key==='fountain'&&ctx.status[key]){ctx.status.city=true;spring();if(cur<7)toast('请选择街市分区的街泉机位查看')}if(key==='roof')delete body.dataset.topRoof;updateOpts();dirty();
});
click('all',()=>{for(let k in layers)ctx.status[k]=true;delete body.dataset.topRoof;if(hasSpring)spring();updateOpts();dirty()});
for(let k of ['sun','quality'])all('#'+k+' button').forEach((b,i)=>on(b,'click',()=>{
 if(k==='sun')autoSun=false;ctx.status[k]=i;updateOpts();if(k==='sun'){dirty()}else redraw(false)
}));
on($('bright'),'input',()=>{let n=$('bright').value;ctx.status.bright=n/100;$('value').textContent=n+'%';redraw()});
on($('haze'),'input',()=>{autoSun=false;setBtn($('sunAuto'),false);let n=$('haze').value;ctx.status.haze=n/100;$('hazeValue').textContent=n+'%';redraw(false)});
click('capture',()=>{
 if(!ctx)return;
 stopSpin();draw(false);canvas.toBlob(blob=>{
  if(!blob)return toast('保存失败，请重试');
  let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='罗马城_'+views[cur][0]+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 },'image/png')
});
function clean(){close();if(body.classList.toggle('clean'))toast('按 H 或点击右上角恢复界面');else $('notice').classList.remove('show')}
click('clean',clean);click('return',clean);
async function fullscreen(){
 try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen()}catch{toast('可按 F11 进入浏览器全屏')}
}
click('full',fullscreen);on(document,'fullscreenchange',()=>{$('full').innerHTML=icon(document.fullscreenElement?'exit':'screen');redraw(false)});
on(window,'resize',()=>redraw(false));
on(window,'keydown',e=>{
 if(e.target.tagName==='SELECT')return;let k=e.key.toLowerCase();if(e.altKey||e.ctrlKey||e.metaKey||!body.dataset.ready)return;
 if(e.target.tagName!=='INPUT'&&(k==='arrowright'||k==='arrowleft')){e.preventDefault();if(!e.repeat)step(k==='arrowright'?1:-1);return}
 if(k==='escape'){close();body.classList.remove('clean');stopSpin()}
 if(k==='f'&&!e.repeat)fullscreen();
 if(k==='h'&&!e.repeat)clean();
 if(k==='?'&&!e.repeat)close(shown==='help'?null:'help');
 if(/^[1-7]$/.test(k)&&!e.repeat)select(+k-1);
 if(!ctx)return;
 if(k==='r'&&!e.repeat)select(cur,true);
 if(k==='+'||k==='=')zoom(.84);if(k==='-')zoom(1.19);
 if(['w','a','s','d','q','e'].includes(k)&&!keys.has(k)){keys.add(k);stopSpin();redraw()}
});
on(window,'keyup',e=>{if(keys.delete(e.key.toLowerCase()))redraw()});on(window,'blur',()=>{keys.clear();ptr.clear();if(spin)stopSpin()});
on(canvas,'webglcontextlost',e=>{e.preventDefault();backup('显卡连接中断')});
const atlas=district(j=>{hideTips();select(j)});
function backup(why){
 close();$('cross').style.display='none';ptr.clear();spin=false;keys.clear();clearTimeout(refine);cancelAnimationFrame(raf);ctx=null;
 if(!$('still')){progress(0,'加载失败，请使用支持 WebGL 2 的浏览器');return}
 still=JSON.parse($('still').textContent);
 body.classList.add('fallback');$('backup').textContent=why+'，当前为静态预览。开启浏览器硬件加速后重新打开即可交互。';
 select(cur);ready();
}
(async()=>{
 try{
  const key=params.get('sample'),d=Number(params.get('range'))||0;
  ctx=await setup(progress,Object.hasOwn(presets,key)?key==='arch'||key==='carve'||key==='figures':zoneFor(start)==='arch');
  window.__audit=ctx;
  if(resident && (start<houses||start===overview||Object.hasOwn(presets,key))){
   progress(95,'准备公寓、商铺与列柱庭院');
   await ensure('homes').catch(()=>{resident=false;atlas.deferred();toast('暂时显示普通街区。选择民居可重试。')});
  }
  if(Object.hasOwn(presets,key)){await ensure(key).catch(()=>{});example(key,examples[key][d]?d:0)}
  else{const zone=zoneFor(start);if(zone==='homes')await ensure(zone);else if(zone)await ensure(zone).catch(()=>{});select(start)}
  ready()
 }
 catch(e){console.warn(e.message);backup('三维视图不可用')}
})();



