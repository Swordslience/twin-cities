import {place as placeRow,finish as finishRows} from './tc_instance_rows.js';
import {dressAxis,roundel} from './tc_axis.js';
import * as T from '../vendor/three/build/three.module.js';

// Each template has its own local origin. X runs along the facade, Y is
// vertical, +Z points out of the building. All profiles are in metres.
const pi=Math.PI, tau=2*pi, sin=Math.sin, cos=Math.cos;
const jade=0x275652, teal=0x183f3a, blue=0x202f46, indigo=0x142632,
      lacquer=0x901e17, red=0x451a15, vermilion=0x63221b, ink=0x3c2019,
      gilt=0xebb353, brass=0xb17b32, bronze=0x785027,
      marble=0xbebbb5, ash=0xa49f95, chalk=0xcac5bb, shade=0x877f75;
const stonePalette = new Set([marble,chalk,ash,shade]);
const pigments = new Set([jade,teal,blue,indigo]);
const metals = new Set([gilt,brass,bronze]);

// Bake each template once, including its painted end grain and metal leaf.
// Indexed normals are retained on turned surfaces and split on chamfers.
class Work {
  p=[]; n=[]; c=[]; i=[]; metal=[];
  part(g,color,x=0,y=0,z=0,rx=0,ry=0,rz=0) {
    const tint=new T.Color(color), offset=this.p.length/3;
    if(rx)g.rotateX(rx);
    if(ry)g.rotateY(ry);
    if(rz)g.rotateZ(rz);
    const {position:p,normal:n}=g.attributes;
    for(let k=0;k<p.count;k++) {
      this.p.push(p.getX(k)+x,p.getY(k)+y,p.getZ(k)+z);
      this.n.push(n.getX(k),n.getY(k),n.getZ(k));
      this.c.push(tint.r,tint.g,tint.b);
      this.metal.push(stonePalette.has(color) ? -1 : pigments.has(color) ? -2 : metals.has(color) ? (color===bronze ? .58 : .84) : 0);
    }
    if(g.index) for(const ix of g.index.array)this.i.push(offset+ix);
    else for(let k=0;k<p.count;k++)this.i.push(offset+k);
    g.dispose();
  }
  box(x,y,z,w,h,d,color,rz=0,rx=0){
    this.part(new T.BoxGeometry(w,h,d),color,x,y,z,rx,0,rz);
  }
  globe(x,y,z,a,b,c,color,n=10,rot=0) {
    this.part(new T.SphereGeometry(1,n,Math.max(4,Math.floor(n*.58))).scale(a,b,c),color,x,y,z,0,0,rot);
  }
  edge(x,y,z,r,t,color,sx=1,sy=1,seg=32,rot=0) {
    this.part(new T.TorusGeometry(r,t,7,seg).scale(sx,sy,1),color,x,y,z,rot);
  }
  line(path,r,color,sides=6,segments=12,close=false) {
    const spline=new T.CatmullRomCurve3(path.map(q=>new T.Vector3(...q)),close);
    this.part(new T.TubeGeometry(spline,segments,r,sides,close),color);
  }
  profile(points,d,color,x,y,z,rotate=false,bevel=.006) {
    const sh=new T.Shape(points.map(v=>new T.Vector2(...v)));
    const g=new T.ExtrudeGeometry(sh,{depth:d-2*bevel,bevelEnabled:!!bevel,bevelSize:bevel,
      bevelThickness:bevel,bevelSegments:1,curveSegments:3});
    g.translate(0,0,bevel-d*.5);
    this.part(g,color,x,y,z,0,rotate?-pi/2:0);
  }
  rod(a,b,r,color,n=10,r2=r) {
    const A=new T.Vector3(...a),B=new T.Vector3(...b);
    const center=A.clone().lerp(B,.5),g=new T.CylinderGeometry(r2,r,A.distanceTo(B),n);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),B.sub(A).normalize()));
    this.part(g,color,...center.toArray());
  }
  finish(){
    const g=new T.BufferGeometry();
    for(const [attr,data,stride] of [['position',this.p,3],['normal',this.n,3],['color',this.c,3],['leafMetal',this.metal,1]])
      g.setAttribute(attr,new T.Float32BufferAttribute(data,stride));
    g.setIndex(this.i);
    g.computeBoundingSphere();
    return g;
  }
}

function bracket(fine, head) {
  const w=new Work();
  // The flared dou is rebated to take the transverse gong. Qiao and
  // descending ang are extruded in the perpendicular plane.
  function block(x,y,z,r){
    w.part(new T.CylinderGeometry(r*.73,r*.52,r*.335,4,1,false,pi/4),teal,x,y+r*.165,z);
    w.box(x,y+r*.414,z,r*1.05,r*.17,r*1.05,jade);
    if(fine) {
      w.box(x,y+r*.26,z,r*.99,.014,r*.99,brass);
      for(const s of [-1,1])w.box(x+s*r*.38,y+r*.568,z,r*.24,r*.16,r,blue);
    }
  }
  function bow(y,z,span,c){
    const q=span/2;
    const arm=[[-q,.134],[-q,.071],[-q+.073,.066],[-q+.102,.023],
      [-q+.159,.012],[-q+.212,-.054],[-.153,-.078],[.153,-.078],
      [q-.212,-.054],[q-.159,.012],[q-.102,.023],[q-.073,.066],[q,.071],[q,.134]];
    w.profile(arm,.17,c,0,y,z,false,fine?.006:0);
    if(fine) {
      w.box(0,y+.112,z+.088,span-.035,.012,.012,gilt);
      for(const s of [-1,1]){
        w.line([[s*(q-.037),y+.085,z+.089],[s*(q-.142),y+.05,z+.089],
          [s*(q-.224),y-.021,z+.089],[s*.14,y-.043,z+.089]],.009,brass,4,6);
        w.globe(s*(q-.17),y+.075,z+.088,.038,.015,.009,jade,6);
      }
    }
    for(const s of [-1,1])block(s*(q-.117),y+.139,z,.183);
  }
  block(0,-.036,.032,head?.418:.35);
  bow(.235,.058,.84,blue);
  w.profile([[-.22,.256],[.65,.256],[.65,.169],[.567,.153],[.489,.092],[.40,.069],[-.22,.069]],.175,teal,0,0,0,true);
  block(0,.256,.459,.255);
  bow(.454,.479,1.13,teal);
  // Slanted beak, horizontal bearing, upturned grasshopper nose.
  w.profile([[-.13,.473],[.795,.473],[.911,.405],[1.01,.211],[.968,.194],
    [.774,.306],[.61,.321],[-.13,.321]],.165,blue,0,0,0,true);
  w.profile([[.934,.359],[1.006,.213],[.972,.202],[.896,.252]],.17,gilt,0,0,0,true,.002);
  block(0,.473,.722,.245);
  bow(.666,.762,1.34,blue);
  w.profile([[.18,.785],[1.022,.785],[1.127,.733],[1.178,.666],[1.135,.615],
    [1.054,.639],[1.003,.568],[.902,.568],[.89,.604],[.18,.604]],.198,jade,0,0,0,true);
  w.box(0,.69,1.114,.203,.11,.024,brass);
  w.box(0,.12,.018,.325,.017,.289,brass);
  if(fine) {
    // Key fret, painted end grain and underside borders of the projecting arms.
    for(const s of [-1,1]){
      w.box(s*.071,.067,.30,.014,.012,.414,brass);
      w.box(s*.052,.318,.52,.012,.01,.40,jade);
      w.box(s*.073,.601,.77,.016,.011,.22,brass);
      w.line([[s*.21,.245,.144],[s*.27,.26,.15],[s*.298,.296,.15],
        [s*.268,.306,.15],[s*.249,.288,.15]],.009,jade,5,9);
    }
    w.box(0,.189,.652,.139,.077,.018,jade);
    w.edge(0,.196,.669,.024,.006,gilt,1.45,1,12);
    w.edge(0,.058,.338,.036,.008,brass,1,1.8,14,pi/2);
    w.globe(0,.05,.338,.023,.013,.032,jade,7);
    w.box(0,.279,.082,.411,.014,.15,blue);
  }
  w.box(0,.682,1.134,.147,.068,.022,red);
  if(fine) {
    w.edge(0,.677,1.152,.028,.007,gilt,1.27,.84,14);
    w.globe(0,.677,1.151,.017,.017,.014,gilt,8);
    for(const side of [-1,1]){
      w.box(side*.098,.72,.86,.015,.022,.35,gilt);
      w.line([[side*.085,.419,.45],[side*.085,.412,.745],[side*.085,.349,.857],[side*.085,.246,.964]],.01,gilt,5,9);
      if(head)w.rod([side*.127,.21,.069],[side*.481,.635,.755],.074,teal,4,.065);
    }
  }
  return w.finish();
}

