"""Twin Cities R16D. World metres. Quarter x is outward, z runs along a facade."""
from math import pi,tau,sin,cos,sqrt
from sq_south import Quarter
from sq_craft import tube,rosette
import random
M='mat_sq_memorial_stone'
C='mat_sq_memorial_col'
G='mat_sq_monument_granite'
W='mat_sq_hanbaiyu'
R='mat_sq_daduhe_red'
B='mat_sq_bronze_trim'
T='mat_sq_memorial_roof'
H='mat_sq_gh_stone'
A='mat_sq_gh_marble_col'
S='mat_sq_d_sash'
V='mat_sq_glass_dark'
L='mat_sq_d_lamp'
U='mat_sq_d_curb'
def plate(f,x,y,z,w,h,kind,rev=False):
    pts=[(x,y-h/2,z+w/2),(x,y-h/2,z-w/2),(x,y+h/2,z-w/2),(x,y+h/2,z+w/2)]
    uv=[(0,0),(1,0),(1,1),(0,1)]
    f._add_face(pts,'mat_sq_'+kind,custom_uvs=[(1-u if rev else u,v) for u,v in uv])
def ramp(b,x,w,z1,z2,y1,y2,mat,depth=.2):
    # Sloping cap and closed edge returns
    pts=[(x-w/2,y1,z1),(x-w/2,y2,z2),(x+w/2,y2,z2),(x+w/2,y1,z1)]
    if z1>z2:pts.reverse()
    b._add_face(pts,mat)
    for i,p in enumerate(pts):
        q=pts[i-1]
        b._add_face([p,q,(q[0],q[1]-depth,q[2]),(p[0],p[1]-depth,p[2])],mat)
import sq_r16e as E
def steps(b,y,cz):
    for side in [-1,1]:
        def z(a):
            if a<53.1:return cz+side*a
            if a<56.5:return cz+side*(53.1+(a-53.1)*2.52/3.4)
            if a<57.82:return cz+side*(55.62+(a-56.5)*1.8/1.32)
            return cz+side*(57.42+(a-57.82)*.59)
        way='-Z' if side>0 else '+Z'
        b.stairs(0,y,z(62.12),36,8.6*.59,2.66,17,way,M)
        # The upper flight has a landing at +2.66, the lower flight fans out.
        b.box(0,y,z(57.16),36,2.66,1.804,M)
        for i in range(9):
            y1=y+2.66+(i+1)*1.37/9
            zz=z(56.5-i*3.4/9)
            b.box(0,y,zz-side*.14,27.8,y1-y,.281,M)
            b.box(0,y1-.035,zz,27.8,.035,.062,'mat_sq_stair_lip')
        for i in range(-10,11):
            b.box(i*1.63,y+2.656,z(57.16),1.622,.008,1.796,'mat_sq_stair_lip',skip_bottom=True)
        for sg in [-1,1]:
            for x,w in [(9.45,1.42),(17.86,1.25)]:
                ramp(b,x*sg,w,z(66.48),z(57.8),y+.241,y+2.79,W,.24)
                if x<12:
                    for j in range(6):
                        t=(j+.5)/6
                        zz=z(66.48-t*8.68)
                        # lotus medallions set on each inclined ribbon
                        for m in range(9):
                            pts=[]
                            for k in range(5):
                                a=m*tau/9+.24*sin(k*pi/4);r=.12+.43*sin(k*pi/8)
                                pts.append((sg*x+r*cos(a),y+.277+t*2.565+r*sin(a)*.296,zz-side*r*sin(a)*.59))
                            tube(b,pts,.038,W,4,axis=(0,1,0))
            ramp(b,sg*14.23,1,z(56.52),z(53.05),y+2.87,y+4.09,W,.34)
            b.balustrade((sg*18.5,y+.2,z(66.45)),(sg*18.5,y+2.73,z(57.82)),W,1.15,1.68)
            b.balustrade((sg*14.37,y+2.73,z(56.53)),(sg*14.37,y+4.07,z(52.4)),W,1.16,1.7)
            b.box(sg*16,y,z(54.84),4,2.66,2.53,M)
            b.balustrade((sg*18.5,y+2.66,z(57.83)),(sg*18.5,y+2.66,z(53.1)),W,1.15,1.64)
            # Two pairs of brushed steel rails, their intermediate runs are horizontal.
            for line in (1.31,1.76):
                x=sg*line; steel='mat_sq_f_satin'
                nodes=[(66.72,.00),(66.42,.00),(57.82,2.66),(56.5,2.66),(53.1,4.03),(52.66,4.03)]
                for lift,rad in ((.936,.034),(.477,.019)):
                    tube(b,[(x,y+t+lift,z(k)) for k,t in nodes],rad,steel,12)
                for run in [0,1]:
                    n=17 if not run else 9;start=66.42 if not run else 56.50
                    total=8.6 if not run else 3.4;rise=2.66 if not run else 1.37
                    ybase=y+(0 if not run else 2.66)
                    for i in ([0,3,6,10,13,16] if not run else [0,3,5,8]):
                        f=(i+.5)/n;zz=z(start-total*f);level=ybase+rise*(i+1)/n
                        b.cyl(x,level-.008,zz,.027,.027,.94-.5*rise/n,steel,segs=10)
                        b.cyl(x,level-.003,zz,.067,.059,.031,steel,segs=12)
                for a1,t in [(66.72,0),(57.16,2.66),(52.66,4.03)]:
                    b.cyl(x,y+t-.007,z(a1),.027,.027,.945,steel,segs=10)
                    b.cyl(x,y+t,z(a1),.068,.059,.033,steel,segs=12)
                    b.sphere(x,y+t+.936,z(a1),.034,steel,5,10)
