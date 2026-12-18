import {NodeIO} from '@gltf-transform/core';
import {KHRDracoMeshCompression,EXTTextureWebP} from '@gltf-transform/extensions';
import draco from 'draco3dgltf';
import {MeshoptSimplifier as MS} from 'meshoptimizer';
import fs from 'node:fs';import path from 'node:path';import sharp from 'sharp';
await MS.ready;sharp.concurrency(2);
const io=new NodeIO().registerExtensions([KHRDracoMeshCompression,EXTTextureWebP]).registerDependencies({'draco3d.decoder':await draco.createDecoderModule({}),'draco3d.encoder':await draco.createEncoderModule({})});
const src=process.argv[2],out=process.argv[3]||'baked';
const files=['models_opt','fine'].flatMap(kind=>fs.readdirSync(src+'/assets/'+kind).filter(f=>/\.glb$/.test(f)&&!/^(rm_|.*-far)/.test(f)).map(f=>kind+'/'+f));
for(const tier of ['fast','balanced']){
 const fast=tier==='fast';
 for(const fn of files){
  const name=path.basename(fn),group=name.startsWith('memorial-'),fine=fn.startsWith('fine'),tree=name==='fc_trees.glb';
  if(process.argv[4]&&!new RegExp(process.argv[4]).test(fn))continue;
  if(fine&&!group&&!/xiezhi|stoneguardian|close/.test(fn)||fast&&/close/.test(fn)&&!name.startsWith('chiwen'))continue;
  const dst=out+'/'+tier+'/'+fn;
  if(fs.existsSync(dst)&&!process.env.REBAKE)continue;
  fs.mkdirSync(path.dirname(dst),{recursive:true});
  const from=src+'/assets/'+fn;
  const doc=await io.read(from);let input=0,output=0;
  for(const mesh of doc.getRoot().listMeshes())for(const p of mesh.listPrimitives()){
   const id=p.getMaterial()?.getName()||'';
   const pos=p.getAttribute('POSITION').getArray(),ix=p.getIndices();
   const idx=new Uint32Array(ix.getArray()),count=idx.length/3;input+=count;
   const dec=(a,b)=>fast?a:b;
   let target=count*dec(.116,.43);
   if(fine)target=group?dec(13000,86000):dec(11500,42000);
   else if(tree)target=Math.max(dec(12,40),count*dec(.004,.026));
   else if(/sculpt_/.test(id))target=dec(340,3650);
   else if(/e_petal|e_stem|tile_ribs|memorial_roof|tilecap|sq_petals/.test(id))target=count*dec(.012,.085);
   else if(/mat_bj_plinth|mat_sq_pine|mat_sq_bark|foliage_cedar|imperial_tile/.test(id))target=count*dec(.035,.168);
   else if(/e_back|e_front|memorial_plaque|sign|emblem|door|inscription|badge/.test(id))target=count*dec(.34,.72);
   else if(name==='fc_base_moat.glb')target=count;
   else if(count<1200)target=count*dec(.62,1);
   else if(count<6500)target=count*dec(.31,.68);
   const terrain=/sq_(asphalt|plaza_granite|lawn|memorial_stone|monument_base|plaza_curb|stair_lip|memorial_col|nm_stone|f_satin|gh_stone|gh_frieze|d_frieze|d_ivory|d_panel|glass_dark|zy_brick|zy_arrow_dark|d_wreath|d_upper|d_sash|e_door|hedge|monument_granite|zy_rail|nm_col|gh_marble_col|gh_glaze|gh_col_base)/.test(id);
   if(terrain||/mat_sq_/.test(id)&&count<3300)target=count;
   if(/mat_sq_(bark|pine|foliage_cedar)/.test(id))target=count*dec(.55,.78);
   if(/mat_sq_(petals|e_petal|e_stem|drip)/.test(id))target=count*dec(.042,.145);
   if(/mat_sq_(memorial_plaque|e_front|e_back)/.test(id))target=count*dec(.68,1);
   if(/mat_bj_/.test(id)&&!tree&&count<3500)target=count;
   target=Math.max(tree?9:48,Math.floor(target));
   if(count<=target){output+=count;continue}
   const scale=MS.getScale(pos,3);
   const err=tree?.25:fine?.065:/sculpt_/.test(id)?.045:Math.min(.08,dec(1.28,.43)/Math.max(.001,scale));
   let [pick]=MS.simplify(idx,pos,3,3*target,err,['Permissive','Prune','RegularizeLight']);
   if(!fine&&!/mat_sq_(bark|pine|foliage_cedar)/.test(id)&&pick.length/3>Math.max(target*1.42,260)&&!(/e_front|memorial_plaque|e_back/.test(id))){
     const [slim]=MS.simplifySloppy(idx,pos,3,null,3*target,tree?.54:Math.min(.115,err*2.1));
     if(slim.length>target*.95&&slim.length<pick.length)pick=slim;
   }
   if(pick.length<9)pick=idx;
   output+=pick.length/3;
   const [remap,len]=MS.compactMesh(pick);
   for(const att of p.listAttributes()){
    const dim=att.getElementSize(),old=att.getArray(),buf=new old.constructor(len*dim);
    for(let i=0;i<remap.length;i++){
      const j=remap[i];if(j===0xffffffff)continue;
      for(let n=0;n<dim;n++)buf[j*dim+n]=old[i*dim+n];
    }
    att.setArray(buf);
   }
   ix.setArray(len<65535?new Uint16Array(pick):pick);
  }
  for(const t of doc.getRoot().listTextures()){
    const lim=group?fast?384:1024:fast?512:1536;
    const im=sharp(t.getImage()).resize(lim,lim,{fit:'inside',withoutEnlargement:true});
    const meta=await im.metadata();
    if(meta.hasAlpha && !group && (await im.stats()).isOpaque===false)t.setImage(await im.png().toBuffer()).setMimeType('image/png');
    else t.setImage(await im.jpeg({quality:fast?76:86}).toBuffer()).setMimeType('image/jpeg');
  }
  for(const e of doc.getRoot().listExtensionsUsed())if(e.extensionName==='EXT_texture_webp')e.dispose();
  doc.createExtension(KHRDracoMeshCompression).setRequired(true).setEncoderOptions({method:KHRDracoMeshCompression.EncoderMethod.EDGEBREAKER,encodeSpeed:5,decodeSpeed:5,quantizePosition:fine?16:18,quantizeNormal:9,quantizeTexcoord:13,quantizeColor:8});
  const bin=await io.writeBinary(doc);fs.writeFileSync(dst,bin);
  console.log(tier,name,input,output,bin.length);global.gc?.()
 }
}

