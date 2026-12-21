import {writeFileSync, mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';

// Captures in addition to the 53 noon views. No rendering settings are changed.
export async function lightViews(page,dest){
 const views=[
   ['morning','fc_boughs'],['morning','fc_cypress'],['morning','fc_shore'],
   ['sunset','fc_corner'],['sunset','fc_willow'],['sunset','fc_bridge'],
   ['night','fc_taihe'],['night','fc_corner'],['night','fc_shenwumen'],['night','fc_shore'],
   ['noon','fc_square'],['noon','fc_joint']
 ];
 const folder=dest+'Light';
 mkdirSync(folder,{recursive:true});
 const rows=[];
 for(const [mood,shot] of views){
   const id=shot+'-'+mood;
   const state=await page.evaluate(async ([mood,shot])=>{
     const api=window.__TWIN_CITIES__;
     if(api.inspect().mode!==mood)api.setMood(mood);
     api.selectShot(shot,true);
     api.markShadowDirty();
     const n=api.inspect().drawn;
     await new Promise(done=>setTimeout(done,420));
     for(let i=0;i<6;i++)await new Promise(r=>requestAnimationFrame(r));
     const i=api.inspect(),s=api.stats29();
     return {shot:i.shot,mood:i.mode,cam:i.cam,target:i.target,motion:i.motion,draws:i.drawn-n,
       width:i.width,height:i.height,shadow:i.shadow,lost:window.lostGL,gl:i.gl,tier:api.tier,
       calls:i.render.calls,tris:i.render.triangles,lights:s.nightLights,treeRows:s.trees,treeBatches:s.treeBatches};
   },[mood,shot]);
   assert.equal(state.shot,shot);assert.equal(state.mood,mood);assert.equal(state.tier,'ultra');
   assert.equal(state.lights,mood==='night'?9:0);
   assert(state.draws>1 && !state.motion && state.shadow && !state.lost && !state.gl,id);
   await page.screenshot({path:folder+'/'+id+'.png'});
   rows.push({id,state});
 }
 writeFileSync(folder+'/results.json',JSON.stringify({rows},null,2));
 console.log('12 morning/sunset/night/noon views passed');
}
