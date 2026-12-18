from pathlib import Path as P
import numpy as np,sys,json,struct
def glb(f):
 raw=f.read_bytes()
 n=struct.unpack_from('<I',raw,12)[0];g=json.loads(raw[20:20+n]);buf=bytearray(raw[28+n:])
 def ar(attr):
  pr=g['meshes'][0]['primitives'][0];a=g['accessors'][pr['attributes'][attr] if attr!='indices' else pr['indices']]
  v=g['bufferViews'][a['bufferView']]
  k={'VEC2':2,'VEC3':3,'VEC4':4,'SCALAR':1}[a['type']]
  return np.frombuffer(buf,dtype={5126:'<f4',5125:'<u4',5123:'<u2'}[a['componentType']],count=k*a['count'],offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,k)
 return ar,lambda path:path.write_bytes(raw[:28+n]+buf)
if __name__=='__main__':
 root=P(sys.argv[1])/'assets/fine'
 ar,save=glb(root/'stoneguardian-medium.glb')
 xyz=ar('POSITION');cs=np.cos(.87);sn=np.sin(.87)
 x,y,z=(np.array([[cs,0,sn],[0,1,0],[-sn,0,cs]])@xyz.T)*2.79
 print('lion',[(min(i).round(3),max(i).round(3)) for i in (x,y,z)])
 for h in np.arange(.48,1.46,.05):
  b=(abs(y-h)<.025)&(z>.32)&(x<-.13)
  if b.sum():print('%.2f'%h,b.sum(),np.round([x[b].min(),x[b].max(),z[b].min(),z[b].max()],2))
 for tag in ['sw','se']:
  ar,save=glb(root/('memorial-'+tag+'-medium.glb'));x,y,z=ar('POSITION').T
  print(tag)
  for h in np.arange(.5,7,.6):
   b=abs(y-h)<.25
   print(round(h,1),' '.join('%4.1f'%z[bb].min() if (bb:=(b&(abs(x-j)<.25))).any() else '    ' for j in np.arange(-4,4.1,.5)))

