"""Blender. Transfer a localized scalar relief from matched photographs to the four-metre and higher figures.
Coordinates measured at 1440x810 on the 61/65 survey lenses. Only the visible frontal skin is edited.
A new scalar vertex color controls the stone patina. Leave scan UVs, texture atlases, and rear shell alone.
"""
import bpy,math,struct,json,sys
from pathlib import Path as P
from mathutils.bvhtree import BVHTree
import numpy as np
root=P(__file__).resolve().parents[2]
def align(tag,coords):
    src=root/'assets/fine'/('memorial-'+tag+'-medium.glb')
    flag=(tag=='nw')
    image=bpy.data.images.load(str(next(P('F:/3D素材/参考图/02_天安门广场').glob(('sq_02*' if flag else 'sq_03*')+'/01_main.jpg'))))
    w,h=image.size;pix=np.empty(len(image.pixels),np.float32);image.pixels.foreach_get(pix)
    val=np.sqrt(pix.reshape(h,w,4)[::-1,:,1].copy());bpy.data.images.remove(image);del pix
    raw=src.read_bytes();length=struct.unpack_from('<I',raw,12)[0]
    g=json.loads(raw[20:20+length]);data=raw[28+length:]
    if 'COLOR_0' in g['meshes'][0]['primitives'][0]['attributes']:return
    def array(i,k):
        v=g['bufferViews'][i]
        return np.frombuffer(data,dtype='f4' if i!=3 else 'u4',offset=v['byteOffset'],count=v['byteLength']//4).reshape(-1,k).copy()
    xyz,nor,uv,tri=array(0,3),array(1,3),array(2,2),array(3,3)
    eye=np.array([.5 if flag else 0,5-1.083,14])
    aim=np.array([0,5.6-1.083,0])-eye;aim/=np.linalg.norm(aim)
    right=np.cross(aim,[0,1,0]);right/=np.linalg.norm(right);up=np.cross(right,aim)
    f=405/math.tan(math.radians(21))
    def project(p):
        rel=p-eye;z=rel@aim
        return 720+f*(rel@right)/z,405-f*(rel@up)/z,z
    bvh=BVHTree.FromPolygons(xyz.tolist(),tri.tolist(),all_triangles=True)
    spots=[]
    for x,y,rx,ry,u,v,du,dv in coords:
        ray=aim+right*(x-720)/f+up*(405-y)/f
        hit=bvh.ray_cast(eye,ray)[0]
        if hit is None:continue
        depth=np.dot(np.asarray(hit)-eye,aim)
        v-=0 if flag else 818
        sample=val[int((v-dv)*h/800):int((v+dv)*h/800),int((u-du)*w/1200):int((u+du)*w/1200)]
        spots.append((x,y,rx,ry,u,v,du,dv,depth,float(np.mean(sample)),max(.032,float(np.std(sample)))))
    # Adaptive midpoint subdivision on selected facial triangles. Positions retain original measures at the feathered boundary.
    for step in range(2):
        xx,yy,zz=project(xyz)
        choose=np.zeros(len(xyz),bool)
        for x,y,rx,ry,u,v,du,dv,d,_,_ in spots:
            choose |= (abs(zz-d)<.43)&(abs(xx-x)<rx+5)&(abs(yy-y)<ry+5)
        use=choose[tri].any(axis=1)
        a,b,c=tri[use].T
        edges=np.concatenate((np.stack((a,b),1),np.stack((b,c),1),np.stack((c,a),1)))
        edges,ids=np.unique(np.sort(edges,axis=1),axis=0,return_inverse=True)
        p,q,r=(ids.flatten()+len(xyz)).reshape(3,-1)
        tri=np.concatenate([tri[~use],np.stack([a,p,r],1),np.stack([b,q,p],1),np.stack([c,r,q],1),np.stack([p,q,r],1)]).astype('u4')
        xyz,nor,uv=[np.vstack([arr,arr[edges].mean(1)]) for arr in [xyz,nor,uv]]
    xx,yy,zz=project(xyz)
    shade=np.ones(len(xyz),'f4')
    for x,y,rx,ry,u,v,du,dv,d,mean,sig in spots:
        mask=(abs(zz-d)<.41)&(abs(xx-x)<rx*1.15)&(abs(yy-y)<ry*1.15)
        a=(xx[mask]-x)/rx;b=(yy[mask]-y)/ry
        alpha=np.clip((1.1-np.sqrt(a*a+b*b))/.39,0,1)*np.clip((.41-abs(zz[mask]-d))/.24,0,1)*np.clip((nor[mask,2]+.23)*1.5,0,1)
        def lum(px,py):
            X=(u+du*px)*w/1200;Y=(v+dv*py)*h/800
            i=X.astype(int);j=Y.astype(int)
            r=X-i;s=Y-j
            l=(val[j,i]*(1-r)+val[j,i+1]*r)*(1-s)+(val[j+1,i]*(1-r)+val[j+1,i+1]*r)*s
            return np.clip((l-mean)/sig,-1.82,1.56)
        light=lum(a,b)
        shade[mask]*=1+alpha*(light*.279-.064)
        # Tangent relief detail (maximum cut 14 mm). Profile is preserved.
        xyz[mask]+=np.outer(alpha*light*.0075,np.array([0,0,1]))
        nor[mask,0]-=alpha*.118*(lum(a+.109,b)-lum(a-.109,b))
        nor[mask,1]+=alpha*.118*(lum(a,b+.104)-lum(a,b-.104))
    nor/=np.maximum(np.linalg.norm(nor,axis=1,keepdims=True),.0001)
    col=np.repeat(np.clip(shade,.38,1.35)[:,None],3,1)
    blob=bytearray()
    def add(buf):
        t=dict(buffer=0,byteOffset=len(blob),byteLength=len(buf));blob.extend(buf);blob.extend(bytes(-len(blob)%4));return t
    for j,arr in enumerate([xyz,nor,uv,tri.reshape(-1)]):
        g['bufferViews'][j]=add(arr.tobytes());g['accessors'][j]['count']=len(arr)
    for j in range(4,len(g['bufferViews'])):
        old=g['bufferViews'][j];i=old['byteOffset'];g['bufferViews'][j]=add(data[i:i+old['byteLength']])
    g['meshes'][0]['primitives'][0]['attributes']['COLOR_0']=len(g['accessors'])
    g['accessors'].append(dict(type='VEC3',componentType=5126,bufferView=len(g['bufferViews']),count=len(col)))
    g['bufferViews'].append(add(col.tobytes()));g['buffers'][0]['byteLength']=len(blob)
    j=json.dumps(g,separators=(',',':')).encode();j+=b' '*(-len(j)%4)
    src.write_bytes(struct.pack('<4sIIII',b'glTF',2,len(j)+len(blob)+28,len(j),0x4E4F534A)+j+struct.pack('<II',len(blob),0x004E4942)+blob)
    print('Detail',tag,len(spots),len(tri),int(np.sum(shade!=1)))
align('nw',[
(143,497,20,22,149,524,11,13),(218,384,19,19,209,461,10,11),(370,396,16,21,317,464,10,11),
(565,519,17,19,326,521,12,13),(673,387,17,19,405,442,10,11),(742,361,16,18,448,413,10,12),
(795,386,17,17,533,438,12,15),(1045,465,17,18,614,372,12,13),(1107,392,21,20,682,344,12,15),
(1326,365,14,17,966,262,13,15)])
align('ne',[
(318,361,20,17,320,1081,14,16),(409,386,13,14,473,1137,11,12),(533,394,14,14,589,1171,11,12),
(487,438,16,16,395,1240,14,15),(745,411,17,17,727,1221,12,14),(780,427,15,17,785,1227,10,13),
(855,426,14,16,805,1243,10,11),(925,444,15,14,848,1260,10,11),(1142,395,16,16,966,1244,9,11),
(1176,409,16,18,1008,1255,10,13),(1253,545,14,14,1082,1349,10,10)])