function rafter(fine){
  const lacquer=0x521817;
  const w=new Work();
  if(!fine){
    w.box(0,0,-.498,.98,.059,.996,red);
    w.box(0,-.161,-.601,.55,.148,.778,lacquer,0,.029);
    w.box(0,-.15,-.212,.54,.141,.027,teal);
    w.box(0,-.085,-.21,.42,.122,.46,vermilion,0,-.11);
    w.box(0,-.059,.017,.433,.12,.014,jade);
    return w.finish();
  }
  // Negative Z is inboard. Wide, thin boarding behind a round common
  // rafter and a square flying rafter. The tail has its own cut end.
  w.box(0,.004,-.50,.986,.07,1.025,red,0,.032);
  w.box(.463,-.036,-.50,.032,.014,1,ink,0,.032);
  w.rod([0,-.192,-1.02],[0,-.164,-.236],.087,lacquer,10,.082);
  w.rod([0,-.164,-.235],[0,-.164,-.211],.083,jade,12);
  w.rod([0,-.164,-.21],[0,-.164,-.203],.049,brass,12);
  w.box(0,-.083,-.223,.433,.118,.468,vermilion,0,-.107);
  w.box(0,-.059,.011,.453,.128,.021,teal,0,-.107);
  w.box(0,-.057,.024,.312,.091,.009,brass);
  w.box(0,-.057,.031,.236,.065,.009,blue);
  if(fine){
    w.globe(0,-.058,.043,.069,.019,.009,gilt,8);
    w.box(0,-.098,-.16,.454,.024,.041,brass);
    w.box(0,-.105,-.178,.46,.113,.023,teal);
  }
  // Cross section expands independently of board pitch and run.
  const g=w.finish(),v=g.attributes.position;
  for(let i=0;i<v.count;i++){
    if(Math.abs(v.getX(i))<.09 && v.getY(i)<-.074 && v.getZ(i)<-.198)
      v.setX(i,v.getX(i)*3.38);
  }
  g.computeBoundingSphere();
  return g;
}

function lintel(fine){
  const w=new Work();
  w.box(0,.71,.826,.999,.136,.203,teal);
  w.box(0,.311,.229,.998,.13,.195,indigo);
  w.box(0,.479,.506,.998,.089,.162,blue);
  w.box(0,.446,.594,.998,.014,.027,brass);
  w.box(0,.071,.133,.999,.122,.245,teal);
  w.box(0,.036,.26,.999,.023,.034,brass);
  w.box(0,.773,.93,1,.032,.029,brass);
  w.box(0,.635,.921,1,.032,.05,red);
  w.box(0,.347,.341,.999,.175,.125,indigo);
  if(fine) w.box(0,.29,.406,1,.022,.016,brass);
  return w.finish();
}

function coffer(fine){
  const w=new Work();
  w.box(0,.08,0,.994,.135,.991,indigo);
  const field=new T.PlaneGeometry(.756,.756);
  const start=w.metal.length;
  w.part(field,indigo,0,.003,0,pi/2);
  w.metal.fill(-3,start);
  for(const s of [-1,1]) {
    w.box(0,-.033,s*.466,.988,.128,.058,teal);
    w.box(s*.463,-.038,0,.069,.134,.872,blue);
    w.box(s*.421,-.042,0,.014,.023,.866,brass);
    w.box(0,-.042,s*.425,.851,.023,.016,brass);
    if(fine){
      w.box(s*.377,-.009,0,.031,.04,.781,jade);
      w.box(0,-.008,s*.374,.72,.041,.032,jade);
    }
  }
  if(fine) {
    for(const s of [-1,1])for(const t of [-1,1]){
      w.line([[s*.12,-.015,t*.324],[s*.27,-.015,t*.317],[s*.319,-.015,t*.246],
      [s*.299,-.015,t*.184],[s*.271,-.015,t*.207],[s*.293,-.015,t*.235]],.008,brass,4,9);
    }
    w.edge(0,-.009,0,.253,.009,brass,1,1,28,pi/2);
    w.edge(0,-.013,0,.282,.009,teal,1,1,32,pi/2);
    w.edge(0,-.013,0,.311,.004,brass,1,1,40,pi/2);
  }
  return w.finish();
}

function ring(fine) {
  const w=new Work();
  const N=fine?48:24;
  // Pierced lobed escutcheon and an eye supporting a tapered pear ring.
  w.rod([0,0,-.011],[0,0,.032],.11,bronze,N,.105);
  for(let k=0;k<8;k++){
    const a=k*pi/4;
    w.globe(.09*cos(a),.09*sin(a),.024,.043,.027,.014,brass,fine?12:7,a);
    if(fine) w.globe(.105*cos(a),.105*sin(a),.036,.009,.009,.007,gilt,7);
  }
  w.edge(0,0,.041,.092,.008,gilt,1,1,N);
  w.globe(0,0,.044,.084,.084,.039,brass,N/2);
  w.edge(0,0,.073,.054,.009,gilt,1,1,N);
  w.rod([0,0,.046],[0,0,.108],.04,bronze,16,.028);
  w.edge(0,0,.119,.032,.014,gilt,1,.92,N);
  // Interlock in the XZ plane. The drop pulls away slightly at its top.
  w.edge(0,-.032,.119,.031,.012,brass,.79,1,N,pi/2);
  const loop=[[0,-.027,.137],[.043,-.059,.131],[.083,-.123,.115],[.088,-.166,.107],[.068,-.209,.096],
              [0,-.231,.093],[-.068,-.209,.096],[-.088,-.166,.107],[-.083,-.123,.115],[-.043,-.059,.131]];
  w.line(loop,.016,gilt,fine?12:7,N,true);
  for(const s of [-1,1]) w.rod([s*.06,-.085,.123],[s*.066,-.094,.121],.020,brass,14);
  return w.finish();
}

function bead(fine) {
  const w=new Work(),n=fine?96:44;
  // Quarter-round, recessed dark fillet and a raised inner gold thread.
  w.edge(0,0,.025,.995,.076,bronze,1,1,n);
  w.edge(0,0,.075,1.012,.043,gilt,1,1,n);
  w.edge(0,0,.063,.928,.017,brass,1,1,n);
  if(fine) {
    for(let j=0;j<4;j++){
      const a=j*pi/2;
      w.globe(cos(a),sin(a),.115,.084,.029,.019,brass,9,a+pi/2);
      w.globe(cos(a),sin(a),.131,.028,.023,.016,gilt,9);
    }
  }
  return w.finish();
}

// One repeat of the three-way six-petal lattice. Coordinates are normalized
// to the mortise between two rails. The three directions cross at 60 degrees.
function lattice(columns,rows,fine) {
  const w=new Work(), h=rows*Math.sqrt(3)/2, W=columns;
  const bar=(x0,y0,x1,y1,z,thick,color)=>{
    const a=Math.atan2(y1-y0,x1-x0);
    w.box((x0+x1-W)/2,(y0+y1)*.5,z,Math.hypot(x1-x0,y1-y0),thick,.031,color,a);
  };
  for (let row=0;row<=rows;row++){
    const y=row*Math.sqrt(3)/2;
    bar(0,y,W,y,.052,.052,lacquer);
    if(fine)bar(0,y,W,y,.055,.04,vermilion);
    for(let col=row%2*.5;col<=W;col++) {
      if(row===0||row===rows||col===0||col===W)continue;
      if(fine) {
        for(let j=0;j<6;j++) {
          const a=(j+.5)*pi/3;
          const x=col-W*.5+.117*cos(a), yy=y+.117*sin(a);
          w.box(x,yy,.069,.185,.053,.022,red,a);
          w.box(x+.062*cos(a),yy+.062*sin(a),.069,.121,.037,.024,lacquer,a+pi/3);
          w.box(x,yy,.084,.094,.022,.012,brass,a);
        }
      }
      if(fine) w.rod([col-W*.5,y,.06],[col-W*.5,y,.094],.099,brass,6,.057);
      else w.box(col-W*.5,y,.065,.145,.145,.042,brass,pi/4);
    }
  }
  for(const s of [-1,1]) for(let k=-rows-(rows%2);k<=W*2+rows;k+=2){
    const x=k/2, t1=-x*2/s,t2=(W-x)*2/s;
    const a=Math.max(0,Math.min(t1,t2)), b=Math.min(rows,Math.max(t1,t2));
    if(b<=a)continue;
    bar(x+a*s/2,h*a/rows,x+b*s/2,h*b/rows,s<0?.039:.043,.052,lacquer);
  }
  const g=w.finish();
  g.scale(1/W,1/h,1);
  return g;
}

