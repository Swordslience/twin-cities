"""Regression for section depth, projected carving, and terrace furnishings.
Run python scripts/check_axis.py [path/to/models]. Numpy only.
"""
from pathlib import Path
import json
import sys
import numpy as np
from check_gate_surfaces import primitives, hits

folder=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/'assets/models'
checks=0
errors=[]
def flight(x,z,y,rise,width,run,forward,rail=True):
    global checks
    for s in [-1,1]:
        x0=x+s*(width/2+(.182 if rail else 0))
        # Only accept hits on the exposed masonry, never the adjacent terrace,
        # the far cheek, the inclined cap or the stair core behind the facing.
        band=wall[np.max(abs(wall[:,:,0]-x0),axis=1)<.010]
        nz=np.cross(band[:,1]-band[:,0],band[:,2]-band[:,0])[:,0]
        faces=band[nz*s>0,:,1:]
        for frac in (.1531,.3017,.5279,.7121,.8463,.9773):
            for dy in (.0611,.3771,.6973,.9127):
                checks+=1
                y0=y+(frac*rise-(.117 if rail else 0))*dy
                n=hits(faces,y0,z-run*forward*frac)
                if n!=1:errors.append((round(x0,2),z,y0,frac,n))

for key in ['outer_court','inner_jingshan']:
    path=folder/('fc_'+key+'.glb')
    mesh=np.concatenate([tri for _,tri in primitives(path,['mat_bj_plinth'])])
    wall=mesh[np.ptp(mesh[:,:,0],axis=1)<.011]
    if key=='outer_court':
        for side in (-1,1):
            for i in range(3):
                for x in (-31.5,-5.8,5.8,31.5):
                    flight(x,(165.2 if side>0 else -76.2)-side*(6.15*i+(.97 if i else 0)),
                           i*2.71,2.71,6.8,5.18 if i else 6.15,side)
            for x in (-17,0,17):flight(x,306+27*side,0,3.6,11,7.6,side)
    else:
        for side in (-1,1):
            for a,b in ((1.38,4.23),(5.45,9.77)):
                flight(side*(a+b)/2,-110.56,0,1.5,b-a,4.01,1,False)
            flight(side*23,-192,0,2.3,7,5.6,1)
        flight(0,-194.02,1.5,.8,9.34,3.48,1,False)
        flight(0,-318.5,0,2.3,12,5.1,-1)
print('Stair cheeks',checks,'rays,',len(errors),'missing or multiple',errors[:3])
if errors:raise ValueError('Open or overlapping stair cheeks')
for sub in (folder,folder.parent/'models_opt'):
    data=(sub/'fc_outer_court.glb').read_bytes()
    doc=json.loads(data[20:20+int.from_bytes(data[12:16],'little')])
    props=[p for n in doc['nodes'] for p in json.loads(n.get('extras',{}).get('palaceProps','[]'))]
    pots=[(x,round(y+.008,3),z) for name,x,y,z,*_ in props if name=='incense' and z<200]
    assert len(pots)==len(set(pots))==18
    assert [sum(abs(z-k*2.71)<.001 for _,z,_ in pots) for k in range(4)]==[4,4,4,6]
    assert all((-x,h,y) in pots and (9.5<abs(x)<27.8 or abs(x)>35.2) for x,h,y in pots)
    assert {'mat_bj_danbi'+str(i) for i in range(3)}<={m['name'].split('.')[0] for m in doc['materials']}
    print(sub.name,'18 symmetric incense burners, three carving materials')


