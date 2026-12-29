import {ZSTDDecoder} from 'three/examples/jsm/libs/zstddec.module.js';
// This alphabet excludes '<', so arbitrary bytes cannot close an HTML script tag.
export function from85(src,bytes){
 if(src.length!==Math.ceil(bytes/4)*5)throw Error('分片长度异常');
 const result=new Uint8Array(Math.ceil(bytes/4)*4);
 for(let i=0,k=0;i<src.length;i+=5,k+=4){
  let x=0;
  for(let j=i;j<i+5;j++){
   const c=src.charCodeAt(j);
   x=x*85+c-(c>60?34:33);
  }
  result[k]=x>>>24;result[k+1]=x>>>16;result[k+2]=x>>>8;result[k+3]=x;
 }
 return result.subarray(0,bytes);
}
export function unpackImage(src){
 if(typeof src==='string')return src;
 const [id,size]=src,el=document.getElementById(id);
 const bytes=from85(el.textContent,size);el.remove();
 return URL.createObjectURL(new Blob([bytes],{type:'image/webp'}));
}
async function readBlock(entry,codec){
 const [name,len,size]=entry;
 const tag=typeof name==="string"&&document.getElementById(name);
 const decode=data=>{
  if(data.length!==len)throw Error('分片长度异常');
  const raw=codec.decode(data,size);
  if(raw.length!==size)throw Error('模型校验失败');
  return raw;
 };
 if(name instanceof Uint8Array)return decode(name);
 if(tag){
  const data=from85(tag.textContent,len);tag.remove();return decode(data);
 }
 for(let i=0;i<3;i++){
  try{
   const response=await fetch(name,{cache:i?'reload':'default'});
   if(!response.ok)throw Error('资源读取失败 '+response.status);
   const data=new Uint8Array(await response.arrayBuffer());
   return decode(data);
  }catch(err){if(i===2)throw err}
 }
}
export async function unpackScene(parts){
 const codec=new ZSTDDecoder();await codec.init();
 let ptr=0,idx=0;
 const jobs=parts.map(item=>{const dst=ptr;ptr+=item[2];return [item,dst]});
 const data=new Uint8Array(ptr);
 async function worker(){
  while(idx<jobs.length){
   const [item,dst]=jobs[idx++];data.set(await readBlock(item,codec),dst);
  }
 }
 await Promise.all([worker(),worker(),worker()]);
 return data;
}

