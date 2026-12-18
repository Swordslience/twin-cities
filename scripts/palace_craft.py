"""Profiled stonework and joinery mounts. Blender XYZ in metres, north = +Y.
The builder supplies its face writer so the same material UVs and split
normals are exported to the full-size and compressed models.
"""
from math import cos, sin, pi, atan2, hypot, sqrt
from mathutils import Vector


class PalaceCraft:
    def __init__(self, face, lathe, beam, stone, band, pavement):
        self.face, self.lathe, self.beam = face, lathe, beam
        self.stone, self.band, self.pave = stone, band, pavement
        self.mounts = []

    def mount(self, kind, x, y, z, angle=0, *args):
        # Y up in Three. A rotation of zero faces south (+Z).
        self.mounts.append([kind, *(round(v, 5) for v in (x, z, -y, angle, *args))])

    def course(self, x, y, z, w, d, h, profile, corner=.015, angle=0, tone=1.0):
        """Continuous chamfered outline; no stacked box lids or hidden coplanar caps."""
        c,s = cos(angle),sin(angle)
        prev = None
        for level, growth, brightness in profile:
            a, b = w/2+growth, d/2+growth
            r = min(corner, a*.48, b*.48)
            loop = [(x+u*c-v*s, y+u*s+v*c, z+level*h)
                    for u,v in ((-a+r,-b),(a-r,-b),(a,-b+r),(a,b-r),
                                (a-r,b),(-a+r,b),(-a,b-r),(-a,-b+r))]
            if prev:
                for j in range(8):
                    self.face([prev[j-1],prev[j],loop[j],loop[j-1]],self.stone,tone=tone*brightness)
            prev = loop
        self.face(loop,self.stone,tone=tone)

    def platform(self,x,y,z,w,d,h):
        # Plinth foot, lower fillets, convex lower moulding, recessed waist,
        # inverted moulding, projecting weathering cap. One continuous shell.
        three = h==2.71
        lo, hi = y-d/2, y+d/2
        join0 = three and lo in (-55,5)
        join1 = three and hi in (-55,5)
        k = min(1,h/1.6)
        path = [(0,.142,.59),(.052,.142,.77),(.059,.127,.93),(.073,.074,.90),
                (.098,.074,.81),(.106,.102,.99),(.132,.102,1),(.139,.047,.7),
                (.153,.033,.66),(.175,.027,.87),(.195,.015,1),(.222,-.017,1),
                (.245,-.064,.92),(.256,-.11,.71),(.266,-.111,.59),(.274,-.069,.94),
                (.29,-.069,1),(.296,-.16,.63),(.310,-.166,.70),(.683,-.166,.86),
                (.692,-.145,.57),(.696,-.073,.61),(.713,-.073,1),(.721,-.111,.76),
                (.742,-.098,.73),(.755,-.060,.82),(.778,-.008,.90),(.802,.018,.86),
                (.831,.029,.88),(.84,.009,.67),(.86,.009,.73),(.865,.091,.84),
                (.887,.091,.98),(.892,.04,.60),(.906,.04,.71),(.92,.13,.75),
                (.946,.13,1),(.953,.099,.78),(.962,.114,.88),(.993,.114,1),(1,.097,1)]
        prev=None
        for t,g,b in path:
            r=g*k
            bot = lo if join0 else lo-r
            top = hi if join1 else hi+r
            a = w/2+r
            loop = [(x+u,v,z+t*h) for u,v in ((-a,bot),(a,bot),(a,top),(-a,top))]
            if prev:
                for i in range(4):
                    j=(i+1)%4
                    # The three adjoining rectangles of a terrace share the
                    # internal boundary. Only the two exposed shoulders close it.
                    if (i==0 and join0) or (i==2 and join1):
                        if w<90: continue
                        mid = (77-10*round(z/2.71))*.5
                        for q in (i,j):
                            p0,p1=prev[q],loop[q]
                            sign=1 if p0[0]>x else -1
                            a0=(x+sign*(mid+last),p0[1],p0[2])
                            a1=(x+sign*(mid+r),p1[1],p1[2])
                            self.face([p0,a0,a1,p1][::1 if q==i else -1],self.stone,tone=b)
                        continue
                    self.face([prev[i],prev[j],loop[j],loop[i]],
                              self.band if t==.683 else self.stone,tone=b)
            prev=loop
            last=r
        self.face(loop,self.pave,tone=.97)
        for i in range(4):
            if i==0 and join0 or i==2 and join1: continue
            span = w if i%2==0 else d
            pieces = max(1,round(span/(2.1*k)))
            for j in range(pieces):
                theta=i*pi/2
                off=span*((j+.5)/pieces-.5)
                r=(d if i%2==0 else w)/2
                # A repeat contains a lower and an inverted upper lotus course.
                self.mount("lotus",x+off*cos(theta)+r*sin(theta),y+off*sin(theta)-r*cos(theta),
                           z,theta,span/pieces,h,k)

    def pier(self,x,y,z,r):
        self.lathe(x,y,z,[(0,r*1.52),(.018,r*1.57),(.084,r*1.57),(.101,r*1.51),
            (.121,r*1.42),(.13,r*1.42),(.146,r*1.51),(.177,r*1.53),(.214,r*1.48),
            (.255,r*1.39),(.285,r*1.29),(.297,r*1.20),(.32,r*1.20),(.34,r*1.27),
            (.38,r*1.27),(.402,r*1.23),(.415,r*1.135)],self.stone,32)
        self.mount("drum",x,y,z,0,r)

    def stair(self,x,y,z,height,width,run,sign,rail,railing):
        n=max(2,round(height/.165))
        stride=run/n
        rise=height/n
        edge=width*.5
        for i in range(n):
            # Cross-section from the lower riser through the drip and tread.
            front=i*stride
            line=[(0,0),(0,rise-.048),(-.018,rise-.044),(-.026,rise-.036),
                  (-.026,rise-.016),(-.011,rise),(stride,rise)]
            # A few shallow knocks, restricted to the edge profile. Never
            # perturb the shared riser boundary or the walking surface.
            worn=i%4==1 and width>2
            at=width*.33*sin(i*31.77+x*4.23+y)
            notch=.005+.006*abs(cos(x+i*.73))
            stops=[(-edge,0),(edge,0)]
            if worn:
                stops[1:1]=[(at-.049,0),(at-.015,.54),(at,1),(at+.034,0)]
            last=None
            for j,(v,t) in enumerate(line):
                side=[(x+dx,y+sign*(front+v+(notch*f if j in (3,4) else 0)),
                       z+rise*i+t-(notch*f if j in (4,5) else 0)) for dx,f in stops]
                if last:
                    for k in range(1,len(side)):
                        tone=(.76,.57,.63,.86,1,.955)[j-1]
                        self.face([last[k-1],last[k],side[k],side[k-1]][::sign],self.pave,tone=tone)
                last=side
            # Full cross section, including the backs of nosings and plain
            # unrailed steps. No soffit hanging above a hollow triangle.
            for s in (-1,1):
                points=[(x+s*edge,y+sign*(front+v),z+rise*i+t) for v,t in line]
                points.append((x+s*edge,y+sign*(front+stride),z-.026))
                if i: points.append((x+s*edge,y+sign*front,z-.026))
                self.face(points[::-s*sign],self.stone,tone=.88)
        for v,h,facing in [(0,0,sign),(run,height,-sign)]:
            self.face([(x+j*edge,y+sign*v,z+k) for j,k in
                      ((-1,-.026),(1,-.026),(1,h),(-1,h))][::facing],self.stone)
        self.face([(x+j*edge,y+sign*v,z-.026) for j,v in
                  ((-1,0),(1,0),(1,run),(-1,run))][::-sign],self.stone)
        if not rail: return
        for s in (-1,1):
            xx=x+s*edge
            outer=sign*s
            # A sloping coping above masonry courses cut to the pitch.
            path=[(-.186,-.12),(-.186,.171),(-.168,.186),(.177,.186),
                  (.204,.165),(.204,-.10),(.188,-.12)]
            def section(v,h):
                return [(xx+s*u,y+sign*v,z+t+h) for u,t in path]
            low,high=section(-.06,0),section(run,height)
            for j in range(len(path)):
                self.face([low[j-1],low[j],high[j],high[j-1]][::outer],self.stone,tone=.92)
            self.face(low[::-outer],self.stone)
            self.face(high[::outer],self.stone)
            # Use the incline as a clipping plane on a staggered ashlar bond.
            up=height/(run+.06)
            def cut(t):return max(-.06,min(run,(t+.107)/up-.06))
            bottom=-.034
            for k in range(max(2,round(height/.455))):
                hi=(height-.107)*(k+1)/max(2,round(height/.455))
                lo=bottom
                div=[cut(lo)]
                a=cut(hi)+.48+(k%2)*.68
                while a<run-.14:
                    div.append(a)
                    a+=1.37
                div.append(run)
                for j,(l,r) in enumerate(zip(div,div[1:])):
                    poly=[(l,lo),(r,lo)]
                    if r>cut(hi)+.0001: poly.append((r,hi))
                    poly.append((max(l,cut(hi)),hi))
                    def wall(v,t,d):return (xx+s*d,y+sign*v,z+t)
                    # A recessed bevel catches grazing light without a decal.
                    cx=sum(q[0] for q in poly)/len(poly)
                    cy=sum(q[1] for q in poly)/len(poly)
                    seam=[wall(v,t,.176) for v,t in poly]
                    block=[wall(v+(cx-v)*.009,t+(cy-t)*.031,.185) for v,t in poly]
                    self.face(block[::outer],self.stone,tone=.78+.09*cos(j*34+k*76+x))
                    for ix in range(len(poly)):
                        self.face([seam[ix-1],seam[ix],block[ix],block[ix-1]][::outer],
                                  self.stone,tone=.53)
                bottom=hi
            tail=cut(-.034)
            self.face([(xx+s*u,y+sign*v,z+h) for u,v,h in
                     [(0,tail,-.034),(.176,tail,-.034),(.176,run,-.034),(0,run,-.034)]][::-outer],self.stone)
            self.face([(xx+s*u,y+sign*v,z+h) for u,v,h in
                     [(0,tail,-.034),(0,run,-.034),(0,run,height-.107)]][::-outer],self.stone)
            self.face([(xx+s*u,y+sign*run,z+h) for u,h in
                     [(0,-.034),(.176,-.034),(.176,height-.107),(0,height-.107)]][::-outer],self.stone)
            if not (abs(x)==5.8 and x*s<0):
                railing((xx,y,z),(xx,y+sign*run,z+height))
                # Curled terminal at the foot, nested against the first post.
                self.mount("cloudfoot",xx,y,z,pi if sign<0 else 0)

    def railing(self,a,b,spacing,h,posts):
        a,b=Vector(a),Vector(b)
        delta=b-a
        length=delta.length
        count=max(1,round(length/spacing))
        pitch=length/count
        yaw=atan2(delta.y,delta.x)
        slope=atan2(delta.z,hypot(delta.x,delta.y))
        for j in range(count+1):
            x,y,z=a.lerp(b,j/count)
            key=tuple(round(q,4) for q in (x,y,z,h))
            if key in posts: continue
            posts.add(key)
            self.course(x,y,z,.27,.27,h,[(0,0,.80),(.986,0,.98),(1,-.014,1)],.014)
            self.course(x,y,z+h,.32,.32,.113,[(0,-.027,.62),(.36,.009,.95),
                        (.78,.009,1),(1,-.015,1)],.016)
            self.lathe(x,y,z+h+.113,[(0,.117),(.032,.126),(.047,.14),(.279,.144),(.32,.129),(.35,.089),(.36,.033)],self.stone,12)
            self.mount('finial',x,y,z+h+.113,yaw)
        for j in range(count):
            m=a.lerp(b,(j+.5)/count)
            if abs(slope)>.01 and abs(m.x)<85:
                # Inclined carved panels; posts remain plumb.
                for side in (-1,1):
                    u=Vector((-sin(yaw)*side*.083,cos(yaw)*side*.083,0))
                    ends=[m+delta*t/count+u for t in (-.465,.465)]
                    self.face([p+Vector((0,0,v)) for p,v in
                              [(ends[0],.14),(ends[1],.14),(ends[1],.57),(ends[0],.57)]][::-side],self.band,tone=.86)
                    self.beam(*[p+Vector((0,0,.56)) for p in ends],.037,self.stone,n=6)
                for v in (.15,.562):
                    self.face([m+delta*t/count+Vector((-sin(yaw)*side*.083,cos(yaw)*side*.083,v))
                               for t,side in [(-.465,-1),(.465,-1),(.465,1),(-.465,1)]][::1 if v>.2 else -1],self.stone)
            if abs(slope)<.01:
                self.course(m.x,m.y,m.z+.15,pitch-.20,.149,.374,[(0,-.014,.69),(.04,0,.91),
                            (.96,0,.96),(1,-.014,1)],.015,yaw)
                self.course(m.x,m.y,m.z+.519,pitch-.19,.201,.076,[(0,-.018,.65),(.21,0,.91),
                            (.82,0,.97),(1,-.014,1)],.014,yaw)
                for k in (-.23,.23):
                    p=m+delta*k/count
                    self.lathe(*p[:2],p.z+.593,[(0,.08),(.045,.06),(.1,.064),(.14,.081)],self.stone,8)
                for s in (-1,1):
                    self.mount('relief',*m,yaw+(pi if s<0 else 0),pitch-.285)
        for dh,r,segments in ((.12,.084,8),(.78,.096,12)):
            v=Vector((0,0,dh*h))
            self.beam(a+v,b+v,r,self.stone,n=segments)