// Indexed parametric carving. Normals follow the cuts instead of the
// separate spheres on the old heads. Each relief is shared by a whole LOD.
function carve(w,n,m,sample,col,reverse=false) {
  const v=[],idx=[],g=new T.BufferGeometry();
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    const k=v.length/3;
    v.push(...sample(i/n,j/m));
    if(i&&j)idx.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
  }
  if(reverse)idx.reverse();
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));
  g.setIndex(idx);g.computeVertexNormals();w.part(g,col);
}
// The high point of each hip turns up continuously. Each run stores only
// its width, tile count and corner lift, shared by both levels of detail.
function towerTile(fine) {
  const w=new Work(),honey=0xe9a53c, glaze=0xf6c465, recess=0xb97227;
  const count=fine?24:12;
  w.rod([0,-.008,.066],[0,-.021,.154],.100,honey,count,.112);
  w.rod([0,-.021,.152],[0,-.022,.161],.093,recess,count);
  if(fine) {
    w.edge(0,-.022,.159,.098,.009,glaze,1,1,24);
    for(let i=0;i<8;i++){
      const t=i*pi/4;
      const petal=new T.Shape();
      petal.moveTo(-.008,.022);petal.bezierCurveTo(-.04,.057,-.017,.062,0,.084);
      petal.bezierCurveTo(.023,.058,.033,.048,.008,.022);
      w.part(new T.ExtrudeGeometry(petal,{depth:.008,bevelEnabled:false,curveSegments:3}),honey,0,-.022,.160,0,0,t);
    }
    w.rod([0,-.022,.158],[0,-.022,.173],.023,glaze,12);
  }
  return w.finish();
}
function towerDrip(fine){
  const w=new Work();
  const arch=[];
  for(let i=0,n=fine?12:6;i<=n;i++){
    const t=i*2/n-1;
    arch.push([.10*t,-.022-.046*(1-t*t)]);
  }
  for(let i=arch.length-1;i>=0;i--){
    const x=arch[i][0];
    arch.push([x,arch[i][1]-.018-.047*(1-Math.abs(x)*10)]);
  }
  w.profile(arch,.162,0xd58d2d,0,0,.067,false,.003);
  if(fine)w.profile(arch,.017,0xf1b249,0,0,.15,false,.003);
  return w.finish();
}

function spout(fine) {
  const w=new Work();
  // Fair the stone from the neck through the bridge and turn back into the
  // bore. The fixed inner tube of the terrace meets the lip behind this rim.
  const ribs=[[.012,.192,.16,-.06],[.124,.217,.20,-.043],[.205,.225,.221,-.035],
    [.282,.222,.212,-.043],[.333,.206,.199,-.047],[.38,.19,.178,-.052],
    [.426,.174,.157,-.063],[.481,.166,.139,-.068],[.515,.158,.133,-.069],
    [.547,.135,.118,-.074],[.557,.105,.095,-.074],[.548,.088,.079,-.074],[.507,.079,.072,-.074]];
  const root=n=>Math.sign(n)*Math.pow(Math.abs(n),.84);
  carve(w,fine?48:22,ribs.length-1,(u,v)=>{
    const [z,a,b,y]=ribs[Math.round(v*(ribs.length-1))];
    const t=u*tau,f=sin(pi*v),fold=(cos(t*6+8*v)*.008+cos(t*12-3*v)*.005)*f;
    return [root(cos(t))*(a+fold),y+root(sin(t))*(b+fold),z];
  },marble);
  // Width and depth vary separately along each cut. The same swept
  // section forms a low folded ridge, a recessed lid or a tapered horn.
  function cut(s,path,tint,depth=1,axis=[0,0,1]){
    const curve=new T.CatmullRomCurve3(path.map(([x,y,z])=>new T.Vector3(s*x,y,z)));
    const steps=(path.length-1)*(fine?4:2);
    const rows=[];
    for(let i=0;i<=steps;i++){
      const t=i/steps, q=t*(path.length-1), k=Math.min(path.length-2,Math.floor(q));
      const r=T.MathUtils.lerp(path[k][3],path[k+1][3],q-k);
      const tangent=curve.getTangent(t), center=curve.getPoint(t);
      const a=new T.Vector3(...axis).cross(tangent).normalize();
      const b=new T.Vector3().crossVectors(tangent,a);
      rows.push([center,a.multiplyScalar(r),b.multiplyScalar(r*depth)]);
    }
    carve(w,fine?10:6,steps,(u,v)=>{
      const [p,a,b]=rows[Math.round(v*steps)];
      return p.clone().addScaledVector(a,root(cos(u*tau))).addScaledVector(b,root(sin(u*tau))).toArray();
    },tint);
  }
  for(const s of [-1,1]){
    // Antler and brow emerge from the cheeks, swept back into the mane.
    cut(s,[[.084,.098,.33,.041],[.114,.158,.269,.048],[.135,.19,.173,.032],
      [.145,.224,.115,.024],[.147,.266,.091,.002]],marble,.84,[1,0,0]);
    cut(s,[[.132,.189,.18,.029],[.172,.207,.224,.024],[.185,.236,.26,.002]],ash,.85,[1,0,0]);
    cut(s,[[.037,.019,.451,.006],[.089,.044,.47,.039],[.142,.061,.43,.042],
      [.185,.068,.372,.028],[.19,.054,.325,.007]],shade,.57);
    cut(s,[[.071,.024,.48,.002],[.103,.032,.487,.018],[.139,.044,.462,.02],
      [.165,.062,.429,.003]],chalk,.75);
    if(fine)cut(s,[[.102,.027,.505,.002],[.116,.036,.5,.011],[.128,.046,.493,.002]],shade,.55);
    cut(s,[[.016,.045,.468,.012],[.054,.055,.49,.026],[.11,.084,.469,.032],
       [.163,.106,.423,.028],[.195,.135,.318,.025],[.186,.143,.247,.006]],marble,1.44);
    // Paired nostril scrolls, with undercut dark creases and a central fold.
    cut(s,[[.008,.064,.39,.018],[.038,.083,.456,.046],[.061,.083,.527,.038],
      [.089,.061,.552,.026],[.08,.032,.559,.019],[.035,.027,.538,.008]],marble,1.28,[1,0,0]);
    cut(s,[[.039,.049,.565,.004],[.064,.056,.573,.011],[.079,.048,.562,.005]],shade,.54);
    cut(s,[[.099,-.132,.521,.003],[.13,-.11,.498,.019],[.161,-.09,.441,.019],
      [.181,-.066,.378,.024],[.21,-.027,.285,.008]],ash,.92,[0,1,0]);
    for(let j=0;j<4;j++){
      const t=.05+j*.056;
      cut(s,[[.152,.116,t,.006],[.201,.069,t+.055,.035],[.22,.004,t+.061,.034],
        [.216,-.056,t+.016,.035],[.195,-.135,t-.016,.021],[.156,-.181,t+.031,.002]],j%2?marble:ash,.83,[1,0,0]);
    }
    if(fine){
      cut(s,[[.116,-.013,.524,.008],[.155,-.021,.499,.012],[.19,-.017,.441,.013],[.219,-.046,.371,.015],
        [.214,-.125,.309,.012],[.194,-.136,.352,.008],[.197,-.093,.362,.002]],chalk,.9,[1,0,0]);
      cut(s,[[.045,-.152,.53,.017],[.047,-.14,.549,.013],[.043,-.117,.55,.001]],chalk,.95);
    }
  }
  return w.finish();
}


