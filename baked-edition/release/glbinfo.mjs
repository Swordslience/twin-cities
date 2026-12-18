import {NodeIO} from '@gltf-transform/core';
import {KHRDracoMeshCompression,EXTTextureWebP} from '@gltf-transform/extensions';
import draco from 'draco3dgltf';
const io=new NodeIO().registerExtensions([KHRDracoMeshCompression,EXTTextureWebP]).registerDependencies({'draco3d.decoder':await draco.createDecoderModule({})});
for(const f of process.argv.slice(2)){const d=await io.read(f);const r=d.getRoot();console.log(f.split(/[\\/]/).slice(-3).join('/'),'textures',r.listTextures().length,'materials',r.listMaterials().length,'meshes',r.listMeshes().length,'nodes',r.listNodes().length);}
