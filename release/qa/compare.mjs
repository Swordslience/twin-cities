import fs from 'node:fs';import sharp from 'sharp';
const [a,b]=process.argv.slice(2);const root=t=>'r30qa/'+t+'/';const rows=t=>JSON.parse(fs.readFileSync(root(t)+'results.json')).rows;
const orig=new Map(rows(a).map(x=>[x.id,x.state]));const diff=[];
for(const {id,state} of rows(b)){
const src=orig.get(id);if(!src||!fs.existsSync(root(a)+id+'.png')||!fs.existsSync(root(b)+id+'.png'))continue;
const decode=t=>sharp(root(t)+id+'.png').removeAlpha().raw().toBuffer({resolveWithObject:true});const [{data:x,info:i},{data:y}]=await Promise.all([decode(a),decode(b)]);
let sum=0,count=0,changed=0,max=0;
for(let j=i.width*3*58;j<x.length-i.width*3*62;j+=3){
 const d=Math.max(Math.abs(x[j]-y[j]),Math.abs(x[j+1]-y[j+1]),Math.abs(x[j+2]-y[j+2]));
 sum+=d;count++;if(d>10)changed++;max=Math.max(max,d);
}
diff.push({id,camDelta:Math.max(...src.cam.map((v,i)=>Math.abs(v-state.cam[i]))),mae:+(sum/count).toFixed(4),over10:+(100*changed/count).toFixed(4),max,deltaCalls:state.calls-src.calls,deltaTris:state.tris-src.tris});
}
diff.sort((x,y)=>y.mae-x.mae);fs.writeFileSync(root(b)+'vs-'+a+'.json',JSON.stringify(diff,null,1));console.log('frames',diff.length,'exact',diff.filter(x=>!x.max).length,'under1%',diff.filter(x=>x.over10<1).length,'diffCam',diff.filter(x=>x.camDelta>1e-6).length);for(const v of diff.slice(0,9))console.log(v.id,v.mae,v.over10,v.deltaCalls,v.deltaTris);