// Read only the building's existing painted motif as a chisel mask. Reuse
// the resulting height samples across panel, post and skirt, at both LODs.
function incisionField(bank){
  const canvas=document.createElement('canvas');
  canvas.width=480;canvas.height=128;
  const ctx=canvas.getContext('2d');
  let bytes;
  return (u,v)=>{
    if(!bytes){
      const src=bank.materials.mat_bj_dougong.map.image;
      if(!src)return 0;
      const k=src.width/620;
      ctx.drawImage(src,95*k,409*k,429*k,86*k,0,0,480,128);
      bytes=ctx.getImageData(0,0,480,128).data;
    }
    const i=4*(Math.floor(Math.min(1,Math.max(0,1-v))*127)*480+Math.floor(Math.min(1,Math.max(0,u))*479));
    return Math.min(1,Math.max(0,(bytes[i]-bytes[i+2]+10)/112));
  };
}
function post(fine){
  const w=new Work();
  // The relief belongs to a continuous marble drum with rolled edges.
  // Keep the diameter stable across the low and high detail silhouettes.
  const smooth=T.MathUtils.smoothstep;
  carve(w,fine?80:32,fine?42:20,(u,v)=>{
    const a=u*tau;
    const shoulder=Math.max(0,(v-.783)/.217);
    const roll=Math.sqrt(Math.max(0,1-shoulder**2));
    const band=smooth(v,.09,.158)*(1-smooth(v,.722,.857));
    const r=(.143+.019*smooth(v,0,.129)+.005*band)*roll;
    const phase=4*pi*(v-.171)-a+.69*sin(a*2+.42);
    const ridge=Math.max(0,cos(phase))**2;
    const relief=.011*ridge+.005*Math.max(0,cos(phase*2.05-.63))**3+
      (fine?.0035*ridge*sin(a*19+v*52):0);
    const radius=r+relief*band;
    return [sin(a)*radius,.006+v*.377,cos(a)*radius];
  },marble);
  // Low carved cheek, brow, muzzle and swept whiskers on the front of the drum.
  const point=(x,y,r=.17)=>[sin(x/.17)*r,y,cos(x/.17)*r];
  if(fine){
    w.globe(...point(-.037,.221,.166),.064,.048,.025,marble,16);
    w.globe(...point(.024,.194,.172),.052,.021,.02,marble,14);
    w.globe(...point(-.018,.229,.19),.009,.009,.007,ash);
    const scroll=(path,size,color=marble)=>w.line(path.map(p=>point(...p)),size,color,6,path.length>16?58:path.length<4?4:14);
    scroll([[-.142,.286],[-.107,.273],[-.075,.288],[-.045,.258],[-.009,.248],[.018,.263]],.009,marble);
    scroll([[-.158,.234],[-.09,.247],[-.049,.254,.184],[-.012,.241,.191],[.014,.251,.18]],.008,marble);
    scroll([[-.089,.188],[-.046,.161],[.035,.167],[.104,.142],[.123,.16],[.104,.175]],.009);
    scroll([[.039,.2,.186],[.083,.221],[.125,.264],[.166,.233],[.143,.218]],.006);
    // Follow the body around the back of the post. Both edges sink into the drum.
    const winding=(t,d=0)=>point(-.082-.952*t,.238-.144*t+.039*sin(t*tau*1.46)+d,.171);
    for(const d of [-.023,.023]){
      scroll(Array.from({length:21},(_,i)=>winding(i/20,d)),.009);
    }
    for(let j=0;j<14;j++){
      const t=j/14;
      scroll([winding(t,-.018),winding(t+.022,.001),winding(t,.019)],.005,ash);
    }
    scroll([[-.074,.182],[-.051,.154],[-.042,.126],[.004,.119],[.013,.141],[-.009,.142]],.009);
    scroll([[-.087,.208],[-.122,.164],[-.153,.144],[-.19,.16]],.01);
    scroll([[.022,.183,.185],[.056,.171,.186],[.088,.191],[.128,.18],[.153,.15]],.006,ash);
    for(let j=0;j<4;j++){
      const a=j*.24+.215;
      scroll([[a,.137],[a+.026,.103],[a+.09,.134],[a+.072,.156],[a+.048,.142]],.008);
    }
  }
  return w.finish();
}

function relief(fine,field,opposite=false){
  const w=new Work();
  for(const s of [-1,1]){
    w.box(0,s*.157,.005,.994,.023,.034,marble);
    w.box(0,s*.133,.006,.978,.012,.02,ash);
    w.box(s*.488,0,.005,.016,.31,.034,marble);
  }
  carve(w,fine?158:46,fine?39:11,(u,v)=>{
    const t=Math.min(u,1-u,v,1-v);
    const chamfer=T.MathUtils.smoothstep(t,.001,.07);
    const r=opposite?1-u:u;
    const l=field(r,v)*.63+field(r+.004,v+.009)*.37;
    return [(u-.5)*.954,(v-.5)*.255,.006+chamfer*(.006+.027*l)];
  },marble);
  return w.finish();
}

function cloudfoot(fine){
  const w=new Work();
  const arch=[[.044,.015],[.05,.78],[.195,.777],[.281,.715],[.334,.607],[.335,.518],
    [.42,.533],[.501,.492],[.55,.404],[.556,.304],[.647,.307],[.71,.267],[.749,.164],[.738,.01]];
  w.profile(arch,.332,marble,0,0,0,true,.016);
  w.box(0,.034,.395,.366,.071,.774,ash);
  for(const s of [-1,1]){
    for(let j=0;j<3;j++){
      const t=.218*j;
      w.profile([[.129+t,.44-t],[.136+t,.728-t],[.218+t,.693-t],[.289+t,.615-t],[.27+t,.549-t],
        [.197+t,.553-t],[.174+t,.599-t],[.234+t,.597-t],[.194+t,.642-t],[.159+t,.597-t],[.174+t,.506-t]],
        .021,marble,s*.17,0,0,true,.004);
    }
  }
  return w.finish();
}

function spandrel(fine){
  const w=new Work();
  // Corner blocks are mirrored about the opening, never over the shaft.
  for(let s of [-1,1]){
    const profile=[[.066,.0],[.066,-.824],[.094,-.81],[.126,-.614],[.162,-.575],
        [.166,-.478],[.20,-.416],[.213,-.244],[.248,-.157],[.251,0]];
    w.profile(profile.map(([x,y])=>[s*(.5-x),y]),.208,indigo,0,0,0,false,.007);
    for(const [i,j] of [[0,.114],[.078,.126]]){
      const curve=profile.slice(1).map(([x,y])=>[s*(.5-x+.006),y+i,j]);
      w.line(curve,.009,i?brass:gilt,5,19);
    }
    for(let k=0;k<3;k++){
      const x=s*(.395-.047*k),y=-.38+.106*k;
      w.line([[x+s*.018,y+.23,.115],[x+s*.023,y+.01,.122],[x,y-.063,.121],
        [x-s*.021,y+.049,.12],[x,y+.126,.118],[x+s*.008,y+.042,.129]],.013,gilt,6,14);
      if(fine)w.edge(x,y+.052,.125,.051,.007,brass,.255,1,14);
    }
  }
  return w.finish();
}


function lotus(fine){
  const w=new Work();
  // Cross-sections follow the actual stone mouldings in palace_craft.py.
  // Crown and shoulders are carved into the swell, with a depressed vein.
  const upper=[[.747,-.084],[.756,-.056],[.778,-.008],[.802,.018],[.83,.029]];
  const lower=[[.154,.033],[.175,.027],[.195,.015],[.222,-.017],[.247,-.073]];
  for(const [swath,down] of [[lower,false],[upper,true]]){
    const g=new T.BufferGeometry(),coords=[],indices=[];
    const count=fine?11:7;
    for(let j=0;j<6;j++) {
      const center=(j+.5)/6-.5;
      for(let r=0;r<5;r++){
        const [height,z]=swath[r], level=down?4-r:r, radius=[.069,.079,.073,.049,.009][level];
        for(let k=0;k<count;k++){
          const f=2*k/(count-1)-1;
          const roll=(1-f*f)*[.006,.042,.047,.031,.008][level];
          const ridge=.49*Math.exp(-f*f*42)+.24*Math.exp(-((Math.abs(f)-.74)**2)*93);
          const depth=z-.003+roll*(.75+ridge*1.52-.37*Math.abs(sin(f*4.21)));
          const p=coords.length/3;
          coords.push(center+radius*f,height,depth);
          if(r&&k)indices.push(p-count-1,p-count,p,p-count-1,p,p-1);
        }
      }
    }
    g.setAttribute('position',new T.Float32BufferAttribute(coords,3));
    g.setIndex(indices);
    g.computeVertexNormals();
    w.part(g,marble);
  }
  return w.finish();
}
function drum(fine){
  const w=new Work();
  for(let i=0;i<20;i++){
    const a=i*pi/10;
    w.part(new T.SphereGeometry(1,7,4).scale(.206,.052,.05),marble,1.46*sin(a),.208,1.46*cos(a),-.55,a);
  }
  w.edge(0,.315,0,1.212,.018,ash,1,1,fine?56:32,pi/2);
  return w.finish();
}

