import * as T from 'three';
import {MeshoptDecoder as decoder} from 'meshoptimizer/decoder';
import {profiles,bytes,loadImage} from './stone.js';
import {frag} from './shaders.js';
const vert=`
attribute vec4 pigment;
attribute float occl;
varying vec3 world;
varying vec4 tint;
varying float cavity;
varying vec2 st;
varying vec3 shape;
void main(){
 world=(instanceMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 tint=pigment;cavity=1.-occl;st=uv;shape=normal;
}`;
const code=frag.slice(0,frag.indexOf('void main()')).replace('varying vec4 props;','')+`
uniform sampler2D panel,wares;
varying vec3 shape;
float noise2(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float lineWidth(float x,float w,float aa){return smoothstep(w-aa,w+aa,x);}
void main(){
 vec3 dx=dFdx(world),dy=dFdy(world);
 vec3 n=normalize(cross(dx,dy)+vec3(1.e-14));
 vec3 v=cameraPosition-world;
 float dist=max(length(v),.001);v/=dist;
 vec3 a=abs(n);
 vec3 p=world-vec3(-85.,91.,1.58);
 vec2 uv=a.z>max(a.x,a.y)?p.xy:a.x>a.y?p.yz:p.xz;
 float col=tint.w*255.;
 int kind=int(col+.5);
 float cloth=0.,metal=0.,rough=.71,relief=0.;
 vec3 color=pow(tint.rgb,vec3(2.16));
 float grain=texture2D(t9,uv*.76).r-.63;
 float grit=texture2D(t6,uv*1.68).r-.67;
 float rock=texture2D(t1,uv*.58).g-.735;
 float roughness=texture2D(t13,uv*.237).r;
 float weather=(texture2D(t7,uv*.29).r-.61)*.67+grit*.26+grain*.28;
 vec2 grad=fwidth(uv);
 float px=max(grad.x,grad.y);
 float loss=1.-smoothstep(.02,.065,px);
 if(kind==2){
  vec2 u=uv+vec2(grain,grit)*.008;
  vec2 cell=u*vec2(2.53,10.24);
  cell.x+=mod(floor(cell.y),2.)*.49;
  float f=noise2(floor(cell));
  vec2 b=(.5-abs(fract(cell)-.5))*vec2(.395,.0977);
  float mortar=lineWidth(min(b.x,b.y),.008+grain*.004,min(.1,.002+px*.71));
  color*=vec3(.75+f*.36,.64+f*.51,.61+f*.47);
  color=mix(vec3(.49,.354,.239)*(.9+rock),color,mix(.817,mortar,loss));
  color*=1.+weather+grit*.37;
  relief=(mortar-.5)*.008*loss+grit*.003;
 }else if(kind==4||kind==17){
  vec2 w=kind==4?uv:uv.yx;
  float streak=texture2D(t5,w*vec2(.286,1.87)).r;
  color*=clamp(.98+1.054*(streak-.496)+weather*.48,.49,1.48);
  relief=(streak-.45)*.0041;rough=.57;
 }else if(kind==5){
  metal=.74;rough=.34; color*=.98+.55*grain+.42*rock;
 }else if(kind==6||kind==16){
  cloth=.47;
  color*=.91+weather*.43+grain*.71;
  relief=grain*.0013;
  if(kind==16){vec2 uv2=p.xy*vec2(9.,8.);color=mix(color,vec3(.62,.328,.122),.8*step(.8,abs(sin(uv2.x+uv2.y)*cos(uv2.x-uv2.y))));}
 }else if(kind>=18){
  float tile=float(kind-18);
  vec2 pp=(vec2(mod(tile,2.),1.-floor(tile*.5))+mix(vec2(.01),vec2(.99),st))*.5;
  color=pow(texture2D(wares,pp).rgb,vec3(2.14))*(1.16+.6*weather);
  relief=grain*.002;
 }else if(kind==8){
  color=pow(texture2D(panel,st).rgb,vec3(2.16))*(1.05+weather*.22);
  float ground=smoothstep(.07,.42,color.r-color.g*2.3);
  color=mix(color,color*vec3(.962,1.18,1.08)+vec3(.005,.005,.003)+vec3(.11,.081,.052)*smoothstep(.059,.17,grain+rock*.36)*.24,ground);
  relief=grain*.001;
 }else if(kind==9){
  vec2 coord=abs(vec2(p.x-12.,p.y-(p.y<10.26?5.15:16.93)));
  vec2 dims=p.y<10.26?vec2(2.65,2.218):vec2(6.046,3.655);
  vec2 grid=p.xy*24.;
  vec2 t=abs(fract(grid)-.5);
  float f=noise2(floor(grid));
  float gap=lineWidth(max(t.x,t.y),.443,.037+px*7.);
  float edge=max(coord.x-dims.x,coord.y-dims.y);
  float bands=min(abs(edge-.71),min(abs(edge-1.456),abs(edge-.175)));
  vec3 black=vec3(.036,.035,.031);
  if(bands<.049||abs(edge-.417)<.039||abs(edge-1.28)<.03)color=black;
  if(edge>.197&&edge<.411)color=mix(black,vec3(.636,.286,.077),step(.02,cos(30.*uv.x)*cos(30.*uv.y)));
  if(edge>.759&&edge<1.22){
    float t=mod(floor(uv.x*3.)+floor(uv.y*3.),2.);
    color=mix(vec3(.255,.053,.027),vec3(.041,.076,.067),t);
  }
  if(edge>1.605||edge<-.058){
    vec2 g=abs(fract(uv*1.23)-.5);
    float s=g.x+g.y;
    if(s<.163||s>.934)color=s<.102?vec3(.321,.094,.058):black;
  }
  color*=1.+.22*(f-.5)+weather*.64;
  color=mix(color,vec3(.115,.085,.071),gap*.51*loss);
  relief=-gap*.001*loss;rough=.438;
 }else if(kind==10){
  float rip=texture2D(t9,uv*vec2(.87,1.24)).r;
  n=normalize(vec3((rip-.596)*.241+.019*sin(uv.y*41.+sin(uv.x*22.)),grit*.297,1.));
  color=vec3(.059,.278,.236)*(.833+.75*grit+.4*rock);
  rough=.125;
 }else if(kind==11){
  cloth=.57;color*=.93+.42*weather+.51*grit;
 }else if(kind==13){
  vec3 s=normalize(shape);n=dot(s,n)>0.?s:-s;
  relief=.001*grain;color*=1.+.29*weather;rough=.49;
 }else if(kind==14){
  color*=.99+.86*weather+.51*rock-.26*roughness;
  relief=grain*.008+rock*.003;
 }else if(kind==1){
  color*=.985+.615*rock+.72*weather;relief=.0046*grain+.0017*rock;rough=.542;
 }else{
  color*=.94+1.02*weather+.347*rock+.367*grit;relief=grain*.003+grit*.001;
  if(kind==7)rough=.38;
  if(kind==12){color*=1.15+.63*texture2D(t9,p.xy*10.).g;relief=.0007*texture2D(t7,p.xy*11.).g;}
  if(kind==3&&a.z<.52){
   float bands=smoothstep(.24,.79,roughness)*(.57+.47*grain);
   color*=1.-.18*bands*(1.-smoothstep(1.,3.65,p.z));
  }
 }
 if(kind==3&&tint.r>tint.g*1.7&&a.z<.52){
  float plaster=texture2D(t1,uv*.63).g;
  float fine=texture2D(t9,uv*2.41).r-.57;
  float rub=smoothstep(.67,.83,plaster-.52*grain+.21*weather+.16*cavity);
  float edgeWear=(1.-smoothstep(.01,.19,abs(p.z-.072)+.055*grain))*.18+smoothstep(.43,.83,cavity)*.07;
  color=mix(color*vec3(.966,1.105,1.097),vec3(.43,.264,.155),.012+(.077+edgeWear)*rub);
  color*=clamp(1.+weather*.54+fine*.36,.68,1.26);
  relief+=.0027*fine+.0016*rub;rough=.84-.09*rub;
 }
 vec3 e=cross(dy,n),b=cross(n,dx);float det=max(abs(dot(dx,e)),.000000003);
 vec3 slope=(dFdx(relief)*e+dFdy(relief)*b)/det;
 n=normalize(n-clamp(slope,vec3(-.239),vec3(.239))*(1.-smoothstep(12.,36.,dist)));
`+frag.slice(frag.indexOf(' float morning='),frag.indexOf(' vec3 probe='))+`
 float sky=.5+.5*n.z;
 float home=1.-smoothstep(.5,4.7,-p.y);
 float under=step(-22.96,p.x)*step(p.x,-.8)*smoothstep(-1.,3.,p.y)*step(p.z,14.38);
 vec3 bounce=mix(vec3(.249,.151,.101),vec3(.269,.27,.31),sky);
 bounce*=mix(.84,1.,vis)*(1.-.92*cavity);
 float door=1.-smoothstep(.18,5.75,p.y);
 bounce*=mix(1.,.732,under);
 bounce+=vec3(.18,.101,.044)*under*(.168+.78*door)*(.571+.401*max(0.,-n.y));
 if(kind==13){
  bounce=(vec3(.163,.117,.094)+vec3(.496,.426,.332)*max(.0,dot(n,normalize(vec3(-.794,-.55,.672)))))*(1.-.99*cavity);
  bounce+=vec3(.058,.047,.029)*max(n.z,0.);
 }
 if(kind==12||kind==7||kind>=18)bounce+=vec3(.124,.102,.082)*max(.0,dot(n,normalize(vec3(-.52,-.871,.601))));
 if(kind==1||kind==3||kind==2||kind==14){
  float level=p.z;
  if(p.x<-.523&&p.z>4.489&&p.z<14.36)level=mod(p.z-4.485,3.38);
  if(p.z>-.011)bounce*=.776+.224*smoothstep(.0,.414,level);
 }
 float inner=0.;
`+frag.slice(frag.indexOf(' float lit='),frag.indexOf(' res*=exposure'))+`
 if(kind==10){
  float fres=pow(1.-max(0.,dot(v,n)),4.);
  bool atrium=p.y<10.;
  vec2 off=p.xy-vec2(12.,atrium?5.002:16.93);
  vec3 dir=reflect(-v,n);
  vec2 tr=off+dir.xy*(atrium?4.7:4.12)/max(.02,dir.z);
  vec2 ext=atrium?vec2(1.89,1.55):vec2(6.24,3.803);
  float open=1.-smoothstep(-.07,.083,max(abs(tr.y)-ext.y,abs(tr.x)-ext.x));
  float dt=((dir.y>0.?1.:-1.)*(ext.y+.348)-off.y)/(abs(dir.y)<.02?.02:dir.y);
  float u=off.x+dir.x*dt;
  float pillar=atrium?abs(abs(u)-2.23):abs(mod(u,2.648)-1.324);
  float litcol=(1.-smoothstep(.218,.324,pillar))*step(abs(u),ext.x+.61)*step(.0,dt)*step(dt*dir.z,4.);
  vec3 wallTone=mix(vec3(.092,.031,.019),vec3(.579,.46,.28),litcol);
  vec3 refl=mix(wallTone,vec3(.44,.652,.94),open);
  vec2 rim=(atrium?vec2(1.705,1.442):vec2(2.03,1.365))-abs(off);
  float shading=smoothstep(.106,.35,min(rim.x,rim.y));
  res*=.47+grit*.68+roughness*.187;
  res=mix(res,refl,clamp(.128+.63*fres+.136*(1.-open),.05,.854))*(.56+.44*shading);
  res+=sunlight*pow(h,122.)*vis;
 }
`+frag.slice(frag.indexOf(' res*=exposure'));
export const base=[-85,91,1.58];
export function residences(R,U,scene,chunks,urban){
 let waiting=null,items=[],state='',on=false;
 const root=new T.Matrix4().makeTranslation(...base);
 async function load(){
  const [buf,panel,wares]=await Promise.all([bytes(profiles.vicus),loadImage('pompeii',R),loadImage('wares',R)]);
  panel.anisotropy=Math.min(8,R.capabilities.getMaxAnisotropy());panel.needsUpdate=true;
  const mat=new T.ShaderMaterial({uniforms:{...U,panel:{value:panel},wares:{value:wares}},side:T.DoubleSide,vertexShader:vert,fragmentShader:code});
  let t=4;
  function take(n){let a=buf.subarray(t,t+n);t+=n;if(a.length!==n)throw Error('街区分包不完整');return a}
  let meta=JSON.parse(new TextDecoder().decode(take(new DataView(buf.buffer,buf.byteOffset,4).getUint32(0,true))));
  const group=[];
  for(let {k,n,ni,min,max,v,f} of meta){
   let a=new Uint8Array(n*16),b=n<65536?new Uint16Array(ni):new Uint32Array(ni);
   decoder.decodeVertexBuffer(a,n,16,take(v));decoder.decodeIndexBuffer(new Uint8Array(b.buffer),ni,b.BYTES_PER_ELEMENT,take(f));
   const g=new T.BufferGeometry(),p=new Float32Array(3*n),q=new Uint16Array(a.buffer),c=new Uint8Array(4*n),ao=new Uint8Array(n),uv=new Float32Array(2*n);
   for(let j=0;j<n;j++){
    for(let l=0;l<3;l++){p[3*j+l]=min[l]+q[j*8+l]*(max[l]-min[l])/65535;c[4*j+l]=a[16*j+8+l]}
    c[4*j+3]=a[16*j+6];ao[j]=a[16*j+7];
    for(let l=0;l<2;l++)uv[j*2+l]=q[8*j+6+l]/4095
   }
   for(let [key,arr,size] of [['position',p,3],['pigment',c,4],['occl',ao,1],['uv',uv,2]])g.setAttribute(key,new T.BufferAttribute(arr,size,arr===c||arr===ao));
   g.setIndex(new T.BufferAttribute(b,1));if(k==='portrait')g.computeVertexNormals();else g.setAttribute('normal',g.attributes.position);
   const ob=new T.InstancedMesh(g,mat,1);ob.setMatrixAt(0,root);ob.name=k;group.push(ob)
  }
  if(t!==buf.length)throw Error('街区资源长度不匹配');
  // Place existing city figures by the soles of their feet. Same layers and lighting as the city.
  for(let [i,x,y,z,angle] of [[414,-14.98,-2.864,0,-.83],[451,-18.654,-2.086,0,2.15],[499,-19.8,.794,0,3.55],[502,-10.33,-2.7,0,1.7],[428,-4.23,-4.59,-.211,-1.11],[429,-3.25,-4.74,-.211,-2.8],[436,2.42,-1.36,0,.1],[481,8.869,-5.336,-.2,-.5],[444,-7.23,1.38,0,2.71],[480,-20.55,-.45,4.51,-.18]]){
   let c=chunks.find(v=>v.i===i),mat=new T.Matrix4().fromArray(c.transform),g=c.lod[0].ob.geometry;
   g.computeBoundingBox();let box=g.boundingBox.clone().applyMatrix4(mat),a=box.getCenter(new T.Vector3());
   mat.premultiply(new T.Matrix4().makeTranslation(-a.x,-a.y,-box.min.z)).premultiply(new T.Matrix4().makeRotationZ(angle)).premultiply(new T.Matrix4().makeTranslation(x,y,z)).premultiply(root);
   let ob=new T.InstancedMesh(g,urban,1);ob.setMatrixAt(0,mat);ob.name=z>3?'upper':'person';group.push(ob)
  }
  items=group;for(let ob of items){ob.visible=false;scene.add(ob)}
  document.body.dataset.houses='ready'
 }
 return {
  prepare(){return waiting??=load().catch(e=>{waiting=null;throw e})},
  get active(){return on},
  update(s){
   let live=!!(s.city&&s.home&&items.length),key=live?[s.cutHouse,s.openVilla,s.people].join(','):'off';
   if(key===state)return false;state=key;on=live;
   for(let ob of items)ob.visible=live&&!(s.cutHouse&&['roofA','facade','upper'].includes(ob.name))&&!(s.openVilla&&ob.name==='roofB')&&(s.people||!['person','upper'].includes(ob.name));
   return true
  },
  count(stats,fr){for(let ob of items)if(ob.visible&&fr.intersectsObject(ob)){stats.tri+=ob.geometry.index.count/3;stats.draws++}}
 }
}