def flat_eave(b,cz,y,w,h,upper):
    # Hollow upstand, silver returns, ceramic flutes and the scalloped underside.
    b.box(0,y-.33,cz,w-.93,.36,w-.93,M)
    b.box(0,y+.06,cz,w-.76,.12,w-.76,'mat_sq_plaza_curb')
    for k in range(4):
        f=Quarter(b,cz,k)
        r=w/2
        f.box(r-.20,y+.11,0,.4,h-.166,w,T)
        f.box(r-.18,y+h-.067,0,.41,.067,w,T)
        f.box(r-.228,y+.097,0,.27,.19,w-.165,T)
        count=round(w/.555)
        pitch=w/count
        for j in range(count):
            t=(j+.5-count/2)*pitch
            # tile face ridgeline and glaze bead
            f.box(r+.003,y+.047,t,.061,h-.131,.098,T)
            f.box(r+.074,y+.19,t,.048,h-.46,.046,T)
            # Cast glazed face with a raised filet, neck and narrow recessed field.
            for a in (-1,1):
                f.box(r+.028,y+.21,t+a*.105,.044,h-.47,.036,T)
            for a in (.22,h-.255):
                f.box(r+.046,y+a,t,.051,.042,.245,T)
            f.sphere(r+.082,y+h-.34,t,.059,T,3,6)
            # A projecting tile edge, with a dark ceramic return to the
            # pale backer. The fascia stops at the spring of each scallop.
            for m in range(6):
                def point(u):
                    return (r+.117-.044*abs(sin(pi*u)),y-.031+.164*sin(pi*u)**2,t+pitch*u)
                start,end=m/6,(m+1)/6
                if j==count-1 and m>=3:continue
                u,v=point(start),point(end)
                def segment(u,v):
                    up=(r+.016,y+.223,u[2]);vp=(r+.016,y+.223,v[2])
                    f._add_face([u,up,vp,v],T,[.83,1,1,.83])
                    f._add_face([u,v,(r-.103,v[1]+.02,v[2]),(r-.103,u[1]+.02,u[2])],T,[.55,.55,.22,.22])
                segment(u,v)
                if j==0 and m>=3:segment((u[0],u[1],u[2]-pitch),(v[0],v[1],v[2]-pitch))
            # Cylindrical glazing catches the changing sky along the crest.
            for m in range(7):
                def ridge(q):
                    th=pi*(q/7-.5)
                    return r+.006+.119*cos(th),t+.132*sin(th)
                a,z1=ridge(m);b1,z2=ridge(m+1)
                f._add_face([(a,y+.069,z1),(a,y+h-.085,z1),(b1,y+h-.085,z2),(b1,y+.069,z2)],T)
            f.sphere(r+.096,y+.067,t,.104,T,4,8)
            f.sphere(r+.182,y+.067,t,.047,T,4,8)
            # Ring around the glazed end disc.
            tube(f,[(r+.185,y+.068+.074*cos(n*pi/5),t+.074*sin(n*pi/5)) for n in range(11)],.0095,T,4)
            if j%2==0:f.box(r-.18,y+h-.06,t,.045,.06,.047,B)
            f.box(r-2.25,y-.359,t,4.08,.037,.034,M)
            if j%2==0 or (not upper and abs(t)<4):
                x,_,z=f.pt(r-.85,y,t)
                b.cyl(x,y-.407,z,.119,.118,.081,B,9,cap_bot=True)
                b.cyl(x,y-.417,z,.082,.082,.018,L,9,cap_bot=True)
        for j in range(1,6):
            f.box(r+.001,y+j*(h-.05)/6,0,.005,.006,w-.07,'mat_sq_d_joint')
        if not upper:
            for a in [-1,1]:
                for j in range(11):
                    f.box(r-.21,y+h-.04,a*(r-.36-.77*j),.402,.048+.26*(1-j/11)**2,.774,T)