// Small irregularities fixed to local wood/stone coordinates. All five
// material families reuse local images already resident in the bank.
function finish(bank,family,tier){
  if(tier==='baked' && !TC.rich){
    const color=family==='stone'?0xf3ece0:family==='metal'?0xffd27a:0xffffff;
    return new T.MeshLambertMaterial({vertexColors:true,color});
  }
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.72,envMapIntensity:family==="stone"?.72:family==="metal"?1.52:1.03});
  m.onBeforeCompile=shader=>{
    shader.uniforms.uSeal={value:bank.roundel};
    shader.uniforms.uTooth={value:bank.materials.mat_bj_plinth.map};
    shader.uniforms.uWear={value:bank.materials.mat_bj_cinnabar.map};
    shader.uniforms.uScroll={value:bank.materials.mat_bj_dougong.map};
    shader.vertexShader='attribute float leafMetal; varying float vLeaf; varying vec3 vWorkshop,vJoin;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vLeaf=leafMetal;vJoin=position;
        vWorkshop=(instanceMatrix*vec4(position,1.)).xyz;
      `);
    shader.fragmentShader='uniform sampler2D uTooth,uWear,uScroll,uSeal; varying float vLeaf; varying vec3 vWorkshop,vJoin;\n'+shader.fragmentShader
      .replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        vec2 grain=vec2(vWorkshop.x+.66*vWorkshop.z,vWorkshop.y+.54*vWorkshop.z);
        float stone=1.-step(.5,abs(vLeaf+1.));
        float dust=texture2D(uTooth,grain*.34).g-.117;
        float pores=texture2D(uTooth,grain*1.79).r-.15;
        float tooth=clamp(.86+3.2*dust+2.8*pores,.50,1.29);
        float streak=texture2D(uWear,grain*vec2(2.,.51)).r;
        float worn=clamp(streak*2.5-.37,.0,.83);
        vec3 mineral=texture2D(uTooth,grain*.71).rgb*vec3(5.67,6.75,8.58);
        vec3 paint=mix(diffuseColor.rgb,vec3(.32,.19,.073),.026+.074*worn);
        float stroke=texture2D(uWear,grain*vec2(3.43,.167)).r;
        vec3 wood=paint*(.827+streak*1.47+pores*1.77+.69*stroke);
        float carved=step(vLeaf,-1.5);
        vec2 band=vec2(vWorkshop.x+vWorkshop.z*.81,vWorkshop.y*1.05-vWorkshop.z*.29);
        vec3 filigree=texture2D(uScroll,band*vec2(.73,1.21)).rgb;
        float detail=1.-smoothstep(12.,36.,length(vViewPosition));
        float gold=smoothstep(.045,.27,filigree.r-filigree.b)*detail;
        vec3 aged=wood*vec3(1.06,1.14,1.05)*clamp(.97+dust*3.8+.65*filigree.g,.61,1.41);
        aged=mix(aged,vec3(.43,.24,.076),gold*(.18+.32*worn));
        wood=mix(wood,aged*1.21,carved);
        if(vLeaf< -2.5){
          vec2 uv13=vJoin.xz;
          float ring13=texture2D(uSeal,uv13*1.86+.5).r;
          wood=mix(vec3(.015,.042,.061),vec3(.59,.343,.094),ring13*.89);
        }
        wood=mix(wood,vec3(.198,.119,.055),.22*smoothstep(.41,.635,stroke)*detail);
        diffuseColor.rgb=mix(wood,diffuseColor.rgb*clamp(mineral*.59+.41*tooth,.42,1.21),stone);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.225,.149,.034),.19*max(vLeaf,0.)*(1.-worn));
        metalnessFactor=clamp(vLeaf*(.96+pores*.56),0.,.94);
        roughnessFactor=clamp(.735-max(vLeaf,0.)*.43-dust*.65,.28,.94);
      `);
  };
  return m;
}

// The original screens contain a coarse rectangular grid drawn onto the
// paper itself. Retain the original gilt dragon masks and night uniforms.
function prepareSurfaces(bank,tier) {
  const screen=bank.materials.mat_bj_screen, old=screen.onBeforeCompile;
  screen.onBeforeCompile=(shader,renderer)=>{
    old(shader,renderer);
    shader.fragmentShader=shader.fragmentShader.replace(/vec2 pitch=vec2\(\(grid\.x[\s\S]*?\/\/ Existing gilt/,`
      float fiber=texture2D(map,vMapUv*vec2(23.,4.1)).r;
      float warp=texture2D(map,vMapUv*vec2(4.6,31.5)).r;
      paper*=clamp(.91+.19*fiber+.12*warp,.88,1.08);
      float distanceToLeaf=length(vViewPosition);
      vec2 cell=(grid-vec2(.056,.373))*vec2(4.50,27.4);
      vec3 fold=vec3(cell.y,cell.x+.5*cell.y,cell.x-.5*cell.y);
      vec3 strips=abs(fract(fold+.5)-.5);
      float cover=1.-smoothstep(.033,.083,min(strips.x,min(strips.y,strips.z)));
      float blend=smoothstep(${tier==='fast'?'12.,16.':tier==='ultra'?'23.,27.':'18.,22.'},distanceToLeaf);
      float resolved=1.-smoothstep(.38,1.0,max(fwidth(cell.x),fwidth(cell.y)));
      paper=mix(paper,vec3(.16,.016,.009),mix(.23,cover,resolved)*blend);
      // Existing gilt`);
    // Reuse the very same gilt mask for the skirt-panel relief highlight.
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.426,mask*gilt);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      float relief=mask*gilt*(1.-lit);
      vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
      vec3 a=cross(dy,normal),b=cross(normal,dx);
      float det=dot(dx,a);
      vec3 ridge=sign(det)*(dFdx(relief)*a+dFdy(relief)*b);
      normal=normalize(normal-.0024*ridge/max(1e-7,abs(det)));
    `);
  };
  const paperShader=screen.onBeforeCompile;
  for(const [mat,wuying] of [[screen,false],[bank.materials.mat_bj_wuying,true]]){
    mat.onBeforeCompile=(shader,renderer)=>{
      paperShader(shader,renderer);
      shader.uniforms.uSeal={value:bank.roundel};
      shader.vertexShader='varying vec3 vScreenSite;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n vScreenSite=position;');
      shader.fragmentShader='uniform sampler2D uSeal;varying vec3 vScreenSite;\n'+shader.fragmentShader
        .replace('fract(vMapUv.x*4.)',wuying?'fract(vMapUv.x*6.)':'fract(vMapUv.x*4.)')
        .replace('vec2(4.50,27.4)',wuying?'vec2(3.39,35.)':'vec2(6.76,48.4)')
        .replace('paper=mix(paper,vec3(.16,.016,.009),mix(.23,cover,resolved)*blend);',`
          vec2 tile13=vec2(cell.x-.5*floor(cell.y+.5),cell.y);
          vec2 q13=fract(tile13+.5)-.5;
          float petal13=abs(cos(3.*atan(q13.y,q13.x)));
          float bud13=1.-smoothstep(.132,.183,length(q13)+.053*petal13);
          float taihe13=step(68.,vScreenSite.z)*step(vScreenSite.z,112.);
          float wm13=step(459.,vScreenSite.z)*step(vScreenSite.z,481.);
          float glow13=clamp(emissive.r*1.6,0.,1.);
          float backing=mix(.182,.71,wm13);
          paper*=mix(backing,1.,glow13);
          vec3 bar13=vec3(.144,.019,.012);
          float strips13=mix(.18,max(bud13,cover),resolved);
          paper=mix(paper,bar13,strips13*blend);
          paper+=vec3(.395,.227,.096)*bud13*resolved*(.33+.6*blend);
          timber*=mix(1.,.58,taihe13);
        `)
        .replace('vec3 dragon=texture2D(uCartouche,vec2(.50,.332)+motif*vec2(.304,-.064)).rgb;',`
          vec3 dragon=texture2D(uSeal,.5+motif*.476).rgb;
        `)
        .replace('smoothstep(.033,.216,dragon.r-dragon.b)','smoothstep(.025,.55,dragon.r)')
        .replace('diffuseColor.rgb=mix(timber,paper,lit)*contact;',`
          vec2 circle13=(grid-vec2(.5,.154))*vec2(2.41,13.96);
          float med13=texture2D(uSeal,.5+circle13*.487).r;
          float edge13=min(grid.x,1.-grid.x);
          float border13=max(1.-smoothstep(.012,.028,abs(edge13-.071)),1.-smoothstep(.004,.012,abs(grid.y-.28)));
          float hall13=taihe13*(1.-step(.273,grid.y));
          timber=mix(timber,mix(vec3(.057,.019,.008),vec3(.772,.47,.125),.12+.87*med13),hall13*(1.-smoothstep(.98,1.025,length(circle13))));
          timber=mix(timber,vec3(.82,.52,.188),.78*taihe13*border13);
          diffuseColor.rgb=mix(timber,paper,lit)*contact;
        `);
    };
    mat.customProgramCacheKey=()=> 'axis-screen-'+wuying;
  }
  const variants=bank.finishes;
  if(!variants)return;
  // Install on architectural variants only. Keep the bank's original
  // program and all the other engineer's waterline and night settings.
  for(const key of ['lacquer','wall','plinth']){
    const mat=variants.get(bank.materials['mat_bj_'+key]);
    if(!mat)continue;
    const previous=mat.onBeforeCompile;
    mat.onBeforeCompile=(shader,renderer)=>{
      previous(shader,renderer);
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',key==='lacquer'?`
        // Hairline checking follows the brush grain, fading before aliasing.
        vec2 grainUv=vMapUv*vec2(14.,.58);
        float mark=texture2D(map,grainUv).r;
        float grainX=vMapUv.x*137.+mark*.67;
        float check=(1.-smoothstep(.012,.061,abs(fract(grainX)-.5)))*smoothstep(.27,.55,mark)
                    *(1.-smoothstep(.03,.30,fwidth(grainX)));
        outgoingLight*=1.-.235*check;
        #include <opaque_fragment>
      `:`
        float low=(1.-smoothstep(.02,.87,vSiteMarker.y))*smoothstep(-.31,.005,vSiteMarker.y);
        float scaleWash=texture2D(map,vMapUv*vec2(2.43,.88)).r;
        outgoingLight*=1.-low*(.068+clamp(scaleWash*.17,0.,.084));
        #include <opaque_fragment>
      `);
      if(key==='plinth'){
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
          vec2 stone13=vec2(vSiteMarker.x+vSiteMarker.z,vSiteMarker.y);
          float streak13=texture2D(map,stone13*vec2(1.54,.083)).r;
          float wash13=texture2D(map,stone13*vec2(.57,.132)).r;
          float salt13=texture2D(map,stone13*1.45).g;
          float rain13=smoothstep(.193,.314,.67*wash13+.33*streak13+.17*(salt13-.12));
          outgoingLight*=1.-rain13*vec3(.235,.22,.207);
          #include <opaque_fragment>
        `);
      }
      if(key!=='lacquer'){
        shader.vertexShader='varying vec3 vSiteMarker;\n'+shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n vSiteMarker=position;');
        shader.fragmentShader='varying vec3 vSiteMarker;\n'+shader.fragmentShader;
      }
    };
  }
}

