export function fitScene(gate){
 const model=gate.model,scene=model.parent;
 const old=scene.getObjectByName('A01_sides');
 if(old)return;
 const wings=new model.constructor();
 wings.position.copy(model.position);wings.name='A01_sides';scene.add(wings);
 const mats=new Set();model.traverse(n=>{if(n.isMesh)mats.add(n.material)});
 for(const m of mats) {
  if(m.metalness>.5){
    m.envMapIntensity=1.44;
    if(m.name==='Worn gilt'||m.name==='Burnished brass')m.roughness+=.026;
  }else if(m.map){
    m.color.multiplyScalar(1.16);
    m.roughness=Math.min(1,m.roughness+.04);
    m.envMapIntensity=1.18;
  }
 }
 for(const dir of [-1,1]){
   const pair=model.getObjectByName('THM_A01').clone(true);
   pair.position.set(dir*6.03,0,-.045);
   pair.name='A01_flank_'+dir;
   for(const side of ['East','West'])pair.getObjectByName('Hinge_'+side).rotation.set(0,0,0);
   const frame=pair.getObjectByName('Portal_fixed');
   frame.traverse(n=>{
    if(!n.isMesh)return;
    const g=n.geometry.clone(),P=g.attributes.position,I=g.index,ids=[];
    for(let i=0;i<I.count;i+=3){
      const u=I.getX(i),v=I.getX(i+1),w=I.getX(i+2);
      if(dir*P.getX(u)<-2.645&&dir*P.getX(v)<-2.645&&dir*P.getX(w)<-2.645)continue;
      ids.push(u,v,w);
    }
    g.setIndex(ids);g.computeBoundingSphere();n.geometry=g;
   });
   wings.add(pair);
   for(let j=0;j<2;j++){
     const board=model.getObjectByName('Boards_West').clone(true);
     board.name='A01_solid_return_'+dir+'_'+j;
     board.position.set(dir*(10.202+2.366*j),.055,-.26);
     board.scale.set(.962,1.265,1);
     wings.add(board);
   }
 }
 return wings;
}
export function camera(t){
 const u=Math.min(1,Math.max(0,t/6));
 const sm=x=>{x=Math.max(0,Math.min(x,1));return x*x*(3-2*x)};
 const centre=sm(t/2.9);
 const dz=2.06-.17*t-7.30*sm((t-3.12)/3.75);
 const y=6.755-1.05*sm((t-.42)/4.95);
 const x=.075*(1-centre);
 const pitch=-.011+.061*sm((t-.45)/3.05);
 const z=300+dz;
 const aim=[x-.37*(1-centre),y+10*pitch,z-10];
 return {pos:[x,y,z],target:aim,t,mood:'morning',dirty:true}
}
export function closeTarget(pos,at){
 const v=at.map((n,i)=>n-pos[i]),l=Math.hypot(...v);
 return pos.map((n,i)=>n+v[i]*Math.min(1,11/l));
}

