import * as T from 'three';

// Sprays grow from the outside of the original crowns and stay fixed in world space.
function twigGeometry(chunk,dims){
 const geo=chunk.lod[0].ob.geometry,P=geo.attributes.position,M=geo.attributes.mid;
 const belt=chunk.g!==17,shrub=chunk.i>=936,small=chunk.g===23;
 const cypress=!belt&&dims[0]<6;
 const samples=new Map();let seed=chunk.i;
 const rand=()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296};
 const step=small?.19:shrub?1.20:belt?1.35:.60;
 for(let i=0;i<P.count;i++){
  const k=M.getX(i)%256;
  if(!((k>=14&&k<=17)||(k>=160&&k<=163)||(k>=113&&k<=120)))continue;
  let x=P.getX(i),y=P.getY(i),z=P.getZ(i);
  let a=(x-.5)*dims[0],b=(y-.5)*dims[1],h=z*dims[2];
  let cell,score;
  if(cypress){
   const layer=Math.floor(h/.198),theta=Math.atan2(b,a)+Math.PI;
   cell=layer*100+Math.floor(theta*(z>.87?2.85:5.8));score=a*a+b*b+rand()*.045;
  }else{
   cell=(Math.floor((a+32)/step)*128+Math.floor((b+32)/step))*128+Math.floor(h/step);
   score=h+rand()*.42
  }
  const last=samples.get(cell);
  if(!last||last.score<score)samples.set(cell,{x,y,z,a,b,score});
 }
 const vertices=[],uv=[],shade=[],indices=[];
 for(const {x,y,z,a,b} of samples.values()){
  let angle=Math.atan2(b,a)+(rand()-.5)*(cypress?1.41:5.9);
  const vx=Math.cos(angle),vy=Math.sin(angle);
  const size=(.51+.80*rand())*(small?.38:shrub?2.05:belt?2.74:cypress?.72:1.04);
  const w=size*(cypress?.64:1.12),h=size*(cypress?1.12:.90);
  const lean=cypress?.10+rand()*.38:.26+.58*rand(),slope=(rand()-.5)*.51;
  const twist=cypress?(rand()-.5)*.45:0.;
  const flip=rand()<.5?-1:1;
  const l=vertices.length/3;
  const tone=(.69+rand()*.63)*(cypress?.98:belt?1.25:1.08);
  for(const [s,t] of [[-1,0],[1,0],[-1,1],[1,1]]){
   const off=lean*(t-.27)*size+(cypress?.042:small?.018:.06),span=s*w*.5+twist*t*w;
   vertices.push(x+(off*vx-span*vy)/dims[0],y+(off*vy+span*vx)/dims[1],z+((t-.34)*h+slope*span)/dims[2]);
   uv.push((cypress||shrub?0:.5)+.25+flip*s*.248,.003+t*.994);shade.push(tone*(.56+.64*t))
  }
  indices.push(l,l+1,l+2,l+2,l+1,l+3);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('tone',new T.Float32BufferAttribute(shade,1));g.setIndex(indices);
 return g
}
const vertexShader=`
 uniform mat4 sunMatrix;uniform vec3 sunDir;
 uniform float threshold,focal,hFactor;
 varying float fade;
 varying vec2 tc;varying vec4 lit; varying vec3 pos;
 attribute float tone;
 void main(){
  vec4 p=instanceMatrix*vec4(position,1.);pos=p.xyz;
  vec3 center=(instanceMatrix*vec4(.5,.5,.5,1.)).xyz;
  vec3 v=p.xyz-center;
  vec3 x=instanceMatrix[0].xyz,y=instanceMatrix[1].xyz,z=instanceMatrix[2].xyz;
  float h=hFactor<.0?length(z):.51*hFactor*sqrt(dot(x,x)+dot(y,y)+dot(z,z));
  fade=1.-smoothstep(threshold,threshold*1.85,h*focal/max(.08,distance(center,cameraPosition)));
  v.z=length(v.xy)*.52+.15;
  lit=vec4((sunMatrix*vec4(pos+sunDir*.068,1.)).xyz*.5+.5,tone*(.69+.45*max(.0,dot(normalize(v),sunDir))));
  tc=uv;gl_Position=projectionMatrix*viewMatrix*p;
 }
`;
const fragmentShader=`
 uniform sampler2D twigs;uniform highp sampler2D smA;
 uniform float sunMode,exposure,hazePower;varying float fade;
 varying vec2 tc;varying vec4 lit;varying vec3 pos;
 void main(){
  vec4 pixel=texture2D(twigs,tc);
  float d=distance(pos,cameraPosition);

  if(pixel.a<.36+.644*fade)discard;
  float vis=step(lit.z-.000028,texture2D(smA,lit.xy).x);
  if(max(abs(lit.x-.5),abs(lit.y-.5))>.492)vis=.74;
  float dusk=step(2.5,sunMode);
  float g=clamp((pixel.g*.81+pixel.r*.19)*1.61-.19,.058,.81);
  vec3 col=vec3(.83,1.,.61)*(.007+g*.89)*lit.w*mix(.68,1.,vis)*sqrt(exposure);
  col*=mix(vec3(1.06,1.,1.),vec3(1.1,.81,.72),dusk);
  // Match the host atmosphere. Resolve subpixel clusters toward the canopy's average radiance.
  float depth=smoothstep(90.,345.,d);
  vec3 haze=mix(vec3(.496,.553,.638),vec3(.635,.665,.687),smoothstep(340.,1340.,d));
  haze=mix(haze,vec3(.89,.695,.55),dusk);
  col*=1.+depth*.107;
  col=mix(col,vec3(.217,.263,.153)*sqrt(exposure)*mix(vec3(1.),vec3(1.1,.81,.72),dusk),.49*smoothstep(156.,525.,d));
  float fog=min(1.-exp(-pow(max(0.,d-34.)*.00249,1.62)),.766+.102*smoothstep(1020.,1880.,d))*hazePower;
  col=mix(col,haze,clamp(fog,0.,.985));
  col+=vec3(.011,.011,.018)*depth*hazePower*(1.-smoothstep(435.,850.,d));
  gl_FragColor=vec4(col,1.);
 }
`;
export function makeSprigs(tex,U){return [93.,38.,12.,22.].map((threshold,index)=>new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{...U,twigs:{value:tex},threshold:{value:threshold},focal:{value:1300},hFactor:{value:[-1,1.2,.68,1.4][index]}},side:T.DoubleSide}));
}
export function installSprigs(mats,scene,chunks){
 const cached=new Map();
 for(const c of chunks){
  if(c.originalPlant||(c.g!==17&&c.g!==22&&c.g!==23))continue;
  const belt=c.g===22;
  const source=c.native||c;
  if(!cached.has(source))cached.set(source,twigGeometry(source,source.dims));
  const geo=cached.get(source);
  const ob=new T.InstancedMesh(geo,mats[c.g===23?3:belt?(c.i>=936?2:1):0],c.count);
  ob.frustumCulled=false;ob.count=0;ob.visible=false;ob.matrixAutoUpdate=false;
  ob.renderOrder=24;ob.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(ob);c.sprig=ob;
 }
}

