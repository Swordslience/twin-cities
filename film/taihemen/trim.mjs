export function seal(gate){
 const model=gate.model,scene=model.parent,wing=scene.getObjectByName('A01_sides');
 if(wing.getObjectByName('A01_edge_trim'))return;
 const trim=new model.constructor();
 trim.name='A01_edge_trim';wing.add(trim);
 for(let k=-1;k<=1;k++)for(let side of [-1,1]){
   const stile=model.getObjectByName('Boards_West').clone(true);
   stile.position.set(6.03*k+side*2.583,.127,.195-(k?.045:0));
   stile.scale.set(.124,1.027,.375);
   for(const c of [...stile.children])if(!['Joint shadow','Oxblood edges','Deep red lacquer'].includes(c.material.name))stile.remove(c);
   const post=model.getObjectByName('Boards_West').clone(true);
   post.position.set(6.03*k+side*2.58,.139,.204-(k?.045:0));
   post.scale.set(.100,1.026,.29);
   trim.add(stile,post);
 }
 return trim;
}
