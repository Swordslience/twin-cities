"""Make detachable photo-guided terrain relief studies. No rear surface measurements available."""
from bakeC import *
from scipy.ndimage import distance_transform_edt
for i,key in enumerate(['nw','ne','sw','se'],2):
 path=next(P('F:/3D素材/参考图').glob('02*/sq_0%d*/01_ready_for_tripo_test.png'%i))
 photo=Image.open(path).convert('RGB')
 photo.thumbnail((1440,1296),Image.Resampling.LANCZOS)
 a=np.float32(photo);h,w=a.shape[:2];north=i<4
 y,x=np.mgrid[0:h,0:w];t=x/w
 bg=np.median(a[:5,:30],axis=(0,1))
 mask=np.linalg.norm(a-bg,axis=2)>24
 if north:
  # Rectify the foreshortened plinth, keeping the distinct stepped sill.
  line=np.interp(t,[0,.2,.37,.53,.68,.85,1.], [.881,.879,.862,.862,.825,.821,.82] if i==2 else [.82,.82,.844,.857,.875,.887,.909])
  v,u=np.mgrid[0:int(w*.55),0:w];l=(v/(len(v)-1)*line[0]*h).astype('f4')
  mask=cv2.remap(mask.astype('uint8'),np.float32(u),l,0)>0
  a=cv2.remap(a,np.float32(u),l,1)
 else:
  a=a[:int(.982*h)];mask=mask[:len(a)]
 mask[-1]=mask[-2]
 n,lb,st,_=cv2.connectedComponentsWithStats(mask.astype('uint8'))
 mask=lb==(np.argmax(st[1:,-1])+1)
 mask=cv2.morphologyEx(mask.astype('uint8'),cv2.MORPH_CLOSE,np.ones((4,4),'u1'))
 # Edge padding avoids a halo when minified.
 near=distance_transform_edt(mask==0,return_distances=False,return_indices=True)
 a=a[tuple(near)];lum=a.mean(2)
 tex=np.clip((lum[:,:,None]*.94+36)*np.array([1.19,.938,.785]),5,239).astype('uint8')
 rows=99 if north else 130;cols=199 if north else 149
 grid=lambda v: cv2.resize(v.astype('f4'),(cols,rows),interpolation=cv2.INTER_AREA)
 mask=grid(mask)>.44
 y,x=np.mgrid[0:rows,0:cols]
 v=y/(rows-1);u=x/(cols-1)
 d=cv2.distanceTransform(mask.astype('uint8'),cv2.DIST_L2,5)
 broad=cv2.GaussianBlur(d,(0,0),4)
 f=grid(lum)/175
 relief=.52*(f-cv2.GaussianBlur(f,(0,0),4))+.45*f
 z=.10+1.31*np.tanh(.082*d)+.29*np.tanh(.09*broad)
 z+=.24*np.sin(39*u+.46*np.cos(v*6.))*np.minimum(1.,.125*d)
 front=np.clip(z+relief-.17,.065,2.12)
 rear=np.clip(.94*z+.071*np.sin(17*u+8*v),.065,1.96)
 shape=lambda depth: np.stack(((u-.5)*(12.35 if north else 7.62),(1.-v)*(6.72 if north else 6.43)-.012,depth),2).reshape(-1,3)
 m=rows*cols
 pts=np.vstack((shape(front),shape(-rear)))
 uv=np.stack([u,v],2).reshape(-1,2)
 # Use a simple stone reverse in the absence of rear photographic coverage.
 tex=np.pad(tex,((0,44),(0,0),(0,0)),mode='edge')
 tex[-42:]=[137,108,90]
 uv[:,1]*=(len(tex)-45)/len(tex)
 uv=np.vstack((uv,np.tile([.5,1-20/len(tex)],(m,1))))
 q=np.arange(m).reshape(rows,cols)[:-1,:-1].ravel()
 idx=np.vstack([np.stack(t,1) for t in [(q,q+cols,q+1),(q+1,q+cols,q+cols+1)]])
 idx=idx[mask.ravel()[idx].all(axis=1)]
 edges=idx[:,[[0,1],[1,2],[2,0]]].reshape(-1,2)
 _,pos,cnt=np.unique(np.sort(edges,axis=1),return_index=True,return_counts=True,axis=0)
 aa,bb=edges[pos[cnt==1]].T
 sides=np.vstack([np.stack(t,1) for t in [(bb,aa,aa+m),(bb,aa+m,bb+m)]])
 faces=np.vstack([idx,idx[:,::-1]+m,sides])
 used,tri=np.unique(faces.ravel(),return_inverse=True)
 # Relax the silhouette only along the image plane.
 ids=np.r_[aa,aa+m];other=np.r_[bb,bb+m]
 for _ in range(3):
  p=pts[:,:2].copy()
  pts[ids,:2]+=(p[other]-p[ids])*.25
  pts[other,:2]+=(p[ids]-p[other])*.25
 write_glb('memorial-'+key+'-medium',pts[used],tri,uv[used],Image.fromarray(tex))
