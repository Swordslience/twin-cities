"""R16F. Sculpt local stonemason's planes into the existing Tripo skin.
Template: MediaPipe canonical_face_model.obj, Google, Apache-2.0.
The normalized template is non-rigidly fitted at individual camera landmarks;
no skin color or human portrait is used. All coordinates refer to 1440x810.
"""
from meshio_f import glb,P,sys,np
import cv2,math
L=(P(__file__).parent/'face.obj').read_text().splitlines()
V=np.array([a.split()[1:] for a in L if a.startswith('v ')],float)
T=np.array([[int(k.split('/')[0])-1 for k in a.split()[1:]] for a in L if a.startswith('f ')])
# fill eyelid openings
for a,b in [([33,246,161,160,159,158,157,173,133],[33,7,163,144,145,153,154,155,133]),([263,466,388,387,386,385,384,398,362],[263,249,390,373,374,380,381,382,362]),([78,191,80,81,82,13,312,311,310,415,308],[78,95,88,178,87,14,317,402,318,324,308])]:
 T=np.vstack([T,[(u,v,w) for u,v,w in zip(a,a[1:],b[1:])],[(u,v,w) for u,v,w in zip(b,b[1:],a)]])
def facefield(yaw,tilt,smile):
 x,y,z=V.T.copy()
 x*=1+(.032+.045*smile)*np.exp(-((y+4)/3.5)**2)
 z[1:6]*=(1+.028*np.cos(yaw))
 # swept brow, lips, slight cheek raise
 y+=smile*np.exp(-((abs(x)-2.52)**2+(y+4.4)**2)/2.0)
 z+=.23*np.exp(-((abs(x)-3.5)**2+(y+.45)**2)/3.4)
 z+=.35*np.exp(-((abs(x)-3.23)**2/5+(y-3.7)**2/1.2))
 for t in [1,-1]:
  y[61 if t==1 else 291]+=.075*smile
 a,b=np.deg2rad([yaw,tilt])
 X=x*np.cos(a)+(z-2.67)*np.sin(a)
 Z=-x*np.sin(a)+(z-2.67)*np.cos(a)
 pts=np.stack([X*np.cos(b)+(y+.65)*np.sin(b),X*np.sin(b)-(y+.65)*np.cos(b),Z],1)*10
 pts[:,:2]+=128
 buf=np.full((256,256),-120.)
 for i,j,k in T:
  x0,y0,z0=pts[i];x1,y1,z1=pts[j];x2,y2,z2=pts[k]
  d=(y1-y2)*(x0-x2)+(x2-x1)*(y0-y2)
  if abs(d)<.001:continue
  r=slice(int(min(y0,y1,y2)),int(max(y0,y1,y2))+1);s=slice(int(min(x0,x1,x2)),int(max(x0,x1,x2))+1)
  yy,xx=np.ogrid[r,s]
  u=((y1-y2)*(xx-x2)+(x2-x1)*(yy-y2))/d;v=((y2-y0)*(xx-x2)+(x0-x2)*(yy-y2))/d
  m=(u>=-.0001)&(v>=-.0001)&(u+v<=1.0001)
  buf[r,s][m]=np.maximum(buf[r,s][m],(u*z0+v*z1+(1-u-v)*z2)[m])
 weights=(buf>-119).astype(float)
 def blur(f,s):return cv2.GaussianBlur(f,(0,0),s)
 def norm(f,s):return blur(f*weights,s)/(blur(weights,s)+1e-6)
 z=norm(buf,1.77)
 gy,gx=np.gradient(z)
 edge=cv2.distanceTransform(weights.astype('uint8'),cv2.DIST_L2,5)
 Y,X=np.mgrid[:256,:256]
 light=np.clip((z-norm(z,6))*.061,-.18,.14)
 def shade(i,dx,dy,amount,offset=0):
  x0,y0,z0=pts[i]
  if z[int(y0),int(x0)]>z0+11:return
  p=(X-x0)*np.cos(b)+(Y-y0)*np.sin(b)
  q=(Y-y0)*np.cos(b)-(X-x0)*np.sin(b)
  light[:]+=amount*np.exp(-((p/dx)**2+((q-offset)/dy)**2))
 for i,j in [(33,133),(263,362)]:
  pt=(pts[i]+pts[j])*.5
  pts[i]=pt
  shade(i,12,3.2,-.235,-1.6)
  shade(i,4.,4.,-.155,-.3)
  shade(i,13,3.9,-.119,-10)
  shade(i,8,2.65,.093,3.7)
 for i in [98,327]:shade(i,4.7,3.2,-.184)
 shade(13,20,2.8,-.236)
 return np.stack([z,gx,gy,np.clip(light,-.36,.17),np.clip(edge/19,0,1)],2)
