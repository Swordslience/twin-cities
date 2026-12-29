import * as T from 'three';
import {frag} from './shaders.js';
// Reconstructed still water. Dimensions below use the fountain's own coordinates.
export function basin(root,matrix,U){
 const vertexShader=`
 varying vec3 world,localP,unitN;
 void main(){
  vec4 p=instanceMatrix*vec4(position,1.);world=p.xyz;
  localP=position;unitN=normalize(mat3(instanceMatrix)*normal);
  gl_Position=projectionMatrix*viewMatrix*p;
 }
 `;
 const fragmentShader=frag.slice(0,frag.indexOf('void main(){')).replace('varying float cavity;','').replace('varying vec4 tint;','').replace('varying vec4 props;','')+`
 varying vec3 localP,unitN;
 uniform float jet;
 void main(){
  vec3 v=normalize(cameraPosition-world);
  vec2 delta=localP.xz-vec2(.069,.013);
  float d=length(delta);
  vec2 radial=delta/max(d,.00001);
  float strength=(.111+.032*cos(d*105.))*exp(-d*4.3);
  float phase=146.*d+sin(d*33.)*.5;
  vec2 rip=radial*(cos(phase)+.37*cos(phase*1.66))*strength;
  rip+=.009*vec2(sin(localP.z*106.+localP.x*38.),sin(localP.x*128.-localP.z*41.));
  vec3 n=jet>.5?normalize(unitN):normalize(vec3(-.37*rip.x-.93*rip.y,-.93*rip.x+.37*rip.y,1.));
  vec3 reflected=reflect(-v,n);
  float facing=clamp(abs(dot(v,n)),0.,1.);
  float fres=.032+.74*pow(1.-facing,4.);
  float nd=clamp(dot(n,sunDir),0.,1.);
  float vis=visibility(world,n,nd);
  if(localOn>.5){float w;float detailVis=nearVisibility(world,n,nd,w);vis=mix(vis,detailVis,w);}
  float rim=min(.34-abs(localP.x+.005),.27-abs(localP.z-.074));
  vec3 bed=vec3(.049,.138,.135)*(.46+.54*smoothstep(-.01,.089,rim));
  vec3 sky=mix(vec3(.46,.39,.30),vec3(.48,.71,.94),smoothstep(.04,.4,reflected.z));
  sky=mix(sky,vec3(.85,.54,.31),.58*step(2.5,sunMode));
  vec3 col=mix(bed*(.63+.7*vis),sky,clamp(fres+.025+1.08*rip.x-.72*rip.y,0.,.96));
  col+=vec3(.09,.12,.13)*exp(-d*45.)*(1.+.7*sin(phase));
  if(jet>.5)col=mix(vec3(.095,.215,.215),sky,.33+.53*fres);
  float shine=pow(max(0.,dot(reflected,sunDir)),jet>.5?54.:260.);
  col+=vec3(1.,.88,.71)*shine*vis*1.5;
  gl_FragColor=vec4(grade(col*exposure),1.);
 }
 `;
 const plane=new T.PlaneGeometry(.754,.603);plane.rotateX(-Math.PI/2);plane.translate(-.005,.303,.074);
 const arc=new T.QuadraticBezierCurve3(new T.Vector3(.047,.579,-.094),new T.Vector3(.054,.531,-.035),new T.Vector3(.07,.292,.016));
 const pipe=new T.TubeGeometry(arc,40,.004,16,false);
 for(const [i,geo] of [plane,pipe].entries()){
  const mat=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{...U,jet:{value:i}}});
  const water=new T.InstancedMesh(geo,mat,1);water.setMatrixAt(0,matrix);root.add(water);
 }
}