def memorial(b,cz,deck,cols):
    b.box(0,deck,cz,79,20.7,79,M,ao_bot=.55,ao_top=.75)
    b.box(0,26.36,cz,74,5.28,74,M)
    for x,z in cols:
        b.box(x,deck+.78,z,1.77,.17,1.77,C)
        b.box(x,deck+16.47,z,1.66,3.39,1.66,C)
    for k in range(4):
        f=Quarter(b,cz,k);step=91.2/11
        for i in range(-3,4):
            t=i*step;w=7.07 if i==0 else 6.78
            door=abs(i)<=1 and k%2==1
            bottom=deck+.08 if door else deck+1.10
            f.box(39.57,bottom,t,.19,20.55-bottom,w,V)
            for m,frac in enumerate([-.5,-.32,-.158,.158,.32,.5]):
                f.box(39.74,bottom,t+w*frac,.21,20.6-bottom,.129 if m in (0,5) else .083,S)
            for j in range(8):
                f.box(39.73,deck+1.12+2.07*j,t,.195,.091,w,S)
            for sign in (-1,1):
                for frac in [.239,.41]:
                    for dy in (-1.52,1.52):
                        plate(f,39.68,14.77+dy,t+w*sign*frac,w*.14,2.95,'d_lace')
            if door:E.entrance(f,39.89,deck,t,5.26,5.15,'hall')
        for i in range(-5,6):
            t=i*step;sign=(not i and k%2)
            f.box(45.55,20.39,t,1.46,.83,step-.18,M)
            f.box(45.83,23.39,t,1.26,.98,step,M)
            f.box(45.43,21.2,t,.89,2.26,6.65 if sign else 4.96,C)
            f.box(45.95,21.29,t,.31,2.12,6.66 if sign else 4.3,'mat_sq_d_ivory')
            if sign:E.plaque(f)
            else: E.cameo(f,46.127,22.35,t,3.91,2.06)
            f.box(46.13,21.205,t,.17,.072,step-.63,C)
            f.box(46.15,20.27,t,.25,.103,step-.21,M)
            for a,yy,hh in [(46.304,20.8,.78),(46.482,23.92,.73)]:
                E.ribbon(f,a,yy,t,6.58,hh,sign)
            for off in (-.5,.5):
                if off==.5 and i!=5:continue
                z=t+step*off
                f.box(46.52,23.11,z,.45,1.04,.46,C)
                f.box(46.62,23.22,z,.39,.8,.34,C)
        for i in range(-4,5):
            t=8*i
            if not i:
                for j in (-1,0,1):E.cameo(f,37.058,28.36,1.943*j,1.921,2.22,True)
            else:E.cameo(f,37.058,28.36,t,4.19,2.27,True)
            f.box(37.017,30.25,t,.106,1.2,8,M)
            E.ribbon(f,37.094,30.78,t,6.63,.91)
        for j in range(10):
            t=-36+8*j
            f.box(37.19,26.4,t,.55,5.05,1.38,C)
            f.box(37.6,30.52,t,.43,.94,.43,C)
    flat_eave(b,cz,24.49,103.6,2.43,False)
    flat_eave(b,cz,31.48,81.8,2.42,True)

