from inspectC import *
from scipy.ndimage import distance_transform_edt
def project(code,key):
 v,t,uv,img=readmesh(code,True)
 x,y=-v[:,2],-v[:,1];r=1570
 z=np.full((int(np.ptp(y)*r)+1,int(np.ptp(x)*r)+1),-10,'f4')
 pos=np.int32((y-y.min())*r)*z.shape[1]+np.int32((x-x.min())*r)
 np.maximum.at(z.ravel(),pos,v[:,0])
 valid=v[:,0]==z.ravel()[pos]
 u,vv=uv[valid].T
 sample=img[(vv*img.shape[0]).astype(int).clip(0,len(img)-1),(u*img.shape[1]).astype(int).clip(0,img.shape[1]-1),1]
 gray=np.zeros_like(z);gray.ravel()[pos[valid]]=sample
 print(code,np.percentile(sample,[5,50,95]))
 index=tuple(distance_transform_edt(z<-1,return_distances=False,return_indices=True))
 col=cv2.GaussianBlur(cv2.medianBlur(gray[index],3),(0,0),.52)
 z[z<-1]=np.percentile(z[z>=-1],1)
 # Preserve photographed recesses, suppress colour casts and baked broad exposure gradients.
 d=cv2.GaussianBlur(cv2.dilate(z,np.ones((3,3),'u1')),(0,0),1.0)
 gy,gx=np.gradient(d*r)
 micro=col-cv2.GaussianBlur(col,(0,0),11)
 shadow=np.clip((cv2.GaussianBlur(d,(0,0),9)-d)*r,0,4)
 lum=np.clip(188+.58*(col-np.median(sample))+.67*micro+46*(gx+gy)/(1+gx*gx+gy*gy)**.5-9*shadow,74,242)
 im=np.stack((lum,lum*.99,lum*.957),2)
 Image.fromarray(im.astype('uint8')).save((P(__file__).resolve().parents[2]/'data/sq_reliefs')/(key+'.jpg'),quality=94)
for c,k in [('sq_06','e1'),('sq_07','n2_center')]:project(c,k)