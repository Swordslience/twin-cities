from pathlib import Path as P
import sys,struct,io,json
import numpy as np,ctypes as c
from PIL import Image
root=P(sys.argv[1]) if len(sys.argv)>1 else P(__file__).resolve().parents[2]
out=root/'assets/fine'
# Meshoptimizer, supplied with Blender 5.2
lib=c.CDLL('D:/blender/blender-5.2.0-windows-x64/blender.shared/meshoptimizer.dll')
def ptr(x):return c.c_void_p(x.ctypes.data)
def run(path,name,faces,sz,angle=0,scale=1):
 with path.open('rb') as h:
  h.seek(12);n,t=struct.unpack('II',h.read(8));g=json.loads(h.read(n));p=g['meshes'][0]['primitives'][0]
  def view(i):
   r=g['bufferViews'][i]
   if 'extensions' in r:
    q=r['extensions']['EXT_meshopt_compression'];h.seek(n+28+q['byteOffset'])
    buf=h.read(q['byteLength']);arr=np.zeros(r['byteLength'],'u1')
    fn=lib.meshopt_decodeIndexBuffer if q['mode']=='TRIANGLES' else lib.meshopt_decodeVertexBuffer
    assert fn(ptr(arr),q['count'],q['byteStride'],buf,len(buf))==0
    if q.get('filter')=='EXPONENTIAL':lib.meshopt_decodeFilterExp(ptr(arr),q['count'],q['byteStride'])
    return arr
   h.seek(n+28+r.get('byteOffset',0));return h.read(r['byteLength'])
  def read(a,d):
   r=g['accessors'][a]
   if r['componentType']==5120:return np.frombuffer(view(r['bufferView']),'i1').reshape(-1,4)[:,:3].astype('f4')/127
   return np.frombuffer(view(r['bufferView']),{5126:'f4',5125:'u4',5123:'u2'}[r['componentType']],offset=r.get('byteOffset',0)).reshape(-1,d)
  v=read(p['attributes']['POSITION'],3)
  ind=np.ascontiguousarray(read(p['indices'],3),'u4')
  fn=lib.meshopt_simplify;fn.restype=c.c_size_t
  dst=np.empty_like(ind);err=c.c_float()
  count=fn(ptr(dst),ptr(ind),ind.size,ptr(v),len(v),12,faces*3,c.c_float(.019),0,c.byref(err))
  assert 10000<count<=ind.size
  uid,idx=np.unique(dst.ravel()[:count],return_inverse=True)
  t=idx.astype('u4')
  r=np.deg2rad(angle);C,S=np.cos(r),np.sin(r)
  mat=np.array([[C,0,-S],[0,1,0],[S,0,C]],'f4')
  pos=v[uid]@mat;ratio=np.array(scale)/np.ptp(pos,0);pos*=ratio
  
  pos[:,1]-=pos[:,1].min()
  pos[:,[0,2]]-=(pos[:,[0,2]].max(0)+pos[:,[0,2]].min(0))*.5
  nor=read(p['attributes']['NORMAL'],3)[uid]@mat
  nor/=ratio; nor[np.linalg.norm(nor,axis=1)<.00002]=[0,1,0]
  nor/=np.linalg.norm(nor,axis=1,keepdims=True)
  uv=read(p['attributes']['TEXCOORD_0'],2)[uid]
  ac=[];views=[];blob=bytearray()
  def add(buf):
   views.append(dict(buffer=0,byteOffset=len(blob),byteLength=len(buf)));blob.extend(buf);blob.extend(bytes(-len(blob)%4));return len(views)-1
  for x,typ in [(pos,'VEC3'),(nor,'VEC3'),(uv,'VEC2'),(t,'SCALAR')]:
   assert np.isfinite(x).all()
   ac.append(dict(bufferView=add(x.tobytes()),componentType=5125 if typ=='SCALAR' else 5126,count=len(x),type=typ))
   if x is pos:ac[-1].update(min=x.min(0).tolist(),max=x.max(0).tolist())
  m=g['materials'][0];b=m['pbrMetallicRoughness'];b.pop('metallicRoughnessTexture',None)
  imgs=[]
  for tex in (b['baseColorTexture'],m['normalTexture']):
   orig=g['images'][g['textures'][tex['index']]['source']]
   tex['index']=len(imgs)
   imgs.append(dict(bufferView=add(view(orig['bufferView'])),mimeType=orig['mimeType']))
  b.update(metallicFactor=0.,roughnessFactor=.87,baseColorFactor=[1.,1.,1.,1.])
  m['normalTexture']['scale']=.93
  g=dict(asset=dict(version='2.0',generator='Twin Cities R16E'),buffers=[dict(byteLength=len(blob))],bufferViews=views,accessors=ac,scenes=[dict(nodes=[0])],scene=0,nodes=[dict(mesh=0,name=name)],meshes=[dict(primitives=[dict(attributes=dict(POSITION=0,NORMAL=1,TEXCOORD_0=2),indices=3,material=0)])],materials=[m],textures=[dict(source=k) for k in range(len(imgs))],images=imgs)
  j=json.dumps(g,separators=(',',':')).encode();j+=b' '*(-len(j)%4)
  (out/(name+'.glb')).write_bytes(struct.pack('<4sIIII',b'glTF',2,len(j)+len(blob)+28,len(j),0x4E4F534A)+j+struct.pack('<II',len(blob),0x004E4942)+blob)
  print(path.name,name,ind.size//3,count//3,len(blob),np.ptp(pos,0),err.value,flush=True)
a=P('F:/3D素材');fc=a/'01_故宫封箱'

sq=a/'02_天安门广场'
# Normalize complete monuments inside their rebuilt independent plinths, see sq_r16e.
for tag,file,angle,size in [
 ('sw',sq/'sq_04_memorial_group_sw.glb',-90,[8.7,7.15,7.16]),
 ('se',sq/'sq_05_memorial_group_se.glb',-90,[8.61,7.19,7.19]),
 ('nw',a/'社会主义革命和建设.glb',90,[18.45,7.61,5.92]),
 ('ne',a/'新民主主义革命.glb',-90,[14.18,7.66,6.62])]:
 run(file,'memorial-'+tag+'-medium',580000,4096,angle,size)


