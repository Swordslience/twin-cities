// Slots hold immutable placements, not their camera-dependent distance/LOD.
// A skipped render can leave pending ranges on the attribute: fold those in before a later upload.
const rows=new WeakMap();
export function place(mesh,item,scale=1){
  let state=rows.get(mesh);
  if(!state){state={items:[],scales:[],first:Infinity,last:0};rows.set(mesh,state);}
  const n=mesh.count++;
  if(state.items[n]===item && state.scales[n]===scale)return -1;
  state.items[n]=item;state.scales[n]=scale;
  state.first=Math.min(state.first,n);state.last=n+1;
  return n;
}
function upload(a,first,last){
  if(!a)return;
  let start=first*a.itemSize,end=last*a.itemSize;
  for(const r of a.updateRanges){start=Math.min(start,r.start);end=Math.max(end,r.start+r.count);}
  a.clearUpdateRanges();a.addUpdateRange(start,end-start);a.needsUpdate=true;
}
export function finish(mesh,bounds=true){
  const state=rows.get(mesh);
  mesh.visible=mesh.count>0;
  if(!state)return;
  const changed=state.first<state.last;
  if(!changed && state.count===mesh.count)return;
  if(mesh.castShadow)TC.castersChanged=true;
  if(changed){
    upload(mesh.instanceMatrix,state.first,state.last);
    upload(mesh.instanceColor,state.first,state.last);
    state.first=Infinity;state.last=0;
  }
  if(bounds && mesh.visible)mesh.computeBoundingSphere();
  state.count=mesh.count;
}
