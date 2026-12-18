"""Sighted Line 1 entrances. Conservative 1:1 geometry at R16E sidewalk anchors."""
from sq_r16e import *
from sq_craft import tube
import bpy
# key, centre, entrance azimuth in quarter turns from +X toward +Z, half run, style, sign side
sites=[('EB',404,1112,0,8,'tile',1),('ED',272,1215,1,7.4,'stone',1),('EC',382,1212,1,8.6,'stone',-1),
       ('WB',-459,1107,0,7.55,'open',-1),('WA',-602,1104,0,6.5,'tile',-1),('WC',-595,1196,0,7.35,'open',1)]
class Local(Quarter):
    def __init__(self,b,x,z,k):
        super().__init__(b,z,k);self.x=x
    def pt(self,x,y,z):
        u,v,w=super().pt(x,y,z)
        return (u+self.x,v,w)
def cuts():
    for x,z in [(-96,1192),(96,1192),(-148,1936),(148,1936)]:yield x-9,x+8.43,z-3.25,z+3.25
    for key,x,z,k,r,style,a in sites:
        if k:yield x-3.13,x+3.13,z-r+.15,z+r-1
        else:yield x-r+.15,x+r-1,z-3.13,z+3.13
def ground(b,cx,y,z,w,h,d,m,**kw):
    rect=[(cx-w/2,cx+w/2,z-d/2,z+d/2)]
    for x1,x2,z1,z2 in cuts():
        out=[]
        for l,r,p,q in rect:
            a,c,u,v=max(l,x1),min(r,x2),max(p,z1),min(q,z2)
            if a>=c or u>=v:out.append((l,r,p,q))
            else:out.extend([(l,a,p,q),(c,r,p,q),(a,c,p,u),(a,c,v,q)])
        rect=out
    for l,r,p,q in rect:
        if min(r-l,q-p)>.0001:b.box((r+l)/2,y,(p+q)/2,r-l,h,q-p,m,**kw)
def sign(f,key,x,y,z,w,h):
    pts=[(x,y,z+w/2),(x,y,z-w/2),(x,y+h,z-w/2),(x,y+h,z+w/2)]
    f._add_face(pts,'mat_sq_sign_'+key,custom_uvs=[(0,0),(1,0),(1,1),(0,1)])
