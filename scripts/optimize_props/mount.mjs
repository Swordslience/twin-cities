// Scene-only adjustments. Remove scanned pedestals and modern barriers before
// registering each object to the custom plinths on the historic teaching model.
export function mount(id,index,pos,norm,uv,far) {
 const cutoff=({pillar:.2,urn:.24,tortoise:.243})[id]||0;
 const p=[],n=[],u=[],indices=[],remap=new Map();
 function append(i,flatUv=-1){
   const key=flatUv>=0?i+':'+flatUv:i;
   if(remap.has(key))return remap.get(key);
   const j=p.length/3;
   const shift=(id==='pillar' ? [.015,-.004] : id==='urn'?[-.004,-.005]:[0,0]);
   let x=pos[3*i]-shift[0],z=pos[3*i+2]-shift[1];
   const y=Math.max(0,pos[3*i+1]-cutoff);
   if(id==='trunk'){
     // Taper the bark into the willow, correcting the lean of the separate scan.
     const k=1-.54*Math.pow(y,4);
     x=(x-.041+.077*y*y)*k;
     z=(z+.014)*k;
   }
   p.push(x,y,z);
   n.push(norm[3*i],norm[3*i+1],norm[3*i+2]);
   const t=flatUv>=0?flatUv:i;
   u.push(uv[t*2],uv[t*2+1]);remap.set(key,j);return j;
 }
 for(let a=0;a<index.length;a+=3){
   const tri=[index[a],index[a+1],index[a+2]];
   if(cutoff&&tri.every(i=>pos[3*i+1]<=cutoff))continue;
   if(id==='pillar'&&tri.some(i=>pos[3*i+1]<.28 && Math.hypot(pos[3*i]-.015,pos[3*i+2]+.004)>.078))continue;
   if(id==='tree'&&tri.every(i=>pos[3*i+2]<-.205 && pos[3*i+1]<.424 && Math.abs(pos[3*i])<.18))continue;
   // Some collapsed triangles bridge distant atlas islands. Where one corner
   // jumps, only sample from the two consistent corners of that triangle.
   let outlier=-1,origin=-1;
   if(!far){
     let max=0,min=100,short=0;
     for(let j=0;j<3;j++){
       let first=tri[j]*2,second=tri[(j+1)%3]*2;
       const d=(uv[first]-uv[second])**2+(uv[first+1]-uv[second+1])**2;
       if(d<min){min=d;short=j} max=Math.max(max,d);
     }
     if(max>.0025&&min<max*.09){outlier=(short+2)%3;origin=tri[short];}
   }
   for(let j=0;j<3;j++)indices.push(append(tri[j],j===outlier?origin:-1));
 }
 return [new Uint32Array(indices),new Float32Array(p),new Float32Array(n),new Float32Array(u)];
}