def end_windows(b,x,y,z,w,h,side):
    for j in (-1,1):
        b.box(x+j*(w*.5+.18),y-.15,z+side*.31,.42,h+.34,.69,H)
        b.box(x+j*w*.358,y-.51,z+side*.44,.45,.31,.57,H)
        b.box(x,y+(.5+j*.5)*h-.143,z+side*.365,w+1.15,.27,.78,'mat_sq_petals')
        b.box(x+j*(w*.5-.028),y,z+side*.252,.14,h,.21,S)
    for j in range(-2,3):
        b.box(x+w*j/6,y,z+side*.235,.136 if abs(j)==1 else .082,h,.167,S)
    for j in (.21,.76):
        b.box(x,y+j*h,z+side*.24,w,.107,.165,S)
    b.box(x,y-.24,z+side*.437,w+.96,.102,.87,H)
    for a in [-1,1]:
        b.box(x+a*(w*.5+.47),y-.14,z+side*.3,.23,h+.53,.46,H)
        b.box(x+a*(w*.5+.19),y+h+.07,z+side*.39,.58,.31,.79,H)
    b.box(x,y+h+.21,z+side*.43,w+1.37,.148,.82,H)
    for k in (-1,1): b.box(x+k*w*.244,y-.063,z+side*.4,.083,h+.14,.11,S)
def hall_end(b,side,gz,deck):
    import sq_craft as c
    Z=lambda p:gz+p*side
    b.box(-362,.3,Z(2.26),76,4.6,4.56,H)
    pitch=74/11
    for k in range(12):
        x=-399+k*pitch
        c.marble_column(b,x,deck,Z(3.41),19.8,.86,14)
        b.box(x,deck+19.77,Z(2.41),1.18,4.61,4.4,H)
        b.box(x,deck+20.31,Z(4.17),1.36,.25,1.19,'mat_sq_petals')
        if k==11:continue
        x+=pitch/2; w=4.23
        for i,(dy,height) in enumerate([(1.35,4.83),(7.58,4.81),(14.09,4.48)]):
            door=(i==0 and abs(k-5)<3)
            if door:dy,height=.056,5.97
            b.box(x,deck+dy,Z(.09),w,height,.22,V)
            end_windows(b,x,deck+dy,gz,w,height,side)
            if door:
                for a in (-1,1):
                    b.box(x+a*.104,deck+.11,Z(.4),.107,4.52,.17,c.BRASS)
                    b.box(x+a*.16,deck+1.2,Z(.53),.048,.71,.09,c.GOLD)
        b.box(x,deck+20.26,Z(.28),pitch-.58,3.52,.26,'mat_sq_carved_shadow')
        b.box(x,deck+20.39,Z(.48),pitch-1.1,2.98,.24,V)
        b.box(x,deck+20.16,Z(4.34),pitch,.87,.48,H)
        b.box(x,deck+20.94,Z(4.35),pitch,.155,.64,'mat_sq_petals')
    for dy,dh,reach in [(19.80,.69,4.7),(20.48,.18,4.82),(23.91,.78,4.71)]:
        b.box(-362,deck+dy,Z(reach*.5),76,dh,reach,H)
    for yy in [6.37,12.94,19.64]:
        b.box(-362,deck+yy,Z(.31),74.28,.173,.66,H)
    # Stepped limestone cornice, ribs and projecting tile ends
    for dy,reach,thick,mat in [(24.59,4.86,.37,H),(24.96,5.04,.41,c.GREEN),(25.37,5.71,.47,c.GREEN),(25.84,6.01,.14,c.TILE)]:
        b.box(-362,deck+dy,Z(reach/2),77.38,thick,reach,mat)
    for i in range(173):
        x=-362+(i-86)*.45
        b.box(x,deck+25.18,Z(5.46),.22,.61,.91,c.GREEN)
        tube(b,[(x,deck+25.984,Z(6.05)),(x,deck+27.44,Z(4.17))],.079,c.TILE,6)
    for i in range(11):
        b.cyl(-396+i*6.8,deck+27.24,Z(2.87),.058,.039,5.9,'mat_sq_steel',7)
    if side<0:
        b.box(-362,deck+20.17,Z(4.36),4,3.79,.48,H)
        b.quad_panel(-362,deck+22.08,Z(4.67),3.76,3.76,'-Z','mat_sq_gh_emblem')
    # Upper landing, a broad central flight and the flanking drives.
    for j in range(27):
        y=deck-(j+1)*4.6/27
        b.box(-362,.3,Z(4.54+(j+.5)*.247),41.3,max(.001,y+4.6/27-.3),.248,U)
    for a in (-1,1):
        x=-362+a*27.8
        b.box(x,.3,Z(9.01),12.67,.82,5.82,H)
        b.box(x,1.12,Z(9.02),12.81,.19,5.93,'mat_sq_petals')
        b.box(x,1.31,Z(9.02),12.07,.091,5.51,'mat_sq_lawn')
        for j in range(24):
            b.box(-362+a*(35+j*.92),.3,Z(3.84),.92,4.54*(23-j)/24+.01,6.61,H)
        for j in range(22):
            x0=-362+a*(34.53+j*1.015)
            x1=x0+a*1.015
            h0=4.92-j*.209
            b._add_face([(x0,h0,Z(.56)),(x0,h0,Z(7.12)),(x1,h0-.209,Z(7.12)),(x1,h0-.209,Z(.56))][::a*side],H)
        for dz in (1,6.79):
            tube(b,[(-362+a*34.65,5.24,Z(dz)),(-362+a*56.53,.71,Z(dz))],.166,'mat_sq_petals',6,axis=(0,1,0))