export function createPalaceCraft(group,bank,tier) {
  const baked=tier==='baked';
  if(!baked||TC.rich)bank.roundel=roundel(bank);
  dressAxis(bank,tier);
  if(!baked)prepareSurfaces(bank,tier);
  const root=new T.Group();
  root.name='Palace carved joinery';
  group.add(root);
  const ultra=tier==='ultra',fast=tier==='fast';
  const stone=finish(bank,"stone",tier),wood=finish(bank,"wood",tier),metal=finish(bank,"metal",tier);
  const field=incisionField(bank);
  const pools=new Map(), placements=[];
  const pos=new T.Vector3(),rot=new T.Quaternion(),scale=new T.Vector3(),up=new T.Vector3(0,1,0);
  const matrix=new T.Matrix4(),frustum=new T.Frustum(),bound=new T.Sphere();
  const last=new T.Matrix4();
  let changed=true, lastScale=0;
  const tileMaterial=baked&&!TC.rich?new T.MeshPhongMaterial({vertexColors:true,specular:0x3a2c14,shininess:24}):new T.MeshStandardMaterial({vertexColors:true,roughness:.45,metalness:.04,envMapIntensity:.89});
  // Weathering follows the whole run rather than repeating at every joint.
  if(!baked||TC.rich)tileMaterial.onBeforeCompile=shader=>{
    shader.uniforms.uKiln={value:bank.materials.mat_bj_plinth.map};
    shader.vertexShader='varying vec3 vKiln;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vKiln=(instanceMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader='varying vec3 vKiln;uniform sampler2D uKiln;\n'+shader.fragmentShader.replace('#include <color_fragment>',[
      '#include <color_fragment>',
      'vec2 site=vec2(vKiln.x+vKiln.z*.87,vKiln.y+vKiln.z*.36);',
      'float speck=texture2D(uKiln,site*1.82).g-.117;',
      'float age=texture2D(uKiln,site*.38).r-.158;',
      'diffuseColor.rgb*=vec3(.91,.814,.76)*clamp(.94+speck*2.27+age*1.63,.55,1.19);'
    ].join('\n'));
  };
  const factories={towerTile,towerDrip,bracket:f=>bracket(f,false),capital:f=>bracket(f,true),lintel,rafter,coffer,ring,bead,post,spout,relief:f=>relief(f,field),counterRelief:f=>relief(f,field,true),lotus,drum,cloudfoot,spandrel};
  // Upper bounds on visible instances. A short camera move only rewrites
  // the matrix buffer. It never creates another mesh, image or shader.
  const limits={towerTile:1680,towerDrip:1680,bracket:490,capital:152,lintel:145,spandrel:100,rafter:2048,coffer:288,ring:24,bead:120,
    post:190,spout:68,relief:115,counterRelief:115,lotus:112,drum:26};
  function pool(name,fine){
    const key=name+(fine?'_close':'_mid');
    if(!pools.has(key)){
      const geometry=factories[name](fine);
      const cap=name==='rafter' && fine ? 820 : limits[name]||54;
      const material=(name==='towerTile'||name==='towerDrip')?tileMaterial:['post','spout','relief','counterRelief','lotus','drum','cloudfoot'].includes(name)?stone:
        ['ring','bead'].includes(name)?metal:wood;
      const mesh=new T.InstancedMesh(geometry,material,cap);
      mesh.name='Craft_'+key;
      mesh.count=0;
      mesh.castShadow=baked ? (name==='capital'||name==='bracket'||name==='post'||name==='towerTile') : (!fast || name==='capital' || name==='bracket');
      mesh.receiveShadow=true;
      mesh.frustumCulled=false;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      root.add(mesh);
      pools.set(key,{mesh,cap,lastUsed:performance.now()});
    }
    return pools.get(key);
  }
  // 低显存兼容档：只保留当前机位实际用到的雕饰池；离开宫城机位或长时间未用时释放几何/实例缓冲。
  // 材质为全局共享，不释放；同一机位再次需要时按原工厂函数重建，外观与全量档一致。
  function disposePool(key){
    const p=pools.get(key);if(!p)return;
    p.mesh.removeFromParent();
    p.mesh.dispose?.();
    p.mesh.geometry?.dispose();
    pools.delete(key);
  }
  function sweepPools(now,active){
    if(!TC.hdLite)return;
    if(!active){for(const key of [...pools.keys()])disposePool(key);return;}
    for(const [key,p] of [...pools]){
      if(p.mesh.count>0){p.lastUsed=now;continue;}
      if(now-(p.lastUsed||now)>800)disposePool(key);
    }
  }
  function mount([kind,x,y,z,yaw,a,b,c,d,e]) {
    const sn=sin(yaw),cs=cos(yaw);
    function put(name,u,v,t,sx,sy,sz,near,far,radius,extra=0){
      pos.set(x+u*cs+t*sn,y+v,z-u*sn+t*cs);
      rot.setFromAxisAngle(up,yaw+extra);
      scale.set(sx,sy,sz);
      const m=new T.Matrix4().compose(pos,rot,scale);
      placements.push({name,m,center:pos.clone(),radius,near,far:far*(fast?.62:baked?1:ultra?1:.83),distance:0});
    }
    if(kind==='brackets'){
      const span=a,bays=b,over=c, upper=e===1,corner=e===2;
      const stretch=corner?.69:upper?.81:1;
      const reach=Math.min(1.72,(over-.22)*.86);
      const bay=span/bays, intervals=Math.max(1,Math.round(bay/1.19)),n=bays*intervals;
      const base=upper?.67:corner?.245:.264;
      const sx=Math.min(1.12,span/n/1.145);
      for(let i=0;i<=n;i++){
        const end=i===0||i===n;
        if(i===n&&!corner)continue;
        const u=span*(i/n-.5),head=i%intervals===0;
        put(head?'capital':'bracket',u,0,base, sx,stretch,reach,19,104,2);
        if(end&&!corner){
          // One additional radial set carries the hip, shared by both faces.
          put('capital',u-.30,0,.23,.84,stretch,reach*1.36,23,86,2,-pi/4);
        }
      }
      for(let i=0;i<bays;i++){
        const u=(i+.5)*bay-span/2;
        put('lintel',u,0,base,bay,stretch,reach,33,110,bay*.67);
        if(!upper&&!corner&&d>1){
          if(Math.abs(sn)<.01)put('spandrel',u,-.783,.384,bay,1,1,19,124,2.9);
          const count=Math.max(2,Math.round(bay/1.38));
          const depth=d-.32,nRows=Math.max(1,Math.round(depth/(bay/count)));
          for(let j=0;j<count;j++)for(let h=0;h<nRows;h++)
            put('coffer',u+((j+.5)/count-.5)*bay,-.193,-.265-depth*(h+.5)/nRows,
                bay/count,1,depth/nRows,18,48,2);
        }
      }
    }else if(kind==='tileRun'){
      if(fast)return;
      for(let i=0;i<b;i++){
        const u=(2*i+1)/b-1, v=u+1/b;
        put('towerTile',a*u*.5,c*Math.abs(u)**5-.078,0,1,1,1,12,42,.38);
        if(i+1<b)put('towerDrip',a*v*.5,c*Math.abs(v)**5-.078,0,a/(b*.344),1,1,12,42,.38);
      }
    }else if(kind==='soffit'){
      const width=a,n=b;
      for(let i=0;i<n;i++){
        const u=(i+.5)*2/n-1;
        const length=Math.max(.45,Math.min(d-.62,(1-Math.abs(u))*width*.52+.18));
        put('rafter',u*width*.5,c*Math.abs(u)**5-.024,0,width/n,1,length,24,86,2.8);
      }
    }else if(kind==='cloudfoot'){put('cloudfoot',0,0,0,1,1,1,13,61,1);
    }else if(kind==='lattice'){
      const cols=Math.max(2,Math.min(6,Math.round(a/.224)));
      const rows=Math.max(5,Math.min(31,Math.round(b*cols/(a*.866))));
      const name='lattice_'+cols+'_'+rows;
      if(!factories[name])factories[name]=fine=>lattice(cols,rows,fine);
      put(name,0,0,0,a,b,1,6.7,27,b+.6);
    }else if(kind==='bead'){
      if(z<68||z>112)put('bead',0,0,.003,a,b,.47,8,32,.76);
    }
    else if(kind==='pull')put('ring',0,0,0,a,a,a,8,31,.42);
    else if(kind==='finial')put('post',0,0,0,1,1,1,9,36,.53);
    else if(kind==='spout')put('spout',0,0,0,1,1,1,12,52,.78);
    else if(kind==='relief')put((x<0)!==(z<0)?'counterRelief':'relief',0,.337,.074,a,1,1,10,28,1.4);
    else if(kind==='lotus')put('lotus',0,0,0,a,b,c,10,29,b+1);
    else if(kind==='drum')put('drum',0,0,0,a,1,a,8,35,1);
  }
  function register(scene){
    scene.traverse(n=>{
      const placements=n.userData.palaceJoinery;
      if(placements)JSON.parse(placements).forEach(mount);
    });
    changed=true;
  }
  const visible=[];
  function update(camera,active){
    root.visible=active;
    if(!active){changed=true;sweepPools(performance.now(),false);return;}
    matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(!changed && last.equals(matrix) && group.scale.y===lastScale)return;
    changed=false;
    lastScale=group.scale.y;
    last.copy(matrix);
    frustum.setFromProjectionMatrix(matrix);
    visible.length=0;
    for(const p of placements){
      bound.center.copy(p.center);
      bound.center.y*=lastScale;
      const dist=bound.center.distanceToSquared(camera.position);
      if(dist>p.far*p.far)continue;
      bound.radius=p.radius*lastScale+1.6;
      if(!frustum.intersectsSphere(bound))continue;
      p.distance=Math.sqrt(dist);
      visible.push(p);
    }
    visible.sort((a,b)=>a.distance-b.distance);
    for(const {mesh} of pools.values())mesh.count=0;
    for(const p of visible) {
      const close=!fast && p.distance < p.near*(baked?1.1:ultra?1:.64);
      const {mesh,cap}=pool(p.name,close);
      if(mesh.count<cap){const i=placeRow(mesh,p);if(i>=0)mesh.setMatrixAt(i,p.m);}
    }
    for(const {mesh} of pools.values()){
      finishRows(mesh,false);
    }
    sweepPools(performance.now(),true);
  }
  return {register,update,status:()=>({pools:[...pools.keys()],active:Object.fromEntries([...pools].filter(([,p])=>p.mesh.count>0).map(([k,p])=>[k,p.mesh.count]))})};
}

