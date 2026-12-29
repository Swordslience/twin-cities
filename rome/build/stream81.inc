 // Blender cross sections, resampled along the travel time of each stream.
 const rivulets=strip(),mist=strip();
 let state=373139232;
 function pick(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
 function particle(angle,speed){
  const data=[pick(),speed,pick(),pick()*71.];
  mist.grid(1,1,(i,j)=>{mist.seeds.push(...data);return [j*2-1,i*2-1,angle]});
 }
 const spillProfiles=BLENDER_TRACKS;
 for(let [speed,id,small,track] of spillProfiles){
  const rows=small?64:96,cols=small?6:10,sections=track.length/3-1;
  const a=track[0]*.00001,width=track[1]*.00001;
  function profile(index){
   let j=Math.min(sections-1,Math.floor(index)),f=index-j;
   let angle=track[j*3]*.00001,delta=track[j*3+3]*.00001-angle;
   delta-=tau*Math.round(delta/tau);
   return [angle+f*delta,(track[j*3+1]*(1-f)+track[j*3+4]*f)*1.e-5,
           (track[j*3+2]*(1-f)+track[j*3+5]*f)*1.e-5]
  }
  rivulets.grid(rows,cols,(i,j)=>{
   const [yaw,w,d]=profile(i*sections/rows);
   rivulets.seeds.push(speed,w,id,small+d);
   return [yaw,tau*j/cols,i/rows]
  });
  if(small)continue;
  const u=speed-.60*.25223;
  const hitTime=(u+Math.sqrt(u*u+4*1.237*.1344))/(2*1.237);
  for(let j=0;j<32;j++)particle(a+(pick()-.5)*width*2.6,speed+.008+.24*pick());
  if(hitTime<1.34)for(let j=0;j<11;j++)particle(profile(hitTime*sections/1.382)[0]+.082*(pick()-.5),-hitTime);
  for(let j=0;j<19;j++)particle(profile(sections)[0]+.105*(pick()-.5),-3.);
 }
 const veil=put(rivulets.finish(),waterfallVS,waterfallFS);
 const beads=put(mist.finish(),mistVS,dropsFS);