def exits(b):
    for key,x,z,k,r,style,a in sites:
        f=Local(b,x,z,k);tiled=style=='tile';op=style=='open'
        stone='mat_sq_subway_wall' if op else (C if tiled else 'mat_sq_e_sand')
        sill=K if tiled else J
        # Landing and exterior stair. At the west margin the entrance has its own stone apron.
        f.box(r-.5,.12,0,1.04,.62,7.68,stone)
        for i in range(3):
            f.box(r+.22+i*.384,.062,0,.39,.532-.145*i,7.76,P)
        for sd in [-1,1]:
            f.box(0,-4.78,sd*3.39,2*r,5.52,.537,stone)
            f.box(0,.72,sd*3.51,2*r,.76,.7,stone)
            f.box(0,1.47,sd*3.51,2*r,.12,.78,C)
            f.box(-.02,.065,sd*4.38,2*r+.05,.228,1.76,P)
            for i in range(1,int(2*r)):
                f.box(i-r,.75,sd*3.868,.014,.709,.02,D)
            if op:
                for j in range(10):
                    q=(j-4.5)*(r*.209)
                    f.box(q,1.59,sd*3.52,.31,.194,.62,stone)
                f.box(0,1.78,sd*3.52,r*2+.15,.143,.755,stone)
            else:
                for q in (-r+.47,0,r-.47):
                    f.box(q,.71,sd*3.5,.97 if tiled else 1.44,3.64,.923,stone)
                    if tiled:
                        for j in range(3): f.box(q,3.76+j*.135,sd*3.53,1.05+j*.17,.14,1.16+j*.24,C)
                for j in range(45):
                    f.box((j-22)*r/23,3.25,sd*3.61,.041,.75,.062,Y)
                for q in (1.64,3.21,3.94):f.box(0,q,sd*3.62,r*2,.068,.106,Y)
                f.box(0,3.99,sd*3.45,r*2,.31,.83,stone)
                f.box(r+.297,1.55,sd*3.42,.079,1.81,.69,Y)
                sign(f,key+'info',r+.349,1.56,sd*3.42,.67,1.79)
        if not op:
            for sd in (-1,1):
                f.box(0,1.641,sd*3.51,2*r-.93,1.56,.074,'mat_sq_e_door')
                for q in [-r*.66,-r*.33,0,r*.33,r*.66]:f.box(q,1.6,sd*3.58,.062,1.63,.081,Y)
                for i in range(7):
                    f.box(r+(.228 if not tiled else .029),.81+i*.414,sd*3.51,.022,.01,.84,D)
            f.box(r-.32,3.76,0,.61,.51,6.36,stone)
            if key!='WA':
                f.box(r+.021,3.84,0,.055,.32,5.92,'mat_sq_subway_blue')
            for q in range(15):f.box(r-.42,3.49,q*.414-2.90,.45,.28,.026,Y)
        f.box(-r,-4.76,0,.31,6.35,7.38,stone)
        f.box(-r+.22,-4.25,0,.11,3.88,5.6,'mat_sq_zy_arrow_dark')
        f.box(-r+1,-4.48,0,2.19,.23,6.31,D)
        start=r-1
        run=(r*2-3.65)/2
        for stair in range(2):
            x0=start-stair*(run+1.25)
            for i in range(15):
                u=x0-(i+.5)*run/15;h=.74-2.50*(stair+(i+1)/15)
                f.box(u,h-.18,0,run/15+.005,.18,6.28,D,ao_top=.89-.31*stair-.016*i)
                f.box(u+run/30-.025,h-.028,0,.07,.032,6.21,P)
        f.box(start-run-.625,-1.94,0,1.252,.18,6.33,D)
        for sd in (0,2.99,-2.99):
            path=[(r-.68,1.65,sd),(start,1.65,sd),(start-run,-.85,sd),(start-run-1.25,-.85,sd),(start-2*run-1.25,-3.35,sd)]
            tube(f,path,.044,Y,7,axis=(0,0,1))
            for q,h,t in path:f.box(q,h-1.05,t,.043,1.05,.05,Y)
        if key=='WB':
            b.cyl(x-9.44,.29,z+3.94,.155,.089,6.4,'mat_sq_door_brass',12)
            for dy,rad in [(0,.34),(.21,.29),(.86,.233),(5.84,.21),(6.26,.26)]:
                b.cyl(x-9.44,.3+dy,z+3.94,rad,rad*.9,.19,'mat_sq_door_brass',12)
            b.sphere(x-9.44,7.08,z+3.94,.415,'mat_sq_lamp_globe',8,12)
            for i in range(8):
                b.box(x-10.4,.3,z-4.5+i*.86,.26,1.22,.24,C)
                b.sphere(x-10.4,1.5,z-4.5+i*.86,.15,C,5,8)
            b.box(x-10.4,.435,z-1.5,.13,.68,6.17,C)
        if key in ('EB','WB'):
            b.cedar_tree(x-9.10,.3,z-3.05,h=8.9,r=1.33,seed=int(x+1042))
        if op:
            f.box(r-.96,.31,a*3.51,.72,5.75,.74,'mat_sq_subway_blue')
            for dx,zz in [(r-.595,a*3.51)]:sign(f,key,dx+.018,1.36,zz,.71,4.75)
            f.box(r-.96,6.11,a*3.51,1.08,.142,1.08,Y)
            f.box(r-.96,.31,a*3.51,.76,1.13,.78,'mat_sq_zy_red_wood')
            continue
        f.box(0,4.18,0,r*2+1.01,.33,8.94,stone)
        f.box(-r+.155,1.56,0,.31,2.71,7.3,stone)
        for q in range(6):f.box(-r+1.54+q*2.16,4.13,0,.13,.062,3.21,L)
        if tiled:
            for j in range(11):
                t=j/10
                f.box(0,4.48+t*.976,0,2*r+1.54-t*2.87,.127,9.48-2.9*t,T)
            for side in [-1,1]:
                for j in range(round(2*r/.202)):
                    u=-r+.202*j
                    tube(f,[(u,4.503,side*4.79),(.85*u,5.551,side*3.28)],.087,T,7)
                for j in range(-22,23):
                    u=j*.207
                    tube(f,[(side*(r+.77),4.49,u),(side*(r-.65),5.56,u*.695)],.088,T,7,axis=(0,0,1))
                    f.sphere(side*(r+.76),4.49,u,.098,T,4,7)
                for sd in [-1,1]:
                    tube(f,[(side*(r-.66),5.57,sd*3.28),(side*(r+.31),4.95,sd*4.46),(side*(r+.87),4.87,sd*4.86)],.114,T,7)
        else:
            f.box(0,4.45,0,r*2+.96,.87,8.91,stone)
            f.box(0,5.31,0,r*2+1.04,.102,9.03,C)
            for j in range(-4,5):f.box(r+.492,4.47,j*.94,.014,.836,.012,D)
        q=r-.59;h=5.86 if tiled else 5.81
        if key=='WA':h=3.41;q=r+.04
        for sd in (-1,1):f.box(q,h-.4,sd*1.48,.145,.96,.145,K)
        f.box(q,h,0,.34,1.04,4.73,'mat_sq_subway_blue')
        sign(f,key,q+.177,h,0,4.72,1.04)
        if key in ('WA','EC','EB'):
            sd={'EC':-1,'EB':-1,'WA':1}[key];u=sd*4.85
            for i in range(24):f.box(r-7.66+i*.345,.15,u,.349,.15+.44*i/23,1.76,stone)
            for t in (-.74,.74):
                for dy in (.79,1):
                    tube(f,[(r-7.78,.3+dy,u+t),(r+.44,.74+dy,u+t)],.042,Y,7,axis=(0,0,1))
                for j in range(6):f.box(r-7.77+1.62*j,.3+.086*j,u+t,.053,1.013,.053,Y)