// Optional entry points from the comparison sheet. Only the initial position
// changes. Subsequent lesson shots retain their original framing and audio.
const details = {
  front: ["fc_qianqingmen", [0, 5.78, -66.37], [0, 5.77, -120]],
  fromwest: ["fc_qianqingmen", [-6.8, 2.31, -86.6], [9.3, 4.82, -117.7]],
  east: ["fc_qianqingmen", [14, 1.81, -95.6], [25.4, 3.9, -115.6]],
  west: ["fc_qianqingmen", [-19, 1.88, -98.4], [-26.4, 3.6, -116.9]],
  flower: ["fc_qianqingmen", [22.46, 4.3, -108.56], [26.95, 4.14, -115.38]],
  border: ["fc_qianqingmen", [26.4, 2.8, -108.18], [30.3, 2.84, -113.69]],
  urn: ["fc_qianqingmen", [16.4, 1.72, -101.75], [19.8, 1.19, -108.7]],
  menlion: ["fc_qianqingmen", [-7.3, 1.72, -102.6], [-12.71, 1.92, -111.4]],
  plan: ["fc_qianqingmen", [39, 27, -78], [15, 2.6, -118]],
  path: ["fc_qianqingmen", [0, 3.17, -144.3], [0, 7.32, -211]],
  long: ["fc_qianqingmen", [3.22, 3.21, -159.3], [-0.6, 7.03, -206.6]],
  frontpalace: ["fc_qianqingmen", [0, 3.47, -181.8], [0, 10.39, -219.75]],
  stonepair: ["fc_qianqingmen", [0, 3.63, -193.87], [0, 5.86, -210.6]],
  baseeast: ["fc_qianqingmen", [3.1, 3.99, -201.1], [5.51, 3.03, -205.45]],
  kiosk: ["fc_qianqingmen", [-12, 4.18, -195.65], [-15.66, 4.32, -202.48]],
  goldhall: ["fc_qianqingmen", [12.24, 4.51, -199.19], [15.52, 4.06, -202.33]],
  sundial: ["fc_qianqingmen", [24.6, 4.09, -198.01], [27.61, 4.32, -202.73]],
  daiscourt: ["fc_qianqingmen", [23.5, 1.76, -176], [14, 4.7, -201]],
  balcony: ["fc_qianqingmen", [2, 12.8, -170], [0.1, 4.63, -204]],
  jiaotai: ["fc_qianqingmen", [0, 4.01, -241.25], [0, 8.24, -265.7]],
  cornerjt: ["fc_qianqingmen", [-7.1, 4.16, -242.59], [-1, 7.6, -261.4]],
  tiles: ["fc_qianqingmen", [8.1, 3.46, -245.52], [11.84, 2.82, -249.15]],
  flank: ["fc_qianqingmen", [-9.36, 3.47, -242.68], [-11.12, 3.28, -250.6]],
  doorjt: ["fc_qianqingmen", [0, 4.11, -247.3], [0.1, 6.31, -257.71]],
  crestjt: ["fc_qianqingmen", [4.75, 9.48, -241.19], [0, 10.6, -265.65]],
  inneraxis: ["fc_qianqingmen", [28, 33, -231], [0, 3, -270]],
  kunning: ["fc_garden", [0, 1.72, -316.6], [0, 3.25, -330.31]],
  knside: ["fc_garden", [-6, 1.93, -318.69], [-0.79, 3.52, -328.54]],
  knframe: ["fc_garden", [0, 2.35, -321.97], [0, 3.23, -334.3]],
  kninside: ["fc_garden", [0.22, 2.59, -329.54], [0, 2.74, -350.31]],
  knbracket: ["fc_garden", [0.91, 3.6, -323.8], [2.38, 5.17, -327.49]],
  knwindow: ["fc_garden", [-3.11, 2.37, -322.11], [-5.63, 3.37, -327.22]],
  knback: ["fc_garden", [0.75, 2.1, -344.74], [0, 3.42, -333]],
  tianyi: ["fc_garden", [0.0, 2.35, -356.5], [0.0, 3.6, -378.5]],
  xiezhi: ["fc_garden", [0.4, 1.95, -365.5], [4.55, 1.85, -372.4]],
  qinan: ["fc_garden", [0.0, 2.65, -381.8], [0.0, 5.8, -402.0]],
  qinanporch: ["fc_garden", [2.4, 4.1, -386.8], [0.0, 5.8, -394.5]],
  qinanburner: ["fc_garden", [3.2, 2.15, -383.8], [1.2, 1.45, -388.5]],
  duixiu: ["fc_garden", [29.0, 3.4, -396.5], [29.0, 6.2, -417.0]],
  duixiucave: ["fc_garden", [28.4, 2.15, -404.2], [29.0, 2.65, -412.2]],
  yujing: ["fc_garden", [19.8, 12.6, -408.2], [29.0, 13.0, -420.0]],
  seam: ["fc_taihe", [0, 4.4, 269], [0, 1.26, 194]],
  pavement: ["fc_taihe", [22.27, 4.32, 251.42], [24.7, 0, 232.3]],
  endbond: ["fc_taihe", [-23.2, 3.1, 274.12], [-26.55, 0.13, 281.76]],
  stonecap: ["fc_taihemen", [-26.34, 2.21, 331.42], [-25.16, 1.5, 329.56]],
  stonelion: ["fc_taihemen", [31.8, 2.2, 338.2], [24.86, 2.37, 331.94]],
  railhead: ["fc_steps", [15.1, 3.93, 160.19], [14.98, 3.95, 158.64]],
  pillar: ["fc_eaves", [0.21, 16.85, 116.25], [2.91, 18.1, 110.88]],
  gatebeam: ["fc_qianqingmen", [0.8, 7.76, -109.32], [3.15, 8.55, -116.3]],
  plazawide: ["fc_taihe", [41, 11.25, 270], [0.5, 2.24, 182]],
  crest: ["fc_lattice", [2.85, 17.2, 490.1], [0.18, 21.32, 482.98]],
  gatewall: ["fc_wumen", [-46.9, 2.2, 503.8], [-58.5, 3.3, 484.22]],
  backway: ["fc_three_halls", [4.4, 3.03, -81.07], [0.9, 3.08, -71.96]],
  overhead: ["fc_steps", [0, 34.8, 184.65], [0, 1.87, 151.6]],
  under: ["fc_steps", [11.7, 1.76, 165.65], [9.2, 1.37, 160.33]],
  across: ["fc_steps", [9.65, 2.2, 178.5], [1.96, 3.61, 158.06]],
  wing: ["fc_taihemen", [11.8, 4.1, 345.23], [25.02, 3.3, 324.7]],
  coffer: ["fc_taihemen", [-28.37, 1.73, 333.55], [-25.16, 1.05, 329.54]],
  pavilion: ["fc_taihemen", [28.67, 1.72, 334.45], [25.16, 1.45, 329.54]],
  fore: ["fc_taihe", [0, 10.25, 150], [0, 18, 92]],
  court: ["fc_taihe", [-9, 2.1, 190], [-2, 0.8, 163]],
  stone: ["fc_steps", [0, 2.45, 169], [0, 4, 160.7]],
  upper: ["fc_steps", [0, 7.94, 154], [0, 7.35, 149.9]],
  side: ["fc_steps", [-17.3, 2.44, 163.4], [-7.9, 2.78, 157.1]],
  altar: ["fc_steps", [47, 21, 186], [4, 5, 141]],
  tower: ["fc_wumen", [0, 14.8, 548], [0, 21, 470]],
  gate: ["fc_taihemen", [0, 3.1, 378], [0, 7, 306]],
  brick: ["fc_taihe", [4.85, 1.59, 211.7], [2.7, 0.29, 206.8]],
  wuying: ["fc_eaves", [-221.5, 2.5, 321], [-221.5, 6.23, 289]],
  rear: ["fc_three_halls", [15.7, 4, -74], [8.5, 3.7, -66]],
  verge: ["fc_taihemen", [29, 2.4, 335], [20, 1, 330]],
  burner: ["fc_steps", [16.5, 4.41, 159], [10.5, 4.7, 155]],
  inside: ["fc_qianqingmen", [0, 3.4, -89], [0, 4, -124]],
  wmroad: ["fc_wumen", [5, 1.85, 530], [0, 2, 495]],
  plaza: ["fc_taihe", [11, 3, 244], [0, 11, 120]],
  wmbeam: ["fc_lattice", [-2, 17.4, 495], [-5.26, 21.13, 482.6]],
  wmside: ["fc_lattice", [6.1, 16.23, 488], [10.16, 16.86, 480]],
  danbi: ["fc_steps", [0, 1.84, 167.3], [0, 3.57, 162.3]],
  approach: ["fc_taihe", [0, 1.7, 256], [0, 9.2, 133]],
  plinth: ["fc_taihemen", [26, 1.35, 342], [23.3, 2.35, 333.9]],
  elevation: ["fc_taihe", [0, 10.2, 162.4], [0, 18.7, 96]],
  lowrelief: ["fc_steps", [0, 1.66, 166.4], [0, 0.84, 163.95]],
  middle: ["fc_steps", [0, 4.58, 159.72], [0, 4.06, 155.62]],
  gatepier: ["fc_wumen", [-20.3, 1.65, 494], [-13.5, 1.5, 484.2]],
  lane: ["fc_steps", [13.1, 1.61, 169.45], [8.91, 1.49, 162.9]],
  stepside: ["fc_taihemen", [27.92, 1.72, 338.4], [22.42, 1.56, 330.8]],
  noonbrick: ["fc_taihe", [1.7, 1.7, 243.5], [0.9, 0.1, 236.8]],
  censers: ["fc_steps", [-30, 16.7, 177], [0, 4, 146.4]],
  stepsgate: ["fc_taihemen", [-10, 1.73, 338], [-4, 0.9, 328]],
  midheight: ["fc_steps", [-16, 4.21, 157.35], [-9, 4.61, 154.4]],
  bracket: ["fc_eaves",[10.4,15.9,117.3],[13,18.77,111.29]],
  rafters: ["fc_eaves",[16.3,15.65,112.95],[9.1,18.65,111.67]],
  porch: ["fc_eaves",[11.45,9.92,109.55],[1.3,14.32,109.3]],
  ring: ["fc_lattice",[0.72,14.13,481.36],[0.06,14.03,480]],
  window: ["fc_eaves",[-0.85,13.02,110.7],[0.35,13.47,108.1]],
  rail: ["fc_steps",[16.72,3.66,161.95],[14.85,3.15,158.5]],
  spout: ["fc_steps",[19.14,2.87,161.08],[18.5,2.39,158.95]],
  stairs: ["fc_steps",[-13.1,1.65,169.45],[-8.91,1.49,162.9]],
  base: ["fc_eaves",[10.65,8.97,112.8],[8.7,8.57,110.52]],
  wumendetail: ["fc_lattice",[3.18,18.6,489.4],[0.3,22.16,483.58]],
  zhonghe: ["fc_three_halls",[9.1,15.5,46.3],[4.4,18.64,40.5]],
  baohe: ["fc_three_halls",[14,12.91,-12],[8.1,16.77,-18.7]],
  taihegate: ["fc_taihemen",[9.3,7.65,325],[4.2,11.46,319.12]],
  qianqing: ["fc_qianqingmen",[-6.8,6.14,-110.32],[-4,9.3,-115.9]],
  north: ["fc_shenwumen",[-6.6,15.56,-481.68],[-2.1,18.56,-476.57]],
  cornerdetail: ["fc_corner",[368.8,12.8,-455],[364.1,14.81,-458.08]],
  dougong: ["fc_eaves",[-4.8,18.16,114.3],[-3,18.74,111.7]],
  wood: ["fc_lattice",[-2.1,16.2,485.6],[0.9,19.69,482.8]],
};
export function openCraftView(id,shot,go){
  if(!Object.hasOwn(details,id))return;
  const [parent,eye,target]=details[id];
  if(parent===shot)go(eye,target,0,true);
}