def hall_trees(b,side,cz):
    Z=lambda p:cz+side*(168+p)
    for a in (-1,1):
        x=-362+a*27.8
        b.cedar_tree(x,1.38,Z(8.8),h=11.4,r=4.25,seed=517+a*5)
        for j in range(6): shrub(b,x-4.85+j*1.94,1.38,Z(10.53),1.09,1.34,72+j)
        for m in range(3):
            px=-362+a*(60+m*4.25)
            b.cedar_tree(px,.3,Z(9.5+m%2*2.5),h=12+m*.94,r=4.2,seed=526+m)
def shrub(b,x,y,z,r,h,seed,slender=False):
    rng=random.Random(seed)
    a='mat_sq_hedge'
    # Structured crown with irregular radial sections and no billboard silhouette.
    n=13 if slender else 10
    previous=None
    for j in range(10):
        f=j/9
        rr=r*(max(.022,1-f**1.6)**.67 if slender else max(.025,1-(f-.38)**2*2.52)**.48)
        row=[]
        for k in range(n):
            t=k/n*tau+.12*j
            rad=rr*rng.uniform(.83,1.1)
            row.append((x+rad*cos(t),y+h*(f+.016*rng.uniform(-1,1)),z+rad*sin(t)))
        if previous:
            for k in range(n):
                tint=.47 if slender else .79
                b._add_face([previous[k-1],row[k-1],row[k],previous[k]],a,[.58+f*.36]*4,tone=(tint,tint,.74*tint))
        previous=row
    b._add_face(row[::-1],a)
def grounds(b,cz):
    for sign in [-1,1]:
        for sx in [-1,1]:
            x=lambda v:sx*v
            z=lambda v:cz+v*sign
            b.box(x(36.8),.3,z(57.4),32.65,.25,7.28,U)
            b.box(x(36.8),.53,z(57.4),32.35,.11,6.97,'mat_sq_lawn')
            for j in range(4):
                tx=x(23.9+j*8.14)
                E.slim(b,tx,z(56.87),10.3+j%2,273+j)
                
            for j in range(31):
                pos=x(21.61+j*1.004)
                for k in range(7):
                    a=2.4*k+j;u=pos+.57*cos(a);v=z(59.64+.42*sin(a));yy=.62
                    b._add_face([(u-.65,yy,v-.27),(u+.65,yy,v+.27),(u+.61,yy+1.41+.18*sin(j),v+.39),(u-.69,yy+1.39+.19*cos(j),v-.32)],'mat_sq_foliage_cedar',[.65,.67,.87,.92],[(0,0),(1,0),(1,1),(0,1)])
            for j in range(6):
                b.cedar_tree(x(53.75+j%3*4.91),.32,z(35.+j*5.6),h=13+j%4,r=4.7,seed=793+j)
            for j in range(2):
                b.cedar_tree(x(50.22+j*5.1),.31,z(82.),h=11.+j*2,r=3.87,seed=836+j)
            b.box(x(56.4),.31,z(84.8),18.2,.7,2.37,'mat_sq_hedge')
            b.magnolia_lamp(x(52),.32,z(89),13.2)
        if sign==-1:
            for sx in [-1,1]:
                for j in range(7):
                    b.box(sx*(57.7+3.4*j),1.35,1671.41,2.83,2.45,.16,V)
                    b.box(sx*(57.7+3.4*j),2.86,1671.24,2.98,.085,.16,S)
                b.box(sx*68,4.45,1679,26.68,.14,15.61,U)
                for j in range(8):
                    shrub(b,sx*(56.9+3.15*j),.31,1669.46,1.5,1.77,397+j)

def subway_floor(b,cx,y,z,w,h,d,m,**kw):
    # Exact rectangular subtraction on both apron and sub-grade. No depth-only overlays.
    rect=[(cx-w/2,cx+w/2,z-d/2,z+d/2)]
    for a,c in ((96,1192),(282,1196),(148,1936)):
        for side in (-1,1):
            x=side*a
            out=[]
            for l,r,p,q in rect:
                if x+8.43<l or x-9>r or c-3.25>q or c+3.25<p:
                    out.append((l,r,p,q));continue
                out.extend([(l,x-9,p,q),(x+8.43,r,p,q),(x-9,x+8.43,p,c-3.25),(x-9,x+8.43,c+3.25,q)])
            rect=out
    for l,r,p,q in rect:
        b.box((r+l)/2,y,(p+q)/2,r-l,h,q-p,m,**kw)
def subway(b,x,z):
    # Two runs, level landing and the first return, using the existing exit axis.
    steel='mat_sq_steel'
    wall='mat_sq_subway_wall'
    for a in [-1,1]:
        y0=-4.41
        if a<0:
            b.box(x-.27,y0,z+a*3.28,17.54,4.75,.23,wall)
        else:
            b.box(x-2.48,y0,z+3.28,13.16,4.75,.23,wall)
            b.box(x+6.24,-1.18,z+3.28,4.45,1.51,.23,wall)
        for j in range(3):
            b.box(x+.18,.34+j*.34,z+a*3.59,17.52,.014,.51,U)
        for i in range(9):
            px=x-8.61+i*1.7
            if i in (0,8):continue
            b.box(px,1.84,z+a*3.21,.065,2.18,.062,steel)
        for u in [0,2.94]:
            if not u and a>0:continue
            zz=z+a*u
            for dy in [.58,.99]:
                tube(b,[(x+d,.3+dy+y,zz) for d,y in [(-9.3,0),(-9,0),(-3.4,-2.26),(-1.77,-2.26),(3.83,-4.52),(6.15,-4.52)]],.044,steel,7,axis=(0,0,1))
            for i in range(2):
                for j in range(5):
                    b.cyl(x-8.9+7.23*i+j*1.36,.21-2.26*i-.55*j,zz,.045,.045,1.07,steel,8)
    b.box(x+8.49,-4.41,z,.31,4.79,6.65,U)
    b.box(x+5.97,-4.45,z,4.53,.23,6.59,U)
    # The east wall continues into a short return behind the apron.
    for off in [4.09,8.43]:
        b.box(x+off,-4.45,z+5.56,.19,3.35,4.86,U)
    b.box(x+6.26,-4.45,z+5.55,4.33,.23,4.81,U)
    b.box(x+6.26,-4.45,z+7.92,4.29,3.25,.18,U,ao_top=.38)
    b.box(x+6.26,-1.24,z+4.98,4.33,.171,6.14,C)
    b.box(x+8.28,-4.24,z,.123,.32,6.47,B)
    b.box(x+8.27,-2.86,z,.127,.17,6.47,'mat_sq_subway_blue')
    for a in (-1,1):
        b.box(x+8.235,-3.42,z+1.21*a,.08,1.83,.069,C)
        b.box(x+8.27,-1.46,z+a*1.66,.17,.067,2.91,L)
        b.box(x+6,-1.26,z+4.81+a*1.68,2.59,.089,.25,L)
        for j in range(12):
            b.box(x-8.55+j*1.37,.26,z+3.13*a,.033,1.373,.05,U)
        for j in range(5):
            b.box(x-3+j*2.09,-.69-.73*j,z+3.15*a,.34,.14,.13,L)
    b.box(x-2.586,-2.13,z,1.665,.17,6.4,U)
    for i in range(2):
        for j in range(14):
            px=x-9+7.23*i+j*.4;yy=.3-2.26*(i+(j+1)/14)
            b.box(px+.2,yy-.193,z,.406,.192,6.49,U,ao_top=.93-.28*i-.017*j)
            b.box(px+.356,yy-.041,z,.084,.046,6.4,'mat_sq_stair_lip')
    for j in range(6):
        b.box(x-9.09-.064*j,.295,z,.031,.015,6.47,B)
    for j in range(7):
        b.box(x-4.4+2*j,4.011,z,.092,.087,7.39,steel)
        for a in [-1,1]:
            b.box(x-4.4+2*j,4.054,z+a*2.62,.21,.056,.78,L)
