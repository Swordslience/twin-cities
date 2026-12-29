const fs=require('fs'),b=fs.readFileSync(process.env.GLB),l=b.readUInt32LE(12),meta=JSON.parse(b.subarray(20,20+l).toString()),s=l+28;
function data(i){let v=meta.bufferViews[i];return b.subarray(s+v.byteOffset,s+v.byteOffset+v.byteLength)}
function get(i,cls=Float32Array){let a=data(i);return new cls(a.buffer,a.byteOffset,a.byteLength/cls.BYTES_PER_ELEMENT)}
module.exports={pos:get(0),norm:get(1),uv:get(2),idx:get(3,Uint32Array),data,meta};
