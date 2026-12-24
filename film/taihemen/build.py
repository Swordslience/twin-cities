"""Standalone Taihemen centre-bay cinematic insert. Metres, Y up, Z south.
Build offline using Python 3, NumPy and Pillow. The generator does not read the city."""
import os
for k in ('OPENBLAS_NUM_THREADS','OMP_NUM_THREADS','MKL_NUM_THREADS'): os.environ[k]='1'
import io,json,struct,sys,math
from math import pi,cos,sin,sqrt,radians,atan2
from pathlib import Path
from collections import defaultdict
from array import array
import numpy as np
from PIL import Image

OUT=Path(__file__).resolve().parent
W=2.466                       # leaf measured from hinge towards meeting edge
H=6.60
HINGE=2.470
BASE=.208
ZONE=[0,3.60,300.0]           # proposed scene position, guard against applying twice
DEG=88
doc={'asset':{'version':'2.0','generator':'Twin Cities | Taihemen | Film study A01'},
     'scene':0,'scenes':[{'nodes':[0],'name':'Taihemen'}],
     'nodes':[],'meshes':[],'accessors':[],'bufferViews':[],'materials':[],
     'images':[],'textures':[],'samplers':[{'magFilter':9729,'minFilter':9987,'wrapS':10497,'wrapT':10497}]}
buf=bytearray()
def chunk(b,tar=0):
    while len(buf)%4:buf.append(0)
    info={'buffer':0,'byteOffset':len(buf),'byteLength':len(b)}
    if tar:info['target']=tar
    buf.extend(b);doc['bufferViews'].append(info)
    return len(doc['bufferViews'])-1
