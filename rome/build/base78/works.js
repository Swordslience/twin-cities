// Locations illustrate construction principles. They do not map excavated routes.
export const course=[
 ['渠顶剖面',[35.27,-258.97,59.8],[30,-247.46,52.68],39,0,.57,'拱券把水道托过低地。点「合上剖面」对比原来的渠顶，再打开，看覆盖板下方留出的水道。此处只展示一条水槽，内构与坡向为教学示意。'],
 ['顺坡输水',[26.06,-250.76,56.78],[30.2,-247.38,52.66],45,1,.42,'水由较高处向较低处流。水道通常只需缓坡，画面为便于观察放大了局部坡度。亮色箭头可以开关，不表示测得的流速。'],
 ['分水池',[4.69,-120.88,6.51],[0,-111,.09],42,0,.72,'借庞贝分水设施作类比。水进入有盖分水池，再由管道送往街泉、浴场等用水点。模型拿掉屋顶以便俯视。三支管的去向、材料色泽与池址仅为示意。'],
 ['街泉供水',[112.04,29.62,1.64],[116.58,32.65,-.19],41,0,1,'供水管从上游引来清水。观察水从出水口落入石池，想一想水位较高的分水设施为什么可以给街泉供水。街泉采用庞贝风格类比。'],
 ['浴场用水',[-73.8,106.7,52.4],[0,207,20],49,0,.59,'公共浴场也需要大量供水。街泉与浴场是不同用水点，两者可以分别从供水网取水。这里展示已有的浴场外观，未推定它的地下管线。'],
 ['街道剖面',[-40.72,-102.21,8.56],[-44,-93.55,-2.04],44,0,.8,'路面以下依次是铺石、基层和土层。路面积水和部分生活污水可经支沟汇入位置更低的暗渠。窗口位于本场景集市街道下，仅示意古罗马的排水原理。'],
 ['雨水汇入',[-47.45,-97.56,3.75],[-44.47,-92.84,-2.59],43,0,.78,'点击「来水」切换小、中、大三种示意，观察支沟与主渠水位的变化。雨水从路面经支沟落入暗渠，再沿渠底向低处流动。拱券把上方道路的荷载传向两侧。打开或收起拱顶对比。'],
 ['拱下暗渠',[-48.02,-93.92,-3.51],[-42.46,-93.35,-3.22],66,0,.7,'拖动可在渠内环视，滚轮调节视野。观察拱顶、两侧砌体和底部水流。较大的暗渠可容人进入清淤、检修。古罗马大排水渠汇集积水与污水，古时通向台伯河。本段为构造示意。']
];
export const sections=[1,1,2,0,0,3,3,3];
const A=[30,-247.46,51.875],D=[-44,-93.55,-.785],B=[0,-111,-.781];
import {points} from './domestic.js';
const labels=[
 [A,['盖板',-4.17,0,2.24,-64,-54],['防水衬层',.94,.727,1.29,50,-72],['输水槽',-.59,-.02,.629,-69,58]],
 [A,['来水',-1.68,0,.64,-74,-47],['衬层',.28,.735,1.17,-33,-76],['下游',2.57,0,.61,74,-45]],
 [B,['引水口',0,.829,2.024,86,-40],['分水池',-1.52,.23,1.106,-74,-45],['供水管',1.43,-2.4,.77,89,-35]],
 [[0,0,0],['出水口',117.05,32.47,.22,78,-57],['蓄水石池',116.08,32.03,-.27,-70,56]],
 [[0,0,0],['公共浴场',0,204,28,60,-69]],
 [D,['路面铺石',2.58,3.14,.03,62,-44],['进水口',-.83,2.07,.04,-77,-61],['排水暗渠',-.21,-.21,-3.32,74,-42],['砖石拱券',3.08,-.32,-1.02,54,53]],
 [D,['石条进水口',-.83,2.11,.03,98,28],['支沟',-.83,1.19,-1.977,86,-34],['主渠',.25,.1,-3.36,74,53]],
 [D,['拱顶',-1,0,-1.26,-48,56],['支沟来水',-.83,.8,-2.79,-69,-45],['渠底水流',-.17,.12,-3.33,79,-25]]
];
labels.push(...points);
export function annotations(root,V){
 let id=-1,pins=[];
 return (n,cam,show)=>{
  if(!show||n<0){root.hidden=true;return}
  root.hidden=false;
  if(n!==id){
   root.replaceChildren();id=n;
   const [origin,...items]=labels[n];
   pins=items.map(([label,x,y,z,dx,dy])=>{
    const el=document.createElement('div');el.className='pin';
    const line=document.createElement('i'),text=document.createElement('span');text.textContent=label;
    el.append(line,text);root.append(el);
    return {el,line,text,p:V(origin[0]+x,origin[1]+y,origin[2]+z),dx,dy}
   })
  }
  const scale=Math.max(.48,Math.min(1,innerHeight/859,innerWidth/1220));
  const avoid=[];
  for(let {el,line,text,p,dx,dy}of pins){
   let v=p.clone().project(cam),x=innerWidth*(1+v.x)*.5,y=innerHeight*(1-v.y)*.5;
   dx*=scale;dy*=scale;
   const tx=x+dx,ty=y+dy,space=innerWidth<680?89:141;
   const hide=Math.abs(v.z)>1||Math.abs(v.x)>.99||Math.abs(v.y)>.99||tx<55||tx>innerWidth-55||ty<(innerWidth<490?164:79)||ty>innerHeight-space-18||avoid.some(([a,b])=>Math.abs(a-tx)<98&&Math.abs(b-ty)<30);
   el.hidden=hide;if(hide)continue;avoid.push([tx,ty]);
   el.style.transform='translate('+x+'px,'+y+'px)';
   line.style.cssText='width:'+Math.hypot(dx,dy)+'px;transform:rotate('+Math.atan2(dy,dx)+'rad)';
   text.style.cssText='left:'+dx+'px;top:'+dy+'px';
  }
 }
}

