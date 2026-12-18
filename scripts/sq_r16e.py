"""R16E. Positive Y up, negative Z north. Dimensions in metres."""
import json,random
from math import pi,tau,cos,sin,sqrt
from pathlib import Path
from sq_craft import tube,frame
from sq_south import Quarter
from functools import lru_cache
DIR=Path(__file__).resolve().parents[1]/'data/r16e'
M='mat_sq_memorial_stone';C='mat_sq_memorial_col';G='mat_sq_monument_granite';W='mat_sq_hanbaiyu'
V='mat_sq_glass_dark';S='mat_sq_d_sash';B='mat_sq_bronze_trim';D='mat_sq_d_curb';L='mat_sq_d_lamp'
A='mat_sq_e_petal';R='mat_sq_e_stem';F='mat_sq_e_gold';T='mat_sq_memorial_roof'
K='mat_sq_e_bronze';Y='mat_sq_steel';J='mat_sq_e_mould';P='mat_sq_stair_lip'
@lru_cache(None)
def read(tag):return json.loads(((DIR.parent/'r16f' if tag=='mao' else DIR)/(tag+'.json')).read_text())
def ink(f,tag,base,cy,w,h,xx,yy,depth,mat):
    for face in read(tag):
        pts=[]
        for u,v,d in reversed(face):
            y=cy+(0.5-v/yy)*h
            pts.append(((base(y) if callable(base) else base)+d*depth,y,(.5-u/xx)*w))
        f._add_face(pts,mat,[.49+.51*p[2] for p in reversed(face)])
def epitaph(b,cz,sg,mid,h0,hh):
    f=Quarter(b,cz,1 if sg>0 else 3)
    X=lambda y:2.7-.375*(y-h0)/hh+.014
    w,h=(5.08,16.45) if sg>0 else (3.42,14.94)
    for a in (-1,1):
        t=a*(2.09 if sg>0 else 1.78)
        for i in range(18):
            y=mid-7.6+i*.847
            f.box(X(y),y,t,.086,.846,.042,J)
        y=mid+a*7.60
        f.box(X(y),y,0,.1,.046,2*abs(t)+.09,J)
    if sg>0:ink(f,'zhou',X,mid,w,h,740,2000,.021,'mat_sq_e_back')
    else:ink(f,'mao',X,mid,w,h,512,2304,.027,'mat_sq_e_front')
def plaque(f):
    ink(f,'hall',46.102,22.35,6.52,1.86,660,172,.118,'mat_sq_memorial_plaque')
    for a in [-1,1]:
        for i in range(29):
            t=(i-14)*.223
            tube(f,[(46.149,22.35+1.014*a+.015*cos(j*pi/4),t+.069*sin(j*pi/4)) for j in range(9)],.008,A,4)
        f.box(46.118,21.30,3.255*a,.055,2.11,.071,A)
        f.box(46.12,22.32+1.014*a,0,.064,.057,6.56,A)
        for i in range(58):
            z=(i-28.5)*.1116
            tube(f,[(46.153,22.35+1.014*a+.022*sin(q*pi/2),z+(q-2)*.028) for q in range(5)],.009,R,4)
def leaf(f,x,y,z,angle,l,r,swell=.042):
    # A centre ridge and two rolled sides. Geometry catches raking light.
    c,s=cos(angle),sin(angle)
    for j,(t,v) in enumerate([(0,.034),(.35,.95),(.62,.86),(.91,.41),(1,.012)]):
        row=[]
        for q in [-1,0,1]:
            lateral=v*r*q+t*t*r*.35
            row.append((x+swell*(.21+.62*v+.18*t-abs(q)*.64*v),y+l*s*t+c*lateral,z+l*c*t-s*lateral))
        if j:
            for q in [0,1]: f._add_face([prev[q],row[q],row[q+1],prev[q+1]],A,[.59,.9,.99,.74])
        prev=row