# center, half-width and half-height, yaw, roll, lip lift.
spots={'nw':[(146,494,20,22,17,0,.25),(222,381,18,21,35,1,.16),(374,397,15,19,43,6,.51),
(568,516,15,18,41,10,.11),(674,386,14,18,13,-31,.56),(742,361,15,17,22,4,.03),(797,386,15,17,37,-7,.42),
(1046,462,15,18,29,12,0),(1109,390,16,18,27,-5,.12),(1327,362,13,16,50,3,.03)],
'ne':[(320,360,15,18,-50,11,.1),(409,384,13,16,-8,-15,0),(533,393,14,16,-42,14,0),
(486,439,14,16,-39,9,.09),(745,412,14,17,-31,12,-.09),(780,427,14,16,-49,6,.07),
(855,427,14,17,-32,-1,-.08),(924,443,14,15,-19,4,.13),(1143,393,13,16,-16,6,-.13),
(1175,407,15,17,-24,4,-.1),(1254,544,17,18,-6,5,.61)]}
src=P(sys.argv[1])/'assets/fine';dst=P(sys.argv[2])/'assets/fine'
clip=lambda a:np.clip(a,0,1)
def unit(n):return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-5)
for tag in ['nw','ne','sw','se']:
 fn='memorial-'+tag+'-medium.glb';ar,save=glb(src/fn);xyz=ar('POSITION');nor=ar('NORMAL')
 if tag[0]=='n':
  c=ar('COLOR_0');xyz[:,2]-=np.clip((c[:,0]-1)*.0268,-.014,.012);c[:]=1+(c-1)*.2
  eye=np.array([.5 if tag=='nw' else 0,5-1.083,14])
  aim=np.array([0,5.6-1.083,0])-eye;aim/=np.linalg.norm(aim)
  right=np.cross(aim,[0,1,0]);right/=np.linalg.norm(right);up=np.cross(right,aim)
  f=405/math.tan(math.radians(21));rel=xyz-eye;zz=rel@aim
  xx=720+f*(rel@right)/zz; yy=405-f*(rel@up)/zz
  for x,y,rx,ry,a,b,l in spots[tag]:
   near=(abs(xx-x)<rx*.395)&(abs(yy-y)<ry*.35)
   if not near.any():print('skip',x); continue
   d=np.quantile(zz[near],.16)
   m=(abs(xx-x)<rx*1.26)&(abs(yy-y)<ry*1.28)&(abs(zz-d)<.415)
   u=(xx[m]-x)/rx;v=(yy[m]-y)/ry
   grid=facefield(a,b,l)
   uv=np.stack([128+73*u,128+90*v],1).reshape(-1,1,2).astype('f4')
   z,gx,gy,lum,blend=cv2.remap(grid,uv,None,cv2.INTER_LINEAR).reshape(-1,5).T
   r2=u*u+v*v
   weight=blend*clip((1.131-r2)/.44)*clip((.325-abs(zz[m]-d))/.132)*clip((nor[m,2]+.36)*1.7)
   scale=ry*d/f/90
   if (weight>.5).sum()<8:print('sparse',x);continue
   level=np.median((zz[m]+z*scale)[weight>.5])
   dz=np.clip(zz[m]-level+z*scale,-.080,.076)*weight*.91
   xyz[m]-=(rel[m]/zz[m,None])*dz[:,None]
   n=unit(-aim-right*gx[:,None]*.84+up*gy[:,None]*.86)
   nor[m]=unit(nor[m]*(1-.92*weight[:,None])+n*(.92*weight[:,None]))
   c[m]=c[m]*(1-weight[:,None])+np.stack([1.02+lum,1.02+lum,1.02+lum],1)*weight[:,None]
   print(tag,x,(weight>.5).sum(),round(d,2),round(dz.std(),3))
 else:
  # Temper only broad invented rear drapery on south-facing Tripo shells.
  x,y,z=xyz.T.copy();u=np.rint(x*18+240).astype(int);v=np.rint(y*18+30).astype(int)
  rear=np.full((256,512),20.,'f4');np.minimum.at(rear,(v,u),z)
  mask=(rear<18).astype('f4')
  blur=lambda a:cv2.GaussianBlur(a,(0,0),7.8)
  F=blur(mask*rear)/np.maximum(blur(mask),.00001)
  dy,dx=np.gradient(F*18)
  amount=clip((3.32-abs(x))/1.05)*clip((5.56-y)/1.42)*clip((y-.3)/.68)*clip((.96-(z-rear[v,u]))/.86)
  amount*=clip((blur(mask)[v,u]-.6)*3)
  xyz[:,2]+=.78*amount*np.clip(F[v,u]-z,-.59,.49)
  n=unit(np.stack([dx[v,u],dy[v,u],-np.ones(len(u))],1))
  q=.81*amount[:,None]*clip((.27-nor[:,2:])*1.4)
  nor[:]=unit((1-q)*nor+q*n)
  print(tag,int(np.sum(amount>.1)))
 assert np.isfinite(xyz).all() and np.isfinite(nor).all()
 save(dst/fn)

