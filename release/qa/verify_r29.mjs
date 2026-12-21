// Usage: node release/qa/verify_r29.mjs ../dist29
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import * as T from '../../vendor/three/build/three.module.js';
import {place,finish} from '../../js/tc_instance_rows.js';
import {createGrove} from '../../js/tc_grove.js';
const out=path.resolve(process.argv[2]),read=p=>fs.readFileSync(path.join(out,p));
const book=JSON.parse(read('book.js').toString().split('self.BOOK=')[1].slice(0,-1));
const ix=JSON.parse(read('shared/index.js').toString().split('window.TC_INDEX=')[1].slice(0,-1));
const catalog=JSON.parse(fs.readFileSync(fileURLToPath(new URL('../files.json',import.meta.url))));
const expected=structuredClone(catalog);
for(const k of Object.keys(expected.uploads))if(/-balanced$/.test(k))delete expected.uploads[k];
assert.deepEqual(ix,expected);
const hd=ix.uploads['beijing-baked-hd'],baked=ix.uploads['beijing-baked'],ultra=ix.uploads['beijing-ultra'];
assert.deepEqual(hd.start,baked.start);
assert.deepEqual(hd.sky,baked.sky);
assert.equal(Object.keys(hd.base).length,Object.keys(baked.base).length);
for(const [p,id] of Object.entries(hd.base)){
  assert.equal(id,(/\/fine\/|sq_memorial_zhengyang/.test(p)?ultra:baked).base[p],p);
}
assert.equal(hd.base['assets/models_opt/sq_plaza_monument.glb'],ultra.base['assets/models_opt/sq_plaza_monument.glb']);
assert.equal(hd.base['assets/models_opt/sq_memorial_zhengyang.glb'],ultra.base['assets/models_opt/sq_memorial_zhengyang.glb']);
for(const [p,[n,h]] of Object.entries(book.files)){
  const raw=read(p);assert.equal(raw.length,n,p);
  assert.equal(createHash('sha256').update(raw).digest('hex'),h,p);
}
for(const [key,cfg] of Object.entries(expected.uploads)){
  const list=Object.values(book.editions[key]).flat(),all=new Set(list);
  assert.equal(list.length,all.size,'duplicate offline URL '+key);
  for(const id of [...Object.values(cfg.base),...cfg.start.map(x=>x.id),...Object.values(cfg.near),cfg.sky?.id].filter(Boolean)){
    for(const [p] of ix.map[id].parts)assert(all.has(p),key+' missing '+p);
  }
}
const basePath=path.resolve(out,'../dist28/book.js');
if(fs.existsSync(basePath)){
  const baseline=JSON.parse(fs.readFileSync(basePath,'utf8').split('self.BOOK=')[1].slice(0,-1));
  const plates=Object.keys(baseline.files).filter(p=>/^atlas\/view\/(fc_|sq_)/.test(p));
  assert.equal(plates.length,53);
  for(const p of plates)assert.deepEqual(book.files[p],baseline.files[p],p+' changed');
  console.log('all 53 Beijing atlas hashes equal R28');
}
console.log('archive',book.id,Object.keys(book.files).length,'checksums and all edition dependencies OK');
globalThis.TC={renderStats:{}};
const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),8);
const a={},b={},c={};mesh.castShadow=true;
function upload(items,scale=1){
  mesh.count=0;
  for(const item of items){
    const n=place(mesh,item,scale);
    if(n>=0)mesh.setMatrixAt(n,new T.Matrix4().makeTranslation([a,b,c].indexOf(item)*4,0,0));
  }
  finish(mesh);
  assert.equal(mesh.visible,!!items.length);assert.equal(mesh.count,items.length);
}
upload([a,b]);const v=mesh.instanceMatrix.version;mesh.instanceMatrix.clearUpdateRanges();
upload([a,b]);assert.equal(v,mesh.instanceMatrix.version);
upload([a,c]);assert.deepEqual(mesh.instanceMatrix.updateRanges,[{start:16,count:16}]);
upload([c,a]);assert.deepEqual(mesh.instanceMatrix.updateRanges,[{start:0,count:32}]);
upload([a]);assert.equal(mesh.boundingSphere.center.x,0);upload([]);upload([a]);upload([a],2);
assert(TC.castersChanged);
console.log('instance skip, replacement, pending range, shrink, restore and scaling OK');
const grove=createGrove(),root=new T.Group(),eye=new T.PerspectiveCamera(30,1,.1,100);
eye.position.set(0,0,0);eye.lookAt(0,0,-10);eye.updateMatrixWorld();
const stand={detail:true},trans=[new T.Matrix4().makeTranslation(0,0,-10),new T.Matrix4().makeTranslation(0,6, -10),new T.Matrix4().makeTranslation(8,0,-10)];
const tree=new T.Mesh(new T.BoxGeometry(.1,.1,.1),new T.MeshBasicMaterial());
grove.add(root,tree,new Map([['k',trans]]),new Map([['k',stand]]),true);
grove.update(eye,root,null,false);assert.equal(root.children[0].count,1);
grove.update(eye,root,{intersectsSphere:s=>s.center.x>5},false);assert.equal(root.children[0].count,2);
grove.update(eye,root,null,false);assert.equal(root.children[0].count,1);
eye.position.y=-8.84;eye.lookAt(0,-8.84,-10);eye.updateMatrixWorld();
grove.update(eye,root,null,true);assert.equal(root.children[0].count,1);
grove.update(eye,root,null,false);assert.equal(root.children[0].count,0);
console.log('independent sun coverage, reflected-only tree, hidden water and stationary view OK');