def cameo(f,x,y,z,w,h,upper=False):
    kind='mat_sq_d_upper' if upper else 'mat_sq_d_wreath'
    f._add_face([(x,y-h/2,z+w/2),(x,y-h/2,z-w/2),(x,y+h/2,z-w/2),(x,y+h/2,z+w/2)],kind)
    frame(f,x+.02,y-.5*h,z,w-.044,h-.03,.086,.052,A)
    frame(f,x+.05,y-.5*h+.076,z,w-.21,h-.185,.048,.023,R)
    r=min(w*.32,h*.327)
    for a in [-1,1]:
        def curl(t):
            q=-1.53+t*2.92
            return x+.054,y+r*sin(q),z+a*r*cos(q)
        tube(f,[curl(i/15) for i in range(16)],.035,R,5)
        for i in range(15):
            t=i/15
            X,Y0,Z=curl(t)
            for j in [-1,1]:
                theta=(t*2.9+.08+j*.83)
                leaf(f,X,Y0,Z,theta if a==1 else pi-theta,.35*r,.095*r,.081)
        if w>2.65:
            tube(f,[(x+.045,y-.52*r+.33*r*sin(4*i/14),z+a*(.73*r+i*(w*.379-.73*r)/14)) for i in range(15)],.033,R,5)
            for k in range(4):
                for q in [-1,1]:
                    th=.94*q+.26*k
                    leaf(f,x+.047,y-.56*r+.26*r*sin(k),z+a*(.79*r+k*.189),th if a==1 else pi-th,.39,.087)
            for b1 in [-1,1]:
                path=[]
                for i in range(18):
                    t=i/17;ang=-1.72+6.4*t
                    path.append((x+.043,y+b1*(.48+.27*cos(ang)*(1-t*.81)),z+a*(w*.39+.27*sin(ang)*(1-t*.81))))
                tube(f,path,.023,A,4)
    for k in range(8):
        leaf(f,x+.087,y-r*.9,z,k*pi/4,.22,.069,.058)
    f.sphere(x+.118,y-r*.9,z,.081,A,4,7)
    for i in range(6):
        phi=tau*i/6-.54; yy=y+.956*r*sin(phi);zz=z+.956*r*cos(phi)
        for j in range(6):leaf(f,x+.115,yy,zz,j*tau/6+phi,.131,.041,.056)
        f.sphere(x+.173,yy,zz,.039,A,3,5)
    if upper:
        for k in range(8):leaf(f,x+.025,y,z,k*pi/4,.32,.08,.064)
def ribbon(f,x,y,z,w,h,full=False):
    f.box(x-.004,y-h*.5,z,.045,h,w,M)
    for q in [-1,1]:f.box(x+.026,y+q*(h/2-.05),z,.038,.028,w,A)
    for k in range(-4,5):
        mid=z+k*w/9
        f.box(x+.023,y-h*.46,mid+w/18,.021,h*.92,.016,R)
        for a in [-1,1]:
            path=[(x+.033,y+a*(h*.33-.039+.031*cos(tau*i/12)+.017*sin(tau*i/6)),mid+(i-12)*.023) for i in range(25)]
            tube(f,path,[.006+.009*sin(pi*i/24)**.45 for i in range(25)],R,4)
            for q in [-1,1]:
                path=[(x+.041,y+a*(h*.33-.055+.042*(1-i/15)*cos(.5*i)),mid+q*(.154+.055*(1-i/15)*sin(i*.5))) for i in range(13)]
                tube(f,path,.009,A,4)
        if abs(k)==4 or (full and abs(k)==3):
            for i in range(4):
                path=[]
                for j in range(17):
                    t=j/16;theta=t*7.62+pi*.69;rr=(1-.84*t)*.166
                    u,v=.131+rr*cos(theta),.133+rr*sin(theta)
                    c,s=cos(i*pi/2),sin(i*pi/2)
                    path.append((x+.039,y+u*s+v*c,mid+u*c-v*s))
                tube(f,path,.018,A,4)
            for j in range(8):leaf(f,x+.039,y,mid,j*pi/4,.126,.039,.035)
            for i in range(4):
                c,s=cos(pi*i/2),sin(pi*i/2)
                path=[]
                for j in range(15):
                    t=j/14;u=.306-.068*sin(pi*t)**.6;v=.248*cos(pi*t)
                    path.append((x+.037,y+u*s+v*c,mid+u*c-v*s))
                tube(f,path,.014,R,4)
