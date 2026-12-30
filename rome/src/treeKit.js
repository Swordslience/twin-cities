import * as T from 'three';

// Measure a decoded grove (GLB root space: Y up, metres) so a slot can be matched
// to the old tree's above-ground height and crown width, with the root collar
// (bottom of the woody trunk) as its anchor instead of the crown centre.
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));

export function surveyGrove(grove){
 const out={};
 for(const [name,pieces] of Object.entries(grove)){
  const box=new T.Box3().makeEmpty(),v=new T.Vector3();
  let trunk=null;
  const list=[];
  for(const pc of pieces){
   const pos=pc.geometry.attributes.position,pb=new T.Box3().makeEmpty();
   for(let i=0;i<pos.count;i++){
    v.fromBufferAttribute(pos,i).applyMatrix4(pc.local);
    pb.expandByPoint(v);box.expandByPoint(v);
   }
   list.push(Object.assign({},pc,{box:pb}));
   if(!pc.leaf&&(!trunk||pb.min.y<trunk.min.y))trunk=pb;
  }
  // Root collar: bottom centre of the lowest woody mesh. Never the crown centre
  // and never the bounding-box bottom of the leaf cards.
  let cx=(box.min.x+box.max.x)/2,cz=(box.min.z+box.max.z)/2,cy=box.min.y;
  if(trunk){
   cy=trunk.min.y;
   const band=Math.max(.04,(box.max.y-cy)*.035);
   let sx=0,sz=0,n=0;
   for(const pc of list){
    if(pc.leaf)continue;
    const pos=pc.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){
     v.fromBufferAttribute(pos,i).applyMatrix4(pc.local);
     if(v.y<=cy+band){sx+=v.x;sz+=v.z;n++}
    }
   }
   if(n){cx=sx/n;cz=sz/n}
  }
  out[name]={pieces:list,box,collar:new T.Vector3(cx,cy,cz),height:box.max.y-cy,widthX:box.max.x-box.min.x,widthZ:box.max.z-box.min.z};
 }
 return out;
}

// anchor:{x,y,z: old root point in world, a: old rotation about Z, H: old height,
//         Wx,Wy: old crown widths along the old tree's own local X / Y axes}
// M = T(base) * Rz(a) * S(kx,ky,kz) * T(-Rx90(collar)) * Rx90
export function placeGrove(sv,anchor){
 const kz=anchor.H/sv.height;
 const kx=clamp(anchor.Wx/sv.widthX,kz*.72,kz*1.38);
 const ky=clamp(anchor.Wy/sv.widthZ,kz*.72,kz*1.38);
 const q=new T.Vector3(sv.collar.x,-sv.collar.z,sv.collar.y);
 return new T.Matrix4().makeTranslation(anchor.x,anchor.y,anchor.z)
  .multiply(new T.Matrix4().makeRotationZ(anchor.a))
  .multiply(new T.Matrix4().makeScale(kx,ky,kz))
  .multiply(new T.Matrix4().makeTranslation(-q.x,-q.y,-q.z))
  .multiply(new T.Matrix4().makeRotationX(Math.PI/2));
}