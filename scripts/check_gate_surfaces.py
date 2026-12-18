"""Check the full-size, uncompressed palace GLBs, including both painted facades.

Run with Python + numpy, or blender -b --factory-startup --python-exit-code 1
-P scripts/check_gate_surfaces.py. Optional -- <path to assets/models>.
"""
from pathlib import Path
import sys
import json
import struct
import numpy as np


def primitives(path, selected=None):
    data = path.read_bytes()
    assert data[:4] == b'glTF'
    json_size = struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:20+json_size])
    def read(index):
        item = doc['accessors'][index]
        blob = doc['bufferViews'][item['bufferView']]
        count = {'SCALAR':1,'VEC3':3}[item['type']]
        dtype = np.dtype({5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[item['componentType']])
        start = 28 + json_size + blob.get('byteOffset',0) + item.get('byteOffset',0)
        stride = blob.get('byteStride',count*dtype.itemsize)
        return np.ndarray((item['count'],count),dtype,buffer=data,offset=start,strides=(stride,dtype.itemsize))
    for mesh in doc['meshes']:
        for part in mesh['primitives']:
            mat = doc['materials'][part['material']]['name'].split('.')[0]
            if mat not in (selected or ('mat_bj_wall','mat_bj_cinnabar','mat_bj_rose_wall','mat_bj_dado','mat_bj_city_brick','mat_bj_dougong')):
                continue
            loc = read(part['attributes']['POSITION'])
            yield mat, loc[read(part['indices']).reshape(-1,3)].astype('f8')


def hits(tris, u, v):
    # Test strictly inside triangles. Use a small off-centre offset in each
    # test point to keep the check away from shared edges and diagonals.
    a,b,c = tris.transpose(1,0,2)
    x,y = (b-a).T
    z,w = (c-a).T
    ux,vy = u-a[:,0],v-a[:,1]
    det = x*w-y*z
    valid = np.abs(det)>1e-10
    det = np.where(valid,det,1.)
    s,t = (ux*w-vy*z)/det,(x*vy-y*ux)/det
    return int((valid & (s>0) & (t>0) & (s+t<1)).sum())


def check(folder):
    bad=[]
    total=[0,0]
    for file in ('fc_south_zuzhe','fc_walls_wumen','fc_outer_court','fc_inner_jingshan'):
        meshes=list(primitives(folder/(file+'.glb')))
        if file in ('fc_south_zuzhe','fc_walls_wumen'):
            sets = (('Tiananmen',1043.,36.,118.,[(-26,3.38),(-13,4.43),(0,5.52),(13,4.43),(26,3.38)]),
                    ('Duanmen',858.,36.,118.,[(-26,3.38),(-13,4.43),(0,5.52),(13,4.43),(26,3.38)])) if file=='fc_south_zuzhe' else (
                    ('Wumen',470.,29.,162.,[(-70,5),(-14,5.2),(0,6.4),(14,5.2),(70,5)]),
                    ('Shenwumen',-468.,25.,110.,[(-11,5.5),(0,6.2),(11,5.5)]))
            cut={}
            for mat,tri in meshes:
                # Every original pier face crosses this narrow strip below the top of the footing.
                ok=(np.ptp(tri[:,:,0],axis=1)<1e-5)&(tri[:,:,1].min(axis=1)<.94)
                if ok.any():cut.setdefault(mat,[]).append(tri[ok])
            for name,center,d,w,holes in sets:
                for cx,width in [*holes,(0,w)]:
                    for s in [-1,1]:
                        x=cx+s*width/2
                        for f in (-.438,.136,.427):
                            counts={}
                            for mat,tris in cut.items():
                                for tri in tris:
                                    pts=tri[abs(tri[:,0,0]-x)<.0002, :, 1:]
                                    n=hits(pts,.417,center+d*f)
                                    if n:counts[mat]=counts.get(mat,0)+n
                            total[0]+=1
                            if counts!={('mat_bj_dado' if name=='Tiananmen' else 'mat_bj_city_brick'):1}:
                                bad.append(('foot',name,x,f,counts))
        paint=np.concatenate([tri for mat,tri in meshes if mat=='mat_bj_dougong'])
        paint=paint[np.ptp(paint[:,:,2],axis=1)<1e-5]
        for owner,name,center,h0,w,depth,h,bays in [
          ('fc_south_zuzhe','Tiananmen',1043,12.8,62,24,20.8,9),
          ('fc_walls_wumen','Wumen',470,12,60.05,25,25.6,9),
          ('fc_walls_wumen','Shenwumen',-468,10.6,38,15,20.8,5),
          ('fc_outer_court','Taihemen',306,3.6,54,24,20,9),
          ('fc_outer_court','Taihedian',92,8.13,63.96,37.17,26.92,11),
          ('fc_outer_court','Baohedian',-32,8.13,48.6,25.5,21.37,9),
          ('fc_inner_jingshan','Qianqinggong',-226,2.3,48,26,21,9)]:
            if owner!=file:continue
            for side in (-1,1):
                z=center+side*(depth*.355+.258)
                tris=paint[abs(paint[:,0,2]-z)<.0003,:,:2]
                for k in range(bays):
                    x=((k+.559)/bays-.5)*w*.8
                    for t in (.508,.695,.721,.752):
                        n=hits(tris,x,h0+.39*h+.85+.22*h*t)
                        total[1]+=1
                        if n!=1:bad.append(('beam',name,side,k,t,n))
    for tag,n in zip(('foot','beam'),total):
        problems=[r for r in bad if r[0]==tag]
        print(tag,n,'checks,',len(problems),'conflicts or gaps',problems[:2])
    if bad:raise ValueError('Surface checks failed')


if __name__=='__main__':
    folder=Path(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv else Path(__file__).resolve().parents[1]/'assets/models'
    check(folder)
