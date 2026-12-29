// Coordinates refer to the teaching model. They do not delineate administrative boundaries.
const zones=[
 ['公共娱乐','斗兽场',[0,0,42],108,-14,'放大拱门，再看场内的分层看台。大批观众怎样从街道进入不同高度的座位？',[[1,'外墙入口'],[4,'场内仪仗'],[31,'门前广场']]],
 ['宗教祭祀','神庙',[-211,0,27],-118,-37,'比较围廊和台阶，再转向山顶。两处神庙怎样利用开敞空间与地势突出主殿？',[[12,'神庙围廊'],[9,'山顶神庙'],[11,'三神山花']]],
 ['公共生活','浴场',[0,220,42],68,-62,'从穹顶辨认浴场的范围。这样大的公共建筑怎样取得和使用水？沿着供水设施寻找答案。',[[15,'浴场全景'],[41,'浴场用水'],[18,'引水渠']]],
 ['居住','公寓与宅院',[-96,97,16],-60,-89,'从街面走上公寓，再进入列柱庭院。多层租屋和庭院住宅分别怎样安排采光、通行与起居？',[[46,'临街公寓'],[47,'租屋剖面'],[55,'列柱庭院']]],
 ['商业交易','街市',[-42,-99,3],-102,51,'在摊位和店铺之间找出一条运货路线。沿街做买卖与楼上居住怎样共用同一栋楼？',[[25,'街边摊位'],[50,'沿街商铺'],[58,'阳台望城']]],
 ['城市设施','供水与排水',[26,-247,49],99,-49,'从高架水槽追踪到街泉。再剖开街道，看看路面积水和污水流向哪里。供水和排水有哪些区别？',[[37,'渠顶剖面'],[40,'街泉供水'],[43,'雨水汇入'],[44,'地下暗渠']]]
];
export function district(jump){
 const root=document.getElementById('zoning');
 root.innerHTML='<div class="zPins"><svg aria-hidden="true">'+zones.map(()=>'<g><path/><circle r="4"/></g>').join('')+'</svg>'+zones.map(([k,n],i)=>'<button data-at="'+i+'">'+n+'</button>').join('')+'</div><article class="glass"><div class="zTop"><span>城市功能</span><button id="zToggle" aria-expanded="true">收起</button></div><div id="zInside"><div class="zEra">这里把不同时期的建筑放在同一幅图上，部分街区和建筑朝向经过调整。<details><summary>读图范围</summary>从公元 1 世纪的斗兽场到 4 世纪的凯旋门，图钉仅标示观察点。凯旋门和广场按展示需要调整。台伯河、城墙和罗马广场未完整呈现，请配合教材平面图判断方位。</details></div><div class="zActions">'+zones.map(([k,n],i)=>'<button data-at="'+i+'">'+k+'</button>').join('')+'</div><section aria-live="polite" id="zDetail"></section><details><summary>与明清北京对读</summary>在北京城图上指一指宫城与中轴线。在罗马找出斗兽场、浴场与神庙。两城怎样组织公共活动，又怎样满足街坊的日常需要？</details></div></article>';
 const homePrompt=zones[3][5];
 function deferred(){
  zones[3][5]='此处标出民居示意位置，点下方机位，加载推演街区。比较多层租屋和庭院住宅的采光与通行方式。';
  const pin=root.querySelector('.zPins [data-at="3"]');pin.textContent='民居位置';
 }
 if(!['ultra','hd'].includes(document.documentElement.dataset.edition))deferred();
 const detail=root.querySelector('#zDetail'),pins=root.querySelector('.zPins'),marks=[...pins.querySelectorAll('g')],buttons=[...pins.querySelectorAll('button')],card=root.querySelector('article'),toggle=root.querySelector('#zToggle');
 function pick(i){
  root.querySelectorAll('[data-at]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.at===i));
  const [k,n,,,,text,links]=zones[i];
  detail.innerHTML='<h2>'+n+'</h2><p>'+text+'</p><div>'+links.map(([j,t])=>'<button data-jump="'+j+'">'+t+' ↗</button>').join('')+'</div>';
 }
 root.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.jump){jump(+b.dataset.jump);return}
  const open=b!==toggle||toggle.getAttribute('aria-expanded')==='false';
  toggle.textContent=open?'收起':'展开';toggle.setAttribute('aria-expanded',open);root.querySelector('#zInside').hidden=!open;
  if(b.dataset.at!==undefined)pick(+b.dataset.at)
 });
 pick(0);let last;
 const ui={deferred,loaded(){zones[3][5]=homePrompt;buttons[3].textContent='公寓与宅院'},
 enter(on){root.hidden=!on;if(on&&buttons[3].getAttribute('aria-pressed')==='true')pick(3)},
 project(cam,city){
  last=[cam,city];pins.hidden=!city;if(!city)return;
  const w=innerWidth,h=innerHeight,small=w<860||h<580,box=card.getBoundingClientRect(),occupied=[],scale=Math.min(1.15,w/1320,h/770);
  for(let i=0;i<zones.length;i++){
   let [,,xyz,dx,dy]=zones[i],v=cam.position.clone().set(...xyz).project(cam),g=marks[i],b=buttons[i],x=(v.x+1)*w/2,y=(1-v.y)*h/2;
   const hide=()=>{g.style.display='none';b.hidden=true};
   if(Math.abs(v.z)>1||x<4||y<5||x>w-4||y>h-125){hide();continue}
   let cx=Math.max(50,Math.min(w-80,x+dx*scale)),cy=Math.max(99,Math.min(h-180,y+dy*scale));
   if(small){cx=x;cy=y}
   if(!small&&cx<box.right+48&&cy>box.top-18&&cy<box.bottom+18)cx=box.right+52;
   if(small&&cy>box.top-14&&cx<box.right+30||occupied.some(([a,t])=>Math.abs(a-cx)<(small?24:100)&&Math.abs(t-cy)<37)||cx>w-50||cy<66){hide();continue}
   occupied.push([cx,cy]);b.hidden=false;b.style.transform='translate('+cx+'px,'+cy+'px) translate(-50%,-50%)';
   g.style.display=small?'none':'';g.firstChild.setAttribute('d','M'+x+' '+y+'L'+cx+' '+cy);g.lastChild.setAttribute('cx',x);g.lastChild.setAttribute('cy',y)
  }
 }};
 new ResizeObserver(()=>{if(!root.hidden&&last)ui.project(...last)}).observe(card);
 return ui;
}
