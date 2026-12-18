"""South imperial way. Sample the three supplied views in stone coordinates.
Texture space is in original pixels. Nothing outside the surveyed quadrilaterals
belongs to the stone. Height is a softened approximation, not scan data.
"""
import bpy
import numpy as np
from functools import lru_cache

@lru_cache(None)
def source(path):
    photo=bpy.data.images.load(str(path))
    w,h=photo.size
    rgba=np.empty(w*h*4,dtype=np.float32)
    photo.pixels.foreach_get(rgba)
    values=rgba.reshape(h,w,4)[::-1,:,1].copy()
    bpy.data.images.remove(photo)
    return values

def ramp(face,root,index,y,z,run,stone,material):
    # A quad maps to one carving. Separate rails keep the scrolling borders
    # straight where the close camera ran out of field of view.
    def patch(x0,x1,t0,t1,ref,foot,head,cols,rows,ratio,lip=0):
        sample=source(root/'assets'/'axis'/('stone%d.png'%ref))
        h,w=sample.shape
        prev=None
        for j in range(rows+1):
            v=j/rows
            f=v/(v+(1-v)*ratio)
            l,r,b=[a+(c-a)*f for a,c in zip(foot,head)]
            t=t0+(t1-t0)*v
            row=[]
            for i in range(cols+1):
                u=i/cols
                a=l+(r-l)*u
                x=x0+(x1-x0)*u
                p,q=int(a),int(b)
                # Narrow ridges and dark incisions. Leave exactly mating edges.
                level=float(sample[q-2:q+3,p-2:p+3].mean())
                delta=min(.012,max(-.014,(level-.53)*.067))
                if i in (0,cols) or j in (0,rows):delta=0
                row.append(((x,y+t*run,z+.117+t*2.71+delta+lip),(a/w,1-b/h)))
                if i and prev:
                    points,uv=zip(prev[i-1],prev[i],row[i],row[i-1])
                    face(points,material+ref,uv)
            prev=row
    if index==0:
        patch(-2,2,0,.255,0,(22,955,924),(192,819,590),72,21,.79)
        patch(-2,2,.255,1,0,(231,785,513),(385,640,316),72,54,.49)
    elif index==1:
        patch(-2,2,0,1,1,(13,1072,918),(220,742,335),72,73,.61)
    else:
        patch(-2,2,0,1,2,(90,1169,647),(428,843,191),72,73,.41)
    for s in (-1,1):
        patch(*sorted([2*s,2.28*s]),0,1,2,(24,80,628),(402,423,191),5,73,.4)
        x=s*2.28
        face([(x,y,z-.02),(x,y+run,z-.02),(x,y+run,z+2.827),(x,y,z+.117)][::s],stone)
    for t in (0,1):
        face([(x,y+t*run,z+v) for x,v in [(-2.28,-.02),(2.28,-.02),(2.28,.117+t*2.71),(-2.28,.117+t*2.71)]][::1-2*t],stone)
    face([(-2.28,y,z-.02),(-2.28,y+run,z-.02),(2.28,y+run,z-.02),(2.28,y,z-.02)],stone)