def accessor(a,typ,target=0,limits=False):
    dim={'VEC3':3,'VEC2':2,'VEC4':4,'SCALAR':1}[typ]
    idx=target==34963
    if idx:
        narrow=max(a)<65536
        a=array('H' if narrow else 'I',a)
    elif not isinstance(a,array):a=array('f',a)
    assert len(a)%dim==0
    if sys.byteorder!='little':a.byteswap()
    d={'bufferView':chunk(a.tobytes(),target),'count':len(a)//dim,'componentType':(5123 if narrow else 5125) if idx else 5126,'type':typ}
    if limits:
        for k,f in [('min',min),('max',max)]:d[k]=[f(a[i::dim]) for i in range(dim)]
    doc['accessors'].append(d);return len(doc['accessors'])-1

def tex(a,name):
    im=Image.fromarray(np.clip(a,0,255).astype('uint8'))
    b=io.BytesIO();im.save(b,'PNG',compress_level=2)
    i=len(doc['images']);doc['images'].append({'name':name,'mimeType':'image/png','bufferView':chunk(b.getvalue())})
    doc['textures'].append({'sampler':0,'source':i})
    return {'index':i}
def grain():
    # Small vertical grain under pigmented lacquer, with independent roughness and relief.
    rng=np.random.default_rng(21888)
    w,h=384,768
    def noise(a,b):
        img=Image.fromarray(rng.standard_normal((b,a),dtype='float32'))
        return np.asarray(img.resize((w,h),Image.Resampling.BICUBIC))
    broad=noise(7,8)*.55+noise(18,13)*.33
    fibers=noise(225,6)*.62+noise(128,18)*.49+noise(360,21)*.25
    shift=(noise(5,7)*1.35+noise(5,14)*.44)
    fibers=np.take_along_axis(fibers,(np.arange(w)[None,:]+np.rint(shift).astype('int32'))%w,axis=1)
    pores=noise(w,h)
    f=1+.026*broad+.022*fibers+.011*pores
    rgb=tex(f[:,:,None]*np.array([161,37,25],np.float32),'Cinnabar | sealed wood')
    rough=tex(np.stack([np.full_like(f,255),159+8*broad+6*fibers+3*pores,np.full_like(f,255)],axis=2),'Lacquer | uneven polish')
    dy,dx=np.gradient(fibers*.010+pores*.004)
    normal=tex(np.stack([128-380*dx,128+380*dy,np.full_like(f,255)],axis=2),'Lacquer | microrelief')
    return rgb,rough,normal
rgb,rough,normal=grain()
def material(name,c,r,m=0,wood=False):
    p={'baseColorFactor':[round(t,5) for t in c]+[1],'roughnessFactor':r,'metallicFactor':m}
    obj={'name':name,'pbrMetallicRoughness':p}
    if wood:
        p.update(baseColorTexture=rgb,metallicRoughnessTexture=rough)
        obj['normalTexture']={**normal,'scale':.66}
    doc['materials'].append(obj);return len(doc['materials'])-1
verm=[material('Vermilion %d'%i,[v,v*.96,v*.94],.81,wood=True) for i,v in enumerate([.91,1,.96])]
red=material('Deep red lacquer',[.66,.61,.57],.88,wood=True)
edge=material('Oxblood edges',[.44,.35,.30],.91,wood=True)
shade=material('Joint shadow',[.042,.006,.003],.83)
rear=material('Rear timber',[.43,.39,.32],.96,wood=True)
stone=material('Warm stone',[.36,.315,.25],.81)
gold=material('Worn gilt',[.84,.465,.112],.34,.84)
lit=material('Burnished brass',[.95,.59,.213],.285,.90)
brz=material('Antique bronze',[.36,.16,.048],.435,.78)
dark=material('Patinated recesses',[.116,.051,.019],.56,.69)
iron=material('Forged band',[.075,.045,.029],.48,.70)

def node(name,parent=None,xyz=(0,0,0),mesh=None,**kwargs):
    o={'name':name,'translation':list(xyz),**kwargs}
    if mesh is not None:o['mesh']=mesh
    if parent is not None:doc['nodes'][parent].setdefault('children',[]).append(len(doc['nodes']))
    doc['nodes'].append(o);return len(doc['nodes'])-1
root=node('THM_A01',extras={'sceneAnchor':ZONE,'units':'metres','hingeDegrees':DEG,'status':'filming prototype'})
def unit(v):
    r=sqrt(sum(a*a for a in v))
    return tuple(a/r for a in v)
class Batch:
    def __init__(self):self.parts=defaultdict(lambda:(array('f'),array('f'),array('f'),array('I')))
    def grid(self,mat,nu,nv,fun,rev=False):
        p,n,uv,ii=self.parts[mat];s=len(p)//3
        for j in range(nv+1):
            for i in range(nu+1):
                pt,nrm,st=fun(i,j)
                p.extend(pt);n.extend(nrm);uv.extend(st)
                if i<nu and j<nv:
                    a=s+j*(nu+1)+i;b=a+1;d=a+nu+1;c=d+1
                    ii.extend([a,d,b,b,d,c] if rev else [a,b,d,b,c,d])
    def box(self,mat,x,y,z,w,h,d,b=.004,uvseed=0):
        # Chamfered edges with split face normals. UVs run up each board.
        dims=(w,h,d);b=min(b,.44*min(dims));cen=(x,y,z)
        for axis in range(3):
            u,v=(axis+1)%3,(axis+2)%3
            for sg in [-1,1]:
                def pt(i,j):
                    a=[0.,0.,0.];a[axis]=sg*dims[axis]/2
                    for k,l in [(u,i),(v,j)]:
                        t=dims[k]/2
                        a[k]=[-t,-t+b,t-b,t][l]
                    q=[max(-t/2+b,min(t/2-b,f)) for t,f in zip(dims,a)]
                    normal=unit([l-k for l,k in zip(a,q)])
                    p=[c+k+b*r for c,k,r in zip(cen,q,normal)]
                    st=(uvseed*.137+.5+a[u]/dims[u]*min(1.6,dims[u]*1.4),.5-a[v]/dims[v]*min(1.0,dims[v]*.39))
                    return p,normal,st
                self.grid(mat,3,3,pt,sg<0)
    def rev(self,mat,x,y,z,profile,seg=32,vertical=False,petals=0):
        # The increasing section of a lathed profile runs from back to front.
        def pt(i,j):
            a=2*pi*i/seg;r,v=profile[j];rr=1+.068*cos(petals*a) if petals else 1
            r0,t0=profile[max(j-1,0)];r1,t1=profile[min(j+1,len(profile)-1)]
            n=unit(((t1-t0)*cos(a),(t1-t0)*sin(a),(r0-r1)*rr))
            p=(r*rr*cos(a),r*rr*sin(a),v)
            if vertical:
                p=(p[0],p[2],-p[1]);n=(n[0],n[2],-n[1])
            return (x+p[0],y+p[1],z+p[2]),n,(i/seg,1-j/(len(profile)-1))
        self.grid(mat,seg,len(profile)-1,pt)
    def oval(self,mat,x,y,z,rx,ry,rz,rot=0,seg=20,rows=12):
        def pt(i,j):
            a=2*pi*i/seg;b=pi*(j/rows-.5)
            def turn(X,Y,Z):return (X*cos(rot)-Y*sin(rot),X*sin(rot)+Y*cos(rot),Z)
            X,Y,Z=cos(a)*cos(b),sin(a)*cos(b),sin(b)
            r=turn(X*rx,Y*ry,Z*rz)
            return (x+r[0],y+r[1],z+r[2]),unit(turn(X/rx,Y/ry,Z/rz)),(i/seg,1-j/rows)
        self.grid(mat,seg,rows,pt)
    def ring(self,mat,x,y,z,R,r,seg=44,rows=12,vertical=False):
        def pt(i,j):
            a=2*pi*i/seg;b=2*pi*j/rows
            n=(cos(a)*cos(b),sin(a)*cos(b),sin(b))
            p=((R+r*cos(b))*cos(a),(R+r*cos(b))*sin(a),r*sin(b))
            if vertical:
                n=(n[2],n[1],-n[0]);p=(p[2],p[1],-p[0])
            return (x+p[0],y+p[1],z+p[2]),n,(i/seg,j/rows)
        self.grid(mat,seg,rows,pt)
    def mesh(self,name):
        parts=[]
        for mat,(p,n,st,ii) in self.parts.items():
            attrs={'POSITION':accessor(p,'VEC3',34962,True),'NORMAL':accessor(n,'VEC3',34962),'TEXCOORD_0':accessor(st,'VEC2',34962)}
            parts.append({'attributes':attrs,'indices':accessor(ii,'SCALAR',34963),'material':mat})
        doc['meshes'].append({'name':name,'primitives':parts});return len(doc['meshes'])-1

frame=Batch()
frame.box(stone,0,.045,0,6.43,.09,.69,.016)
frame.box(edge,0,.127,0,5.85,.103,.35,.015)
frame.box(brz,0,.174,0,5.54,.017,.30,.006)
for s in (-1,1):
    x=s*3.015
    frame.rev(stone,x,0,0,[(.366,.012),(.385,.032),(.385,.119),(.351,.145),(.321,.186),(.318,.231),(.331,.247),(.301,.273),(.01,.274)],48,True)
    frame.rev(red,x,0,0,[(.289,.251),(.292,.382),(.284,7.899),(.282,8.49),(.001,8.50)],48,True)
    frame.box(red,s*2.823,4.13,0,.19,7.87,.48,.012)
    frame.box(edge,s*2.745,3.58,.221,.091,6.78,.116,.010)
    frame.box(verm[2],s*2.803,3.58,.276,.041,6.78,.058,.009)
    frame.box(red,s*2.633,3.54,.198,.249,6.78,.132,.015)
    frame.box(edge,s*2.545,3.54,.274,.034,6.78,.043,.009)
    frame.box(brz,s*2.592,3.54,.267,.011,6.78,.016,.003)
    for v in [.19,6.872]:
        frame.rev(brz,s*HINGE,v,0,[(.085,-.012),(.099,-.008),(.099,.006),(.083,.012),(.05,.012)],32,True)
frame.box(red,0,7.057,0,5.94,.35,.54,.018)
frame.box(edge,0,6.911,.288,5.7,.078,.106,.009)
frame.box(verm[0],0,7.227,.30,5.91,.071,.13,.01)
frame.box(red,0,7.69,0,5.56,.911,.194,.016)
for k in range(-14,15):
    frame.box(verm[k%3],k*.185,7.691,.12,.181,.9,.069,.006,k+14)
frame.box(edge,0,8.196,0,5.98,.20,.58,.022)
frame.box(red,0,8.34,0,6.20,.15,.7,.018)
for x in [-1.42,-.46,.46,1.42]:
    frame.rev(edge,x,7.06,.268,[(.113,-.02),(.11,.096),(.103,.119),(.091,.129),(.001,.129)],8)
    frame.rev(brz,x,7.06,.396,[(.089,0),(.092,.01),(.081,.018),(.001,.018)],8)
node('Portal_fixed',root,mesh=frame.mesh('Stone sill, jambs, lintel and transom'))
del frame

# Each panel uses the same geometry, modelled around its centre. Hinge nodes
# have positive unit scales so exported normals and animation work in Blender.
leaf=Batch()
leaf.box(shade,0,H/2,-.043,W-.007,H-.012,.095,.006)
for i in range(9):
    x=(i-4)*W/9
    leaf.box(verm[[1,2,0,1,2,1,0,2,1][i]],x,H/2,.023,W/9-.0026,H,.119,.0048,i+1)
    leaf.box(rear,x,H/2,-.087,W/9-.003,H-.008,.055,.004,i*.6)
for s in (-1,1):
    leaf.box(red,s*(W/2-.044),H/2,.079,.087,H-.008,.038,.006)
    leaf.box(edge,s*(W/2-.085),H/2,.093,.012,H-.015,.019,.004)
    leaf.box(edge,s*(W/2-.068),H/2,-.116,.13,H-.004,.072,.006)
for yy in (.044,H-.044):
    leaf.box(red,0,yy,.085,W-.176,.087,.037,.007)
for yy in (.30,1.74,3.3,4.86,6.30):
    leaf.box(rear,0,yy,-.165,W-.019,.182,.128,.014)
    leaf.box(edge,0,yy-.07,-.217,W-.026,.024,.04,.006)
    for s in (-1,1):
        leaf.oval(iron,s*(W/2-.125),yy,-.228,.032,.033,.018,seg=12,rows=6)
leafmesh=leaf.mesh('Nine lacquered boards and rear battens')
del leaf

stud=Batch()
pitchx=(W-.45)/8
pitchy=(H-.78)/8
for j in range(9):
    for i in range(9):
        x=(i-4)*pitchx;y=.39+j*pitchy
        z=.082
        stud.rev(brz,x,y,z,[(.097,-.002),(.10,.003),(.098,.009),(.091,.012),(.073,.012)],20)
        r=.084*(1+.012*sin(4.37*i+j))
        stud.rev(gold if (i+3*j)%13 else lit,x,y,z,[(.095,.008),(.094,.012),(.088,.015),(.083,.014)]+[(r*cos(k*pi/16),.014+.073*sin(k*pi/16)) for k in range(8)]+[(.00001,.087)],24)
studmesh=stud.mesh('9x9 bosses with cast washers')
del stud

# Relief escutcheon, in the plane of the door. The oval cheeks, brows and
# double rim are separate raised surfaces, not a photograph of a door.
face=Batch()
face.rev(dark,0,0,0,[(.179,-.002),(.182,.005),(.179,.011),(.167,.015),(.0001,.016)],96,petals=12)
face.rev(brz,0,0,0,[(.174,.009),(.175,.014),(.171,.023),(.161,.025),(.135,.029),(.0001,.028)],96,petals=12)
face.ring(gold,0,0,.028,.137,.0065,56)
face.ring(lit,0,0,.03,.126,.0028,56)
for j in range(24):
    t=2*pi*j/24
    face.oval(gold,.153*cos(t),.153*sin(t),.024,.017 if j%2==0 else .01,.009,.008,t,12,7)
for s in (-1,1):
    face.oval(gold,s*.079,.071,.036,.050,.030,.021,s*.61)
    face.oval(brz,s*.081,.074,.05,.031,.015,.011,s*.61)
    face.oval(gold,s*.067,-.021,.044,.041,.060,.030,s*(-.5))
    face.oval(brz,s*.049,.025,.064,.043,.029,.014,s*.3)
    face.oval(lit,s*.049,.022,.075,.021,.018,.015)
    face.oval(brz,s*.047,.022,.089,.007,.008,.0057)
    face.oval(gold,s*.046,.050,.078,.054,.014,.016,s*.29)
    face.oval(lit,s*.021,-.058,.090,.014,.026,.013,s*.28)
    for k in range(3):
        face.oval(lit,s*(.069+.009*k),-.062+.016*k,.061,.027,.005,.006,s*(.82-k*.28),16,6)
    for k in range(5):
        a=.18+k*.269
        face.oval(gold,s*.104*cos(a),.105*sin(a),.046,.025,.0095,.016,s*a,18,7)
        face.oval(lit,s*.108*cos(a),-.098*sin(a),.044,.026,.007,.012,-s*a,18,7)
    for k in range(3):
        face.oval(gold,s*(.027+k*.021),-.085+k*.005,.059,.008,.025,.012,s*(.29+k*.16),18,7)
face.oval(gold,0,.066,.05,.032,.044,.035)
face.oval(gold,0,.080,.080,.011,.017,.007)
face.oval(brz,0,-.065,.069,.058,.031,.026)
face.oval(dark,0,-.062,.089,.047,.015,.015)
face.oval(gold,0,.004,.085,.024,.051,.027)
face.oval(gold,0,-.019,.111,.044,.025,.023)
for s in (-1,1):face.oval(dark,s*.019,-.023,.133,.009,.005,.004)
face.ring(gold,0,-.064,.131,.039,.012,36,12,True)
face.oval(brz,0,-.077,.096,.022,.023,.025)
facemesh=face.mesh('Gilt mask and eyelet')
kn=Batch()
# Ring centre offset in Y; the top passes through the eyelet.
kn.ring(gold,0,-.132,0,.132,.0165,64,16)
for i in (-1,1):
    kn.oval(lit,i*.131,-.132,0,.018,.021,.018)
ringmesh=kn.mesh('Pendant ring')
pivot=Batch()
pivot.rev(edge,0,0,0,[(.034,-.054),(.051,-.035),(.055,.014),(.055,H-.014),(.051,H+.037),(.034,H+.086)],28,True)
pivotmesh=pivot.mesh('Top and bottom pintles')
ids=[]
for side,sg in [('West',1),('East',-1)]:
    h=node('Hinge_'+side,root,(-sg*HINGE,BASE,0),rotation=[0,0,0,1],extras={'openSign':sg})
    ids.append((h,sg))
    node('Pintle_'+side,h,mesh=pivotmesh)
    node('Boards_'+side,h,(sg*W/2,0,0),leafmesh)
    node('Studs_'+side,h,(sg*W/2,0,0),studmesh,extras={'rows':9,'columns':9})
    xf=sg*(W/2+3*pitchx);yc=.39+pitchy*3.605
    node('Escutcheon_'+side,h,(xf,yc,.082),facemesh,scale=[.87,.87,.96])
    node('Ring_'+side,h,(xf,yc-.064*.87,.082+.132*.96),ringmesh,scale=[.87,.87,.96])
anim={'name':'Taihemen_Open','samplers':[],'channels':[]}
t=[i/30 for i in range(181)]
inp=accessor(t,'SCALAR',limits=True)
def progress(t):
    x=min(1,max(0,(t-.5)/5.0))
    return x*x*x*(10-15*x+6*x*x)
for j,(h,sg) in enumerate(ids):
    rot=[]
    for sec in t:
        a=sg*progress(sec)*radians(DEG)/2
        rot.extend([0,sin(a),0,cos(a)])
    anim['samplers'].append({'input':inp,'output':accessor(rot,'VEC4'),'interpolation':'LINEAR'})
    anim['channels'].append({'sampler':j,'target':{'node':h,'path':'rotation'}})
doc['animations']=[anim]
while len(buf)%4:buf.append(0)
doc['buffers']=[{'byteLength':len(buf)}]
raw=json.dumps(doc,separators=(',',':')).encode()
raw+=b' '*((-len(raw))%4)
with (OUT/'Taihemen_A01.glb').open('wb') as f:
    f.write(struct.pack('<4sIIII',b'glTF',2,28+len(buf)+len(raw),len(raw),0x4E4F534A))
    f.write(raw);f.write(struct.pack('<II',len(buf),0x004E4942));f.write(buf)
print('GLB bytes',28+len(raw)+len(buf),'nodes',len(doc['nodes']),'mesh groups',len(doc['meshes']))