def monument_cap(b,cz,cap):
    # Tall recessed pendant courses. Use a shallow ogee sweep under the stone crown.
    for j,(d,h,dd,hh) in enumerate([(0,0,.007,1.59),(.007,1.59,.08,1.68),(.08,1.68,.14,1.88),(.14,1.88,.26,2.1),(.26,2.1,.47,2.32),(.47,2.32,.72,2.47),(.72,2.47,.86,2.54)]):
        b.taper_box(0,cap+h,cz,7.48+d*2,4.72+d*2,7.48+dd*2,4.72+dd*2,hh-h,G)
    for k in range(4):
        f=Quarter(b,cz,k)
        x=3.75 if k%2==0 else 2.37
        span=4.68 if k%2==0 else 7.43
        n=10 if k%2==0 else 16
        pitch=span/n
        for j in range(n):
            t=(j+.5-n*.5)*pitch
            f.box(x+.014,cap+.58,t,.138,1.012,pitch-.037,G)
            f.box(x+.032,cap+1.35,t,.197,.282,pitch-.066,G)
            for dy in [.063,.347]:
                pts=[(x+.082,cap+dy+.091*(1+cos(i*pi/4)),t+(i-4)*pitch/8) for i in range(9)]
                tube(f,pts,.044,G,6)
            f.sphere(x+.084,cap+.33,t,.075,G,4,8)
        for j in range(n+3):
            w=(span+1.8)/(n+3)
            f.box(x+.34,cap+2.54,(j-(n+2)*.5)*w,1.098,.481,w-.013,G)
        for q in (-1,1):
            f.box(x+.086,cap+1.145,q*span*.484,.164,.398,.133,G)
        for i in range(n*2):
            f.box(x+.822,cap+2.593,(i+.5-n)*(span+1.74)/(n*2),.085,.36,.083,G)
    b.box(0,cap+2.981,cz,9.37,.104,6.58,G)
    # Curved hips and projecting cloud scrolls at both ends of the ridge.
    profile=[(4.45,3.05,3.085),(3.78,2.29,3.252),(3.06,1.42,3.53),(2.25,.71,3.92),(1.60,.24,4.43)]
    for (w,d,h),(w1,d1,h1) in zip(profile,profile[1:]):
        b.taper_box(0,cap+h,cz,w*2,d*2,w1*2,d1*2,h1-h,G)
    b.box(0,cap+4.36,cz,3.49,.326,.64,G)
    for a in [-1,1]:
        for c in [-1,1]:
            tube(b,[(a*w,cap+h+.041,cz+c*d) for w,d,h in profile],.152,G,9,axis=(0,1,0))
            for dx,y,z,r in [(1.58,4.663,.18,.331),(3.89,3.335,2.57,.211)]:
                path=[]
                for j in range(38):
                    u=j/37;ang=pi*(.24+2.27*u)
                    path.append((a*(dx+(1-.7*u)*r*cos(ang)),cap+y+(1-.7*u)*r*sin(ang),cz+c*z))
                tube(b,path,.115,G,8,axis=(0,0,1))
        b.sphere(a*1.58,cap+4.790,cz,.35,G,8,12)
        b.cyl(a*1.58,cap+4.5,cz,.326,.3,.34,G,10)