def entrance(f,x,y,z,w,h,style):
    trim=S if style=='hall' else K
    leafs=4 if style!='museum' else 6
    # Independent door leaves with glass set back, open returns, pivots and grab rails.
    f.box(x-.076,y,z,.31,h+.18,w+.19,'mat_sq_zy_arrow_dark')
    f.box(x+.164,y,z,.95,.103,w+.35,P)
    frame(f,x+.145,y+.084,z,w+.14,h,.31,.143,trim)
    f.box(x+.16,y+h+.066,z,.47,.105,w+.37,B)
    hh=h*.742;u=(w-.22)/leafs
    for i in range(leafs):
        t=z+u*(i+.5-leafs/2);d=(-1)**i
        f.box(x+.098,y+.15,t,.087,hh-.11,u-.1,'mat_sq_e_door')
        frame(f,x+.184,y+.116,t,u-.028,hh-.08,.144,.085,trim)
        frame(f,x+.227,y+.41,t,u-.202,hh-.553,.071,.026,B)
        f.box(x+.21,y+.14,t,.117,.264,u-.1,trim)
        for a in (.54,hh-.38):
            f.box(x+.25,y+a,t-d*(u/2-.042),.073,.195,.058,B)
        pin=t+d*(u*.5-.157)
        tube(f,[(x+.249,y+q,pin) if q in (1.,2.) else (x+.368,y+q,pin) for q in (1.,1.055,1.94,2.)],.032,B,8,axis=(0,0,1))
        f.box(x+.125,y+hh+.05,t,.093,h-hh-.16,u-.07,V)
        frame(f,x+.207,y+hh+.033,t,u,h-hh-.1,.138,.076,trim)
        if style=='hall':
            for m in [-1,1]:
                q=t+m*u*.226
                frame(f,x+.26,y+hh+.26,q,u*.38,h-hh-.58,.06,.043,K)
                for a in [-1,1]:
                    f.box(x+.28,y+hh+.53,q+a*u*.071,.058,.37,.038,K)
def base(b,gx,gz,y):
    w,d=(19.32,6.65) if gx<0 and gz<1751 else ((15.1,7.35) if gz<1751 else (9.5,7.84))
    layers=[(0,.16,1.13),(.16,.13,.75),(.29,.39,0),(.68,.11,.24)]
    if gz>1751:layers=[(0,.16,1.13),(.16,.19,.75),(.35,.84,0),(1.19,.14,.24)]
    for dy,h,extra in layers:
        b.box(gx,y+dy,gz,w+extra,h,d+extra,'mat_sq_monument_base')
    for a in [-1,1]:
        for q in [0,.76]:
            b.box(gx,y+.118+q,gz+a*(d*.5+.985),w+2,.059,.058,W)
            b.box(gx+a*(w*.5+1),y+.118+q,gz,.058,.059,d+2,W)
        for i in range(round((w+2)*4)+1):b.box(gx-(w+2)/2+i/4,y,gz+a*(d*.5+.985),.04,.917,.04,W)
        for i in range(round((d+2)*4)+1):b.box(gx+a*(w*.5+1),y,gz-(d+2)/2+i/4,.04,.917,.04,W)
def sentry(b):
    for side in [-1,1]:
        for q in [-1,1]:
            x=q*15.4;z=1751+side*70.5
            b.box(x,.3,z,2.34,.24,2.21,C)
            b.box(x,.54,z,1.8,1.07,1.76,M)
            for k in [-1,1]:
                b.box(x,1.54,z+k*.878,1.91,.101,.101,B)
                b.box(x,2.59,z+k*.864,1.79,.054,.073,B)
                b.box(x+.31,1.55,z+k*.856,.051,1.46,.056,B)
                b.box(x+k*.88,2.59,z,.054,.054,1.79,B)
                b.box(x+k*.88,1.57,z,.054,1.47,.051,B)
            b.box(x,3.24,z,1.95,.117,1.98,C)
            b.box(x,1.61,z,1.72,1.34,1.68,V)
            for i in [-1,1]:
                for j in [-1,1]:b.box(x+i*.854,1.58,z+j*.829,.096,1.43,.096,B)
            b.box(x,2.95,z,2.18,.22,2.13,C)
            b.box(x,3.17,z,2.11,.061,2.03,B)
            for i in range(9):
                xx=q*(2.57+i*2.99);zz=z+side*.69
                b.box(xx,.3,zz,.126,1.39,.141,K)
                for dy in (.47,1.42,1.59):b.box(xx+q*1.49,dy,zz,3,.046,.058,K)
                for j in range(1,15):b.box(xx+q*j*.198,.39,zz,.031,1.18,.035,K)
        for k in range(20):
            pos=(k-9.5)*2.54;zz=1751+side*76.94
            if k in (9,10):continue
            b.box(pos-1.27,.3,zz,.087,1.07,.083,K)
            b.box(pos-1.27,.3,zz,.27,.091,.39,B)
            for dy in (.43,1.23):b.box(pos,dy,zz,2.54,.039,.039,K)
            for a in [-1,1]:
                tube(b,[(pos+a*q,p,zz) for q,p in [(1.26,.83),(.58,.83),(.58,1.23),(.58,.65),(.98,.65),(.98,.91),(.84,.91)]],.021,K,5,axis=(0,0,1))
            b.sphere(pos,.83,zz,.097,B,5,9)
            b.box(pos,.82,zz,1.18,.038,.03,K)
        for x in [-1.31,1.31]:
            b.box(x,.31,1751+side*73,1.2,.19,1.34,P)
            b.box(x,.5,1751+side*73,.95,.078,1,K)
