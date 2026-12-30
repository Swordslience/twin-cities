import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'

// Decode only once per file. Keep the old draw path until every requested part is ready.
const cache=new Map()
export const treeFiles=()=>Array.from(document.querySelectorAll('script[data-grove]'),n=>n.dataset.grove)
export function loadTree(name){
 if(!cache.has(name))cache.set(name,(async()=>{
  const tag=Array.from(document.querySelectorAll('script[data-grove]')).find(n=>n.dataset.grove===name)
  if(!tag)throw Error('模型未打包 '+name)
  const b=Uint8Array.fromBase64?Uint8Array.fromBase64(tag.textContent):Uint8Array.from(atob(tag.textContent),s=>s.charCodeAt(0))
  const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer,'')
  gltf.scene.updateMatrixWorld(true)
  const pieces=[]
  gltf.scene.traverse(x=>{
   if(!x.isMesh)return
   if(!x.material.map||!x.geometry.index)throw Error('树木材质或索引不完整')
   pieces.push({geometry:x.geometry,material:x.material,leaf:x.material.alphaTest>0,local:x.matrixWorld.clone()})
  })
  if(!pieces.some(p=>p.leaf)||!pieces.some(p=>!p.leaf))throw Error('树木缺少枝叶或树干')
  return pieces
 })())
 return cache.get(name)
}
export async function loadGrove(){
 const names=treeFiles()
 if(!names.length)throw Error('没有树木素材')
 return Object.fromEntries(await Promise.all(names.map(async n=>[n,await loadTree(n)])))
}
