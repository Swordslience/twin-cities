from inspectC import *
import io
root=P(__file__).resolve().parent
s=P(sys.argv[1]).resolve() if len(sys.argv)>1 else root.parents[1]
out=s/'assets/fine'
def write_glb(name,v,t,uv,im,metal=0.,rough=.81):
 v=np.ascontiguousarray(v,'f4');t=np.ascontiguousarray(t,'u4').reshape(-1,3);uv=np.ascontiguousarray(uv,'f4')
 n=np.zeros_like(v);a,b,d=v[t].transpose(1,0,2)
 fn=np.cross(b-a,d-a)
 for i in range(3):np.add.at(n,t[:,i],fn)
 n/=np.maximum(1e-10,np.linalg.norm(n,axis=1)[:,None])
 # Opposite triangles at collapsed UV seams can cancel each other. A zero
 # vector normalizes to NaN and bleeds through the bloom pyramid on some GPUs.
 from scipy.spatial import cKDTree
 missing=np.linalg.norm(n,axis=1)<.9
 if missing.any():
  closest=cKDTree(v[~missing]).query(v[missing])[1]
  n[missing]=n[~missing][closest]
 assert np.isfinite(n).all() and np.allclose(np.linalg.norm(n,axis=1),1,atol=.001)
 blob=bytearray();views=[];ac=[]
 def add(data):
  views.append(dict(buffer=0,byteOffset=len(blob),byteLength=len(data)))
  blob.extend(data);blob.extend(bytes(-len(blob)%4))
 for x,typ in [(v,'VEC3'),(n,'VEC3'),(uv,'VEC2'),(t.ravel(),'SCALAR')]:
  ac.append(dict(bufferView=len(views),componentType=5125 if typ=='SCALAR' else 5126,count=len(x),type=typ))
  if x is v:ac[-1].update(min=v.min(0).tolist(),max=v.max(0).tolist())
  add(x.tobytes())
 buf=io.BytesIO();im.save(buf,format='JPEG',quality=91,subsampling=0,optimize=True);add(buf.getvalue())
 g=dict(asset=dict(version='2.0',generator='Twin Cities R16C'),buffers=[dict(byteLength=len(blob))],bufferViews=views,accessors=ac,
 scenes=[dict(nodes=[0])],scene=0,nodes=[dict(mesh=0,name=name)],meshes=[dict(primitives=[dict(attributes=dict(POSITION=0,NORMAL=1,TEXCOORD_0=2),indices=3,material=0)])],
 materials=[dict(name=name,pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicFactor=metal,roughnessFactor=rough))],textures=[dict(source=0)],images=[dict(bufferView=4,mimeType='image/jpeg')])
 j=json.dumps(g,separators=(',',':')).encode();j+=b' '*(-len(j)%4)
 (out/(name+'.glb')).write_bytes(struct.pack('<4sIIII',b'glTF',2,len(j)+len(blob)+28,len(j),0x4E4F534A)+j+struct.pack('<II',len(blob),0x004E4942)+blob)
 print(name,len(t),len(blob),flush=True)
def fine(key,name,target,size):
 v,ind,uv,im=readmesh(key,True)
 print(key,len(ind),v.min(0),v.max(0),uv.min(0),uv.max(0),flush=True)
 fn=lib.meshopt_simplify;fn.restype=c.c_size_t
 ind=np.ascontiguousarray(ind,'u4')
 dst=np.empty_like(ind);err=c.c_float()
 count=fn(ptr(dst),ptr(ind),ind.size,ptr(v),len(v),12,target*3,c.c_float(.03),0,c.byref(err))
 uniq,t=np.unique(dst.ravel()[:count],return_inverse=True)
 img=Image.fromarray(im);img.thumbnail((size,size),Image.Resampling.LANCZOS)
 write_glb(name,v[uniq],t,uv[uniq],img,*((.32,.56) if key=='fc_02' else (0,.83)))
def relief(code,key):
 z=depth(readmesh(code),2,1,0,-1,1,1500)
 z=cv2.morphologyEx(z,cv2.MORPH_CLOSE,np.ones((4,4),'uint8'))
 lo,hi=np.percentile(z[z>-1],[3.0,99.8])
 z=cv2.GaussianBlur(np.clip((z-lo)/(hi-lo),0,1).astype('f4'),(0,0),1.1)
 d=s/'data/sq_reliefs';d.mkdir(exist_ok=True)
 h,w=z.shape
 f=cv2.resize(z,(round(87*w/h),87),interpolation=cv2.INTER_AREA)
 np.save(d/(key+'.npy'),f[::-1,:])
 dy,dx=np.gradient(z);occ=np.clip(cv2.GaussianBlur(z,(0,0),8)-z,0,1)
 lum=np.clip(201+24*z+180*dx+224*dy-176*occ,72,244)
 im=np.stack((lum,lum*.99,lum*.957),2)
 Image.fromarray(im.astype('uint8')).save(d/(key+'.jpg'),quality=95)
if __name__=='__main__':
 relief('sq_06','e1');relief('sq_07','n2_center')
 fine('fc_02','jialiang-close',89000,1536)
 fine('fc_08','stoneguardian-medium',54000,1024)