from pathlib import Path as P
import numpy as np,struct,ctypes as c,json,os,sys
from PIL import Image,ImageDraw
import cv2
lib=c.CDLL('D:/blender/blender-5.2.0-windows-x64/blender.shared/meshoptimizer.dll')
def ptr(a):return c.c_void_p(a.ctypes.data)
def readmesh(code,allinfo=False):
 path=next(P('F:/3D素材').glob('0[12]*/'+code+'*.glb'))
 f=path.open('rb');f.seek(12);n,t=struct.unpack('II',f.read(8));g=json.loads(f.read(n));start=f.tell()+8
 p=g['meshes'][0]['primitives'][0]
 def view(j):
  bv=g['bufferViews'][j];ext=bv.get('extensions',{}).get('EXT_meshopt_compression')
  d=ext or bv;f.seek(start+d.get('byteOffset',0));buf=f.read(d['byteLength'])
  if ext:
   out=np.empty((d['count'],d['byteStride']),np.uint8)
   fn=lib.meshopt_decodeVertexBuffer if d['mode']=='ATTRIBUTES' else lib.meshopt_decodeIndexBuffer
   assert fn(ptr(out),len(out),out.shape[1],buf,len(buf))==0
   if d.get('filter')=='EXPONENTIAL': lib.meshopt_decodeFilterExp(ptr(out),len(out),out.shape[1])
   return out
  return buf
 def arr(a):
  row=g['accessors'][a];typ={5126:'f4',5125:'u4',5123:'u2'}[row['componentType']]
  return np.frombuffer(view(row['bufferView']),typ,offset=row.get('byteOffset',0)).reshape(row['count'],-1)
 v=arr(p['attributes']['POSITION'])
 if not allinfo:return v
 import io
 img=g['textures'][g['materials'][p['material']]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']
 im=Image.open(io.BytesIO(view(g['images'][img]['bufferView']))).convert('RGB')
 return v,arr(p['indices']).reshape(-1,3),arr(p['attributes']['TEXCOORD_0']),np.array(im)
def depth(v,i,j,k,xsign,sign,res):
 a=v[:,i]*xsign;b=-v[:,j];d=v[:,k]*sign
 h,w=np.int32(np.ceil([(b.max()-b.min())*res,(a.max()-a.min())*res]))+1
 z=np.full((h,w),-2,np.float32)
 np.maximum.at(z,(np.int32((b-b.min())*res),np.int32((a-a.min())*res)),d)
 z=cv2.dilate(z,np.ones((3,3),np.uint8))
 return z