def portrait(b):
    # Separate exhibition frame with perspective-correct UV mapping from the May Day photograph.
    z=1450
    b.box(0,.31,z,8.11,.84,3.68,C)
    b.box(0,1.15,z,7.32,9.66,1.11,K)
    b.box(0,1.76,z-.54,7.04,9.04,.17,'mat_sq_door_brass')
    for q in [-1,1]:
        b.box(3.318*q,2.09,z-.66,.157,8.47,.13,'mat_sq_door_brass')
        b.box(0,6.30+4.152*q,z-.66,6.75,.17,.13,'mat_sq_door_brass')
        for i in range(15):
            b.box(q*3.11,1.08,z+1.31-i*.058,.42,.66*(i+1),.37,C)
        b.cyl(q*5.93,.32,z,.053,.044,10.23,B,8)
        b.sphere(q*5.93,10.64,z,.115,F,4,7)
        for j in range(10):
            def t(i,v):return (q*(5.93+.069*i),10.36-v*4.47-i*.074,z+.18*sin(.84*i+v))
            b._add_face([t(j,0),t(j+1,0),t(j+1,1),t(j,1)],'mat_sq_nm_crest_red')
    mat=bpy.data.materials.new('mat_sq_e_sun');mat.use_nodes=True
    node=mat.node_tree.nodes.new('ShaderNodeTexImage')
    node.image=bpy.data.images.load(str(DIR/'portrait.jpg'))
    mat.node_tree.links.new(node.outputs['Color'],mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
    for j in range(24):
        def pt(i,v):return (3.255-6.51*i,2.24+8.12*v,z-.671)
        def uv(i,v):
            return ((210+12*v+(175-27*v)*i)/565,1-(298-198*v)/377)
        u=j/24;v=(j+1)/24
        b._add_face([pt(0,u),pt(1,u),pt(1,v),pt(0,v)],mat.name,custom_uvs=[uv(0,u),uv(1,u),uv(1,v),uv(0,v)])
    b.flush('SQ_Sun_Yat_Sen_Festival')

