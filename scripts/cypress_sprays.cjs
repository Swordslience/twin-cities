// Generate a mip-safe branch texture for the garden's fine foliage.
const sharp=require('sharp'), path=require('node:path');
let seed=67213;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const w=2048, data=Buffer.alloc(w*w*4);
for(let i=0;i<data.length;i+=4){data[i]=71;data[i+1]=93;data[i+2]=51;}
const end=([x,y],a,l)=>[x+Math.cos(a)*l,y-Math.sin(a)*l];
function line([x,y],[u,v],width,c){
 const dx=u-x,dy=v-y, len=Math.hypot(dx,dy),radius=width*.5;
 const n=Math.max(1,Math.ceil(len));
 for(let i=0;i<=n;i++){
  const a=x+dx*i/n,b=y+dy*i/n,r=radius*(1-.73*i/n);
  for(let iy=Math.floor(b-r);iy<=b+r+1;iy++)for(let ix=Math.floor(a-r);ix<=a+r+1;ix++){
   if(ix<0||iy<0||ix>=w||iy>=w)continue;
   const d=Math.hypot(ix-a,iy-b);
   if(d>r+.39)continue;
   const j=4*(iy*w+ix);
   data[j]=c[0];data[j+1]=c[1];data[j+2]=c[2];data[j+3]=255;
  }
 }
}
function shoot(from,a,l,order,tone) {
 const tip=end(from,a,l), n=[0,6,8,9,16][order];
 const shade=tone*(.89+.24*rand());
 const color=order>2?[84,68,44]:[69*shade,94*shade,52*shade];
 line(from,tip,[3,6,10,13,20][order],color);
 for(let i=0;i<n;i++){
  const t=(i+.25+rand()*.52)/n, stem=end(from,a,l*t);
  const s=i%2?1:-1,dir=a+s*(.38+.54*rand())*(1.24-t*.52)+(1.57-a)*.16;
  const size=l*(.47+.26*rand())*(1-t*.71);
  if(order>1)shoot(stem,dir,size*(order===4?.77:.94),order-1,shade*(.89+t*.27));
  else{
   const c=shade*(.80+.46*rand()+t*.19);
   const top=end(stem,dir,size*.99);
   line(stem,top,5+rand()*5,[77*c,107*c,54*c]);
   for(let k=1;k<6;k++){
    const off=end(stem,dir,size*k/6);
    line(off,end(off,dir+(k%2?1:-1)*.33,8+rand()*17),4,[86*c,113*c,56*c]);
   }
  }
 }
}
shoot([1014,2040],1.60,1680,4,.86);
shoot([1023,1990],1.24,1070,4,.92);
shoot([1012,1950],1.94,970,4,1.01);
for(const [d,n] of [['pbr',1536],['pbr_fast',768]])sharp(data,{raw:{width:w,height:w,channels:4}}).resize(n).webp({quality:94,alphaQuality:99}).toFile(path.join(__dirname,'../assets/textures',d,'fc_scale_leaf.webp'));
