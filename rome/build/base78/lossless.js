// Restore float32 bit patterns and the exact source index order.
export function undoXor(bytes,stride){
 const n=bytes.length/4,m=n/stride,out=new Uint32Array(n);
 for(let a=0;a<stride;a++){
  const k=a*m*4;let prev=0;
  for(let i=0;i<m;i++){
   prev^=bytes[k+i]|bytes[k+m+i]<<8|bytes[k+m*2+i]<<16|bytes[k+m*3+i]<<24;
   out[i*stride+a]=prev;
  }
 }
 return out;
}
export function normals(indices,table){
 const ids=undoXor(indices,1),data=new Uint32Array(ids.length*3);
 for(let i=0;i<ids.length;i++){
  const k=ids[i]*3;
  data[i*3]=table[k];data[i*3+1]=table[k+1];data[i*3+2]=table[k+2];
 }
 return new Float32Array(data.buffer);
}
export function faces(encoded,rotation,count,decoder){
 const out=new Uint32Array(count);decoder.decodeIndexBuffer(new Uint8Array(out.buffer),count,4,encoded);
 for(let i=0,j=0;i<count;i+=3,j++){
  const k=(rotation[j>>2]>>(2*(j%4)))&3;
  if(k){
   const a=out[i],b=out[i+1],c=out[i+2];
   out[i]=k===1?b:c;out[i+1]=k===1?c:a;out[i+2]=k===1?a:b;
  }
 }
 return out;
}