def wreath(b,cz,y):
    # Field follows the batter of the shaft. Raised star, folds and evergreen sprays.
    for k in [0,2]:
        f=Quarter(b,cz,k)
        def X(v):return 3.846-.02791*v
        def line(pts,r):tube(f,[(X(v)+.067,y+v,z) for z,v in pts],r,G,6)
        for i in range(10):
            a=pi*.5+tau*i/10;b1=a+pi/5
            pt=lambda t,r:(X(.51+r*sin(t))+.05,y+.51+r*sin(t),r*cos(t))
            f._add_face([(X(.51)+.21,y+.51,0),pt(b1,.27 if i%2==0 else .56),pt(a,.56 if i%2==0 else .27)],G)
        for a in [-1,1]:
            for j in range(3):
                zz=.83+j*.189
                line([(a*.1,-1.13+j*.12),(a*zz,-.83+j*.12),(a*zz,1.06+j*.067),(a*(zz+.32),1.27+j*.053)],.048)
            line([(a*.007,-1.41),(a*.32,-1.21),(a*.51,-.63),(a*.51,.16)],.043)
            for j in range(8):
                t=j/8;z=a*.49*sin(t*1.63);v=-1.39+t*1.49
                line([(z,v),(z+.21*a,v+.21)],.047)
                line([(z,v),(z-.16*a,v+.21)],.044)
def park(b):
    import sq_craft as c
    rng=random.Random(5004)
    for a in [-1,1]:
        for z,span in [(2080,19.6),(1922,26.6),(1968,24)]:
            center=a*(span*.5+11)
            b.box(center,.3,z,span,.258,4.04,'mat_sq_stair_lip')
            b.box(center,.555,z,span-.42,.121,3.63,'mat_sq_lawn')
            b.box(center,.62,z+1.07,span-.59,.264,.65,'mat_sq_hedge')
            for i in ():
                shrub(b,a*(11.94+i*1.73),.648,z,.96,.83+.34*rng.random(),i+233)
            for j in range(int(span*3.8)):
                b.sphere(center+rng.uniform(-.46,.46)*span,.79+rng.random()*.14,z+1.07,.097,'mat_sq_flower_red' if j%3 else 'mat_sq_flower_gold',3,5)
            c.rail(b,center,.3,z+2.44,span+1,False)
            b.magnolia_lamp(a*(span+13),.32,z+1.69,10.45)
            for j in range(2):
                winter(b,a*(span+18+j*6),z+.47,7.9+2*j,351+j)
        for j in range(5):
            winter(b,a*(38+j%2*4.32),2041+j*8,8.6+j%3,758+j)
        # Return walls and clock inset on the retained red-brick station building
        for j in range(12):
            x=133.5+j*6.3
            for yy in (2.06,7.79):
                b.box(x,yy,2022+a*21.08,2.67,3.81,.21,V)
                b.box(x,yy-.14,2022+a*21.19,3.12,.22,.58,M)
                b.box(x,yy,2022+a*21.24,.134,3.87,.128,C)
        for j in range(6):
            z=2006+6.24*j
            for yy in (2.06,7.79):
                b.box(129.95,yy,z,.13,3.81,2.79,V)
                b.box(129.87,yy-.12,z,.51,.22,3.32,C)
    # Distant garden boundary and layered tree line behind the red brick auxiliary.
    for x,z,ww,dd in [(183,2052,161,1.4),(222,2013,1.2,78),(167,1980,97,1.22)]:
        b.box(x,.23,z,ww,2.55,dd,'mat_sq_zy_brick')
        b.box(x,2.78,z,ww+.44,.26,dd+.44,'mat_sq_zy_grey_tile')
    for i in range(34):
        x=92+i*4.1;z=2058+rng.random()*8
        b.cedar_tree(x,.3,z,10+8*rng.random(),3.3+rng.random(),920+i)
    for i in range(19):
        x=107+i*5.9;z=1978-rng.random()*3
        b.cedar_tree(x,.3,z,7.2+rng.random()*6,2.71+rng.random(),832+i)
    for i in range(12):
        E.slim(b,112+rng.random()*8,1988+5.7*i,9+5*rng.random(),109+i)
    b.flush('SQ_Zhengyang_Planting')
def winter(b,x,z,h,seed):
    E.slim(b,x,z,1.32*h,seed)