def slim(b,x,z,h,seed):
    rng=random.Random(seed)
    b.cyl(x,.3,z,.182,.08,h*.88,'mat_sq_bark',7)
    for j in range(14):
        t=j/14;sz=1.13*(1-.43*t)
        t1=t*13+seed
        dx=cos(t1)*(.91-.8*t);dz=sin(t1)*(.91-.8*t)
        # Crossed irregular sprays buried into the interior, no solid crown hull.
        for k in range(5):
            th=t1+1.26*k;tx=x+dx*.66;tz=z+dz*.66
            u=.69*sz*cos(th);v=.69*sz*sin(th);sh=.30+h*(.29+.596*t)+rng.random()*.58
            for sign in [-1,1]:
                b._add_face([(tx,sh,tz),(tx-v*sign,sh-.16,tz+u*sign),(tx+u-v*sign,sh+1.42,tz+v+u*sign),(tx+u,sh+1.62,tz+v)],'mat_sq_foliage_cedar',[.55,.76,.94,.89],[(.5,0),(.5+.5*sign,0),(.5+.5*sign,1),(.5,1)])
    b.cedar_tree(x,.31,z,h,2.67,891+seed)
def barrier(b):
    # Individual removable brass panels on paired castors. The dark forecourt
    # slab at the Great Hall runs at Y_ROAD, below the stair nosings.
    from sq_core import Y_ROAD
    metal='mat_sq_door_brass';rubber='mat_sq_zy_arrow_dark'
    x=-244.05
    def wheel(xx,y,zz):
        # Section in the XY plane swept around the axle parallel to Z.
        def rim(r0,r1,z0,z1,mat):
            for i in range(14):
                def p(k,r,z):return (xx+r*cos(tau*k/14),y+r*sin(tau*k/14),zz+z)
                b._add_face([p(i,r0,z0),p(i+1,r0,z0),p(i+1,r1,z1),p(i,r1,z1)],mat)
        rim(.081,.081,-.025,.025,rubber)
        rim(.052,.076,-.034,-.034,rubber)
        rim(.076,.081,-.034,-.025,rubber)
        rim(.081,.076,.025,.034,rubber)
        rim(.076,.052,.034,.034,rubber)
        rim(.006,.052,-.034,-.034,Y);rim(.052,.006,.034,.034,Y)
        for sign in (-1,1):
            b.box(xx-.014,y-.012,zz+sign*.045,.04,.103,.017,Y)
            b.sphere(xx,y,zz+sign*.055,.016,K,4,7)
        b.cyl(xx-.014,y+.089,zz,.029,.029,.051,Y,segs=8)
    for side in (-1,1):
        for j in range(12):
            z=1402+side*(3.65+j*2.93)
            for u in (-1,1):
                foot=z+u*1.188
                b.box(x,Y_ROAD+.214,foot,.669,.058,.12,K)
                for v in (-1,1):
                    wheel(x+v*.253,Y_ROAD+.081,foot)
                    tube(b,[(x+v*.282,.419,foot),(x+v*.239,.463,foot),(x,.68,foot)],.021,metal,6,axis=(0,0,1))
                b.box(x,.42,foot,.07,.23,.08,metal)
                zz=z+u*1.394
                b.box(x,.47,zz,.069,.982,.078,metal)
                b.box(x,1.43,zz,.092,.057,.095,K)
                b.sphere(x,1.502,zz,.048,metal,6,9)
                for d in (.646,1.17):b.box(x,d,zz+u*.045,.083,.066,.055,Y)
            for y in (.465,.573,1.234,1.398):
                b.box(x,y,z,.062,.044,2.83,metal)
            for k in range(-6,7):
                zz=z+k*.202
                b.box(x,.51,zz,.026,.884,.026,metal)
                b.sphere(x,1.331,zz,.047,metal,5,8)
            # Rear grip clears the adjacent unit, horizontal return at each end.
            grip=z+side*1.304
            tube(b,[(x,1.23,grip),(x-.151,1.23,grip),(x-.2,1.17,grip),(x-.2,.846,grip),(x-.151,.798,grip),(x,.798,grip)],.024,metal,8,axis=(0,0,1))
            b.cyl(x-.2,.91,grip,.029,.029,.205,K,segs=8)


