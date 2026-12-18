"""R16A. Detail in metres. Profiles are local to the surveyed structural faces."""
import math
import os
import random
from math import sin, cos, pi, tau
from mathutils import Vector

STONE = 'mat_sq_gh_stone'
PALE = 'mat_sq_nm_col'
GOLD = 'mat_sq_gold_metal'
BRASS = 'mat_sq_door_brass'
SASH = 'mat_sq_bronze_trim'
GREEN = 'mat_sq_gh_glaze_green'
TILE = 'mat_sq_gh_glaze_yellow'
SHADE = 'mat_sq_carved_shadow'
CARVE = 'mat_sq_carving'
RED = 'mat_sq_nm_crest_red'
WHITE = 'mat_sq_hanbaiyu'


def tube(b, path, radius, mat, n=5, axis=(1, 0, 0)):
    """Tapering swept section. Use an axis transverse to the path."""
    path = list(map(Vector, path))
    prev = None
    u = Vector(axis)
    for j, p in enumerate(path):
        t = (path[min(j+1, len(path)-1)] - path[max(j-1, 0)]).normalized()
        if abs(t.dot(u)) > .998:
            u = t.orthogonal()
        v = t.cross(u).normalized()
        u = v.cross(t)
        r = radius[j] if isinstance(radius, (list, tuple)) else radius
        row = [p + (u*cos(tau*k/n) + v*sin(tau*k/n))*r for k in range(n)]
        if prev:
            for k in range(n):
                b._add_face([prev[k-1], prev[k], row[k], row[k-1]], mat, [.87, .87, .98, .98])
        prev = row


def belts(b, x, y, z, profile, mat, n=24):
    for (a, r), (h, s) in zip(profile, profile[1:]):
        b.cyl(x, y+a, z, r, s, h-a, mat, segs=n, ao_bot=.82, ao_top=.99,
              cap_top=False)


def frame(b, x, y, z, w, h, d, t, mat):
    for sign in (-1, 1):
        b.box(x, y+(h-t if sign > 0 else 0), z, d, t, w, mat)
        b.box(x, y+t, z+sign*(w-t)*.5, d, h-t*2, t, mat)


def panel(b, x, y, z, w, h, sign, mat=CARVE):
    """Raised relief, rebated joints, two carved fillets around the field."""
    b.box(x, y, z, .08, h, w, SHADE, ao_bot=.7)
    b.box(x+sign*.05, y+.09, z, .06, h-.18, w-.18, mat)
    frame(b, x+sign*.11, y-.09, z, w+.18, h+.18, .24, .12, STONE if sign>0 else PALE)
    frame(b, x+sign*.10, y+.085, z, w-.17, h-.17, .07, .036, mat)


def rosette(b, x, y, z, r, sign=1, mat=CARVE, n=12):
    """Refined shallow Chinese peony/lotus stone relief medallion (rounded sculpted petals, no spiky pinwheel)."""
    # Outer shallow carved floral ring (12 softly beveled overlapping petals)
    for k in range(n):
        a = tau * k / n
        def p(u, v, d):
            return (x + sign * d * r, y + r * (u * sin(a) + v * cos(a)), z + r * (u * cos(a) - v * sin(a)))
        ring = [
            p(.22, -.10, .022), p(.56, -.22, .038), p(.86, -.16, .048),
            p(.98, 0.0,  .040), p(.86,  .16, .048), p(.56,  .22, .038), p(.22, .10, .022),
        ]
        apex = p(.60, 0.0, .088)
        for i in range(len(ring)):
            b._add_face([ring[i - 1], ring[i], apex][::-sign], mat, [.84, .88, 1.0])
    # Inner concentric stamen collar + soft domed seedpod
    for k in range(n):
        a0, a1 = tau * k / n, tau * (k + 1) / n
        r0, r1 = r * .20, r * .33
        pts = [
            (x + sign * .045 * r, y + r0 * sin(a0), z + r0 * cos(a0)),
            (x + sign * .072 * r, y + r1 * sin(a0), z + r1 * cos(a0)),
            (x + sign * .072 * r, y + r1 * sin(a1), z + r1 * cos(a1)),
            (x + sign * .045 * r, y + r0 * sin(a1), z + r0 * cos(a1)),
        ]
        b._add_face(pts[::sign], mat, [.86, .98, .98, .86])
    b.sphere(x + sign * .042 * r, y, z, r * .19, mat, rings=4, segs=10)


def carved_frieze(b, x, y, z, w, h):
    from sq_r16d import plate, Quarter
    b.box(x,y,z,.22,h,w,'mat_sq_gh_stone')
    frame(b,x+.13,y,z,w,h,.22,.106,'mat_sq_gh_stone')
    for i in range(2):
        plate(Quarter(b,0,0),x+.159,y+h*.5,z+(i-.5)*(w-.32)*.5,(w-.32)*.5,h-.26,'d_frieze',i==1)

def marble_column(b, x, y, z, h, r, segs):
    foot = 'mat_sq_gh_col_base'
    marble = 'mat_sq_gh_stone' if segs==12 else 'mat_sq_gh_marble_col'
    n = 40 if segs==18 else 20
    b.box(x,y,z,r*2.55,.36,r*2.55,foot)
    b.taper_box(x,y+.36,z,r*2.51,r*2.51,r*2.34,r*2.34,.18,foot)
    belts(b,x,y,z,[(.54,1.17*r),(.65,1.17*r),(.76,1.095*r),(1.16,1.055*r),
                   (1.28,1.125*r),(1.43,1.12*r),(1.53,1.045*r),(1.97,1.04*r),(2.07,r)],foot,n)
    cap = y+h-2.98*r
    for j in range(4):
        t = j/4
        radius = lambda f: r*(1-.1*f+.026*sin(pi*f))
        b.cyl(x,y+2.07+(cap-y-2.07)*t,z,radius(t),radius(t+.25),(cap-y-2.07)*.25,
              marble,segs=n,ao_bot=.91 if j==0 else .975,ao_top=.98,cap_top=False)
    belts(b,x,cap,z,[(0,.90*r),(.14*r,.97*r),(.23*r,.92*r),(.48*r,.94*r),(.57*r,1.005*r),
                     (.7*r,.96*r),(1.97*r,1.07*r),(2.32*r,1.21*r),(2.44*r,1.29*r),
                     (2.54*r,1.26*r),(2.63*r,1.31*r)],'mat_sq_petals',n)
    lobes = 20 if segs==18 else 14
    for k in range(lobes):
        rows = []
        for dy, reach, breadth, ridge in [(.65,.95,.29,.045),(1.22,1.008,.45,.088),
                                            (2.03,1.096,.485,.126),(2.28,1.22,.37,.132),(2.42,1.27,.08,.07)]:
            row=[]
            for side in (-1,0,1):
                a = tau*(k+side*breadth)/lobes
                rr = (reach+(0 if side else ridge))*r
                row.append((x+rr*cos(a),cap+dy*r,z+rr*sin(a)))
            if rows:
                for i in (0,1):
                    b._add_face([rows[-1][i+1],rows[-1][i],row[i],row[i+1]],'mat_sq_petals',
                                [.78,.98,1,.83] if i else [.98,.78,.83,1])
            rows.append(row)
    b.taper_box(x,cap+2.63*r,z,r*2.46,r*2.46,r*2.66,r*2.66,.19*r,'mat_sq_petals')
    b.box(x,y+h-.16*r,z,r*2.7,.16*r,r*2.7,'mat_sq_petals')
    if segs==18:
        for dy,rr,rad in [(h-2.58,.96,.026)]:
            for k in range(20):
                points=[]
                for m in range(11):
                    t=m/10; a=tau*(k+t)/20
                    points.append((x+rr*r*cos(a),y+dy+sin(t*tau)*.088,z+rr*r*sin(a)))
                tube(b,points,rad,foot if dy<2 else 'mat_sq_petals',4,axis=(0,1,0))



def glazed_face(b,x,y,z,w,run,rise,sign,green=0,zone='hall'):
    """Half-round pans, exposed discs and the receding ribs below the drip."""
    pitch = .325 if zone!='wing' else .38
    n=round(w/pitch)
    tile = 'mat_sq_memorial_roof' if zone=='memorial' else TILE
    for i in range(n):
        pz=z+w*((i+.5)/n-.5)
        rr=.109 if zone!='wing' else .117
        t=.91+.084*(.5+.5*sin(i*37.412))
        a=[]; c=[]
        for k in range(6):
            u=k*pi/5
            a.append((x+sign*(.042+.055*sin(u)),y+.105*sin(u),pz+rr*cos(u)))
            c.append((x-sign*(run-.13*sin(u)),y+rise-.101+.096*sin(u),pz+rr*cos(u)))
        for k in range(5):
            b._add_face([a[k],a[k+1],c[k+1],c[k]][::sign],tile,[.81,t,t,.91])
        ring=[(x+sign*.115,y-.016+.122*sin(k*tau/10),pz+.122*cos(k*tau/10)) for k in range(10)]
        b._add_face(ring[::-sign],tile,[t]*10)
        if zone!='wing':
            b._add_face([(x+sign*.134,y-.016+.069*sin(k*tau/8),pz+.069*cos(k*tau/8)) for k in range(8)][::-sign],
                        'mat_sq_drip',[.94]*8)
    b.box(x-sign*.048,y-.18,z,.29,.20,w,'mat_sq_drip')
    if green:
        # Continuous stepped emerald-green glazed fascia moldings (matching 07_great_hall_front_2.jpg)
        b.box(x-sign*.26,y-.31,z,.42,.16,w,GREEN,ao_bot=.66)
        b.box(x-sign*(run*.52),y-green*.52,z,.52,.15,w,GREEN,ao_bot=.70)
        b.box(x-sign*(run*.94),y-green,z,.64,.20,w,GREEN,ao_bot=.64)
        # Dense stepped green-glazed Chinese lotus corbel brackets (tightened pitch 0.48m!)
        n=round(w/.48)
        for i in range(n):
            pz=z+w*((i+.5)/n-.5)
            for lo,hi,depth,span in [(.08,.48,.09,.19),(.46,.78,.16,.27),(.76,.97,.23,.36)]:
                qx=x-sign*(run*(1-lo)+.35-depth)
                qy=y-green*(1-lo)-.06
                b.taper_box(qx,qy,pz,.36,span,.38+run*(hi-lo)*1.55,span+.06,
                            green*(hi-lo),GREEN,ao_bot=.60,ao_top=.94)
            # Rounded jade-green glazed lotus petal boss nestled under upper drip shelf
            b.taper_box(x-sign*.36,y-.48,pz,.22,.22,.16,.14,.21,'mat_sq_leaf_tip',ao_bot=.72,ao_top=.95)


def sash(b, x, y, z, w, h, n, m, sign, trim=SASH):
    if x<0: trim='mat_sq_d_sash'
    frame(b,x+sign*.034,y-.085,z,w+.17,h+.17,.24,.09,trim)
    for k in range(1,n):
        b.box(x+sign*.025,y,z+w*(k/n-.5),.16,h,.105,trim)
    for k in range(1,m):
        b.box(x+sign*.018,y+h*k/m-.044,z,.14,.088,w,trim)


def portal(b,x,y,z,w):
    """Ceremonial gilt-bronze Great Hall east entrance portal with ornate Chinese fretwork transom (07_great_hall_front_2.jpg)."""
    h_tot = 5.85
    h_door = 3.55
    # Granite threshold step + deep shadowed interior vestibule backing (never bright blue glass!)
    b.box(x+.18, y, z, .72, .16, w+.48, 'mat_sq_stair_lip')
    b.box(x-.04, y+.14, z, .22, h_tot-.14, w+.10, 'mat_sq_zy_arrow_dark')
    # Monumental dark-bronze outer casing & antique gilt-bronze stepped architrave
    b.box(x+.10, y+.14, z, .34, h_tot-.14, w+.32, SASH, ao_bot=.72)
    frame(b, x+.26, y+.14, z, w+.24, h_tot-.14, .28, .22, BRASS)
    frame(b, x+.32, y+.30, z, w-.14, h_tot-.46, .14, .09, GOLD)
    # Flanking fluted bronze pilasters + stepped ceremonial bronze cornice lintel
    for side in (-1, 1):
        pz = z + side * (w * .5 + .14)
        b.box(x+.24, y+.14, pz, .38, h_tot-.14, .32, BRASS, ao_bot=.74)
        b.box(x+.28, y+h_tot-.44, pz, .46, .34, .44, GOLD)
    b.box(x+.24, y+h_tot-.06, z, .62, .26, w+.74, BRASS)
    b.box(x+.28, y+h_tot+.16, z, .48, .12, w+.52, GOLD)
    # Heavy horizontal transom beam separating doors from ornamental upper bronze lattice
    b.box(x+.28, y+h_door, z, .34, .24, w+.12, BRASS)
    b.box(x+.34, y+h_door+.06, z, .24, .09, w-.04, GOLD)
    # Four bronze-framed bays: wide central double ceremonial doors + two flanking sidelights
    u = (w - .32) * .25
    for k in range(4):
        zm = z + (k - 1.5) * u
        # Lower door leaf with dark smoked glass & solid sculpted bronze kickplate + decorative mid-rail
        b.box(x+.31,y+.20,zm,.057,h_door-.19,u-.08,'mat_sq_glass_dark')
        frame(b,x+.34,y+.17,zm,u-.015,h_door-.15,.19,.109,BRASS)
        b.box(x+.38,y+.17,zm,.161,.37,u-.072,BRASS)
        handle=zm+(.5*u-.22)*(-1 if k%2 else 1)
        b.box(x+.493,y+1.14,handle,.097,.94,.061,GOLD)
        for off in [1.19,2.04]:
            b.box(x+.475,y+off,handle,.19,.051,.059,BRASS)
        for off in [.52,2.96]:
            b.box(x+.45,y+off,zm-(.5*u-.08)*(-1 if k%2 else 1),.061,.203,.064,BRASS)
        frame(b,x+.438,y+.61,zm,u-.27,h_door-.94,.049,.026,BRASS)
        trans=y+h_door+.25
        b.box(x+.32,trans,zm,.06,1.41,u,'mat_sq_glass_dark')
        frame(b,x+.39,trans,zm,u,1.45,.18,.135,BRASS)
        for m in (-1,1):
            c=zm+m*.24*u
            frame(b,x+.38,y+5.34,c,u*.43,.41,.108,.053,BRASS)
    for a in [-1,1]:
        for j in range(9):
            frame(b,x+.455,y+.37+.574*j,z+a*(w*.5+.11),.38,.396,.091,.052,BRASS)



def steps(b, sign, y, z, width, height, count,origin=250,run=18):
    """Stone nosings and cheek coping, clear of first tread and top landing."""
    for i in range(count):
        x=sign*(origin+run*i/count)
        top=y+height*(i+1)/count
        b.box(x+sign*.06,top-.073,z,.182,.078,width+.025,'mat_sq_stair_lip')
    for d in (-1,1):
        pz=z+d*(width*.5+1.02)
        for i in range(count):
            x=sign*(origin+(i+.5)*run/count)
            top=height*(i+1)/count
            b.box(x,y,pz,run/count,top+.06,2.05,STONE if sign<0 else PALE,skip_bottom=True)
        a=sign*origin
        c=sign*(origin+run)
        for side in (-1,1):
            zz=pz+side*1.04
            b._add_face([(a,y,zz),(c,y+height,zz),(c,y+height+.42,zz),(a,y+.42,zz)][::sign*side],PALE)
        b._add_face([(a,y+.42,pz-1.04),(a,y+.42,pz+1.04),(c,y+height+.42,pz+1.04),
                     (c,y+height+.42,pz-1.04)][::sign], PALE)
def emblem(b, x, y, z, w):
    """Sample the archived standard plate as a relief. Preserve wheel, gate and ears."""
    import bpy
    import numpy as np
    source = os.path.join(os.environ.get('SQ_REFS', 'F:/3D素材/参考图/02_天安门广场'),
                          'sq_01_emblem', '02_vector_standard.png')
    tex = bpy.data.images.load(source, check_existing=True)
    tex.scale(1280,1390)
    tex.pack()
    material = bpy.data.materials.new('mat_sq_gh_emblem')
    material.use_nodes = True
    tree = material.node_tree
    img = tree.nodes.new('ShaderNodeTexImage')
    img.image = tex
    shader = tree.nodes.get("Principled BSDF")
    tree.links.new(img.outputs['Color'],shader.inputs['Base Color'])
    tree.links.new(img.outputs['Alpha'],shader.inputs['Alpha'])
    samples = np.empty(len(tex.pixels),np.float32)
    tex.pixels.foreach_get(samples)
    data = samples.reshape(139,10,128,10,4).mean(axis=(1,3))
    # tex.pixels starts at the lower edge. A continuous relief behind the lacquer.
    depth = .079*(data[:,:,1]**.55) + .044*data[:,:,0] + .026*data[:,:,3]
    # Raise each star centre while retaining the exact engraved outlines of the plate.
    v,u=np.mgrid[0:139,0:128]
    for cx,cy,r in [(63.5,104,13),(42.6,94,7),(84.4,94,7),(54.7,81.5,7),(72.3,81.5,7)]:
        depth+=np.maximum(0,1-np.hypot(u-cx,v-cy)/r)*.096*data[:,:,1]
    for i in range(2):
        depth = (.50*depth+.125*sum(np.roll(depth,d,a) for a in (0,1) for d in (-1,1)))
    def pt(i,j):
        u,v=i/127,j/138
        return (x+float(depth[j,i]), y+w*1.086*(v-.5), z+w*(.5-u)),(u,v)
    for j in range(138):
        for i in range(127):
            if data[j:j+2,i:i+2,3].max()<.01:
                continue
            pts,uvs=zip(pt(i,j),pt(i+1,j),pt(i+1,j+1),pt(i,j+1))
            b._add_face(pts,material.name,custom_uvs=uvs)
    # All stars are displaced from the same registered plate as their ground.


def star(b,x,y,z,r,sign,rotation=0,depth=.4):
    rim=[]
    for j in range(10):
        a=rotation+j*pi/5
        rr=r*(.382 if j%2 else 1.)
        rim.append((x+sign*(depth*.5 if j%2==0 else .026),y+rr*cos(a),z+sign*rr*sin(a)))
    for j in range(10):
        b._add_face([(x+sign*depth,y,z),rim[j-1],rim[j]],GOLD,[1,.92,.96])


def museum_crest(b,x,y,z):
    """Refined 10-flag sculpted crimson bank with graceful downward-draping gold tassels & wheat-star emblem (wiki_nat_museum_1.jpg)."""
    for s in (-1,1):
        def point(t,v):
            q=t*5.0
            u=q%1.0
            # Lush, broad sculptural crimson cloth folds (5 distinct overlapping flag swags per side)
            fold=tau*(q*1.85+.18*(1-v)**2-.12*sin(v*pi))
            dip=sin(u*pi)**2
            xx=x-.96-.17*sin(fold)-.08*cos(fold*.5)-.13*dip*v+.42*max(0,1-5.5*t)
            yy=y-3.04+.035*sin(fold)+v*(5.82-.38*t-.42*dip+.14*cos(t*tau))+.28*sin(v*pi)*(1-t)*cos(fold*.5)
            zz=z+s*(2.65+14.15*t+v*v*(.82+.22*dip))
            return xx,yy,zz
        prev=[]
        for j in range(161):
            t=j/160
            row=[point(t,k/12) for k in range(13)]
            if j:
                for k in range(12):
                    light=.84+.14*cos((j/16+.28*(1-k/12)**2)*tau)
                    b._add_face([prev[k],row[k],row[k+1],prev[k+1]][::s],RED,
                                [light*.92,light*.92,light,light])
            prev=row
        # Rich golden braided borders along upper scalloped edge and lower hem (no harsh vertical spikes!)
        for v,r in [(1.0,.125),(.96,.058),(.032,.052)]:
            tube(b,[point(j/160,v) for j in range(161)],r,GOLD,6,axis=(0,1,0))
        # Five sloped golden spearhead staffs & graceful downward-draping gold braided cords/tassels (matching wiki_nat_museum_1.jpg!)
        for j in range(5):
            tj = (j + 0.25) / 5.0
            a = point(tj, 1.0)
            # Short clean outward-sloped spearhead finial (~35 deg outward, tucked naturally along the crest line)
            tip = (a[0] - .06, a[1] + .24, a[2] + s * .56)
            tube(b, [(a[0] + .06, a[1] - 1.15, a[2] - s * .34), a, tip], [.085, .115, .045], GOLD, 7)
            # Sweeping golden swag cord draping gracefully DOWN across each crimson flag fold
            b_next = point(min(1.0, tj + 0.17), 0.96)
            mid_z = 0.5 * (a[2] + b_next[2])
            mid_y = min(a[1], b_next[1]) - 0.95
            tube(b, [
                (a[0] - .16, a[1] - .05, a[2]),
                (a[0] - .36, mid_y + .28, a[2] + (mid_z - a[2]) * .55),
                (a[0] - .42, mid_y, mid_z),
                (b_next[0] - .34, mid_y + .30, b_next[2] - (b_next[2] - mid_z) * .55),
                (b_next[0] - .16, b_next[1] - .05, b_next[2]),
            ], [.072, .088, .105, .088, .072], GOLD, 6)
            # Paired hanging vertical golden fringe tassels draping downward
            for off in (-.16, .16):
                tube(b, [
                    (a[0] - .18, a[1] - .10, a[2] + off),
                    (a[0] - .34, a[1] - .72, a[2] + off - s * .14),
                    (a[0] - .38, a[1] - 1.48, a[2] + off - s * .18),
                    (a[0] - .36, a[1] - 2.05, a[2] + off - s * .16),
                ], [.062, .078, .135, .085], GOLD, 6)
    def polar(angle,r,d):
        return (x-d,y+r*sin(angle),z+r*cos(angle))
    for i in range(80):
        a,c=i*tau/80,(i+1)*tau/80
        b._add_face([(x-.99,y,z),polar(a,2.52,.97),polar(c,2.52,.97)], RED)
        for (r,d),(rr,dd) in zip([(2.21,.85),(2.34,1.07),(3.16,1.14),(3.28,1.10)],
                                 [(2.34,1.07),(3.16,1.14),(3.28,.98),(3.26,.04)]):
            b._add_face([polar(a,r,d),polar(a,rr,dd),polar(c,rr,dd),polar(c,r,d)],GOLD,
                        [.74,.98,.92,.78])
    for s in (-1,1):
        for i in range(19):
            a=-pi/2+s*(i+.15)*pi/19
            for k in (-1,1):
                loop=[polar(a,2.73,1.14),polar(a+.072*s,2.69+k*.37,1.21),
                      polar(a+.18*s,2.72+k*.5,1.13),polar(a+.109*s,2.72+k*.12,1.19)]
                for j in range(4):
                    b._add_face([loop[j-1],loop[j],polar(a+.09*s,2.72+k*.23,1.38)],GOLD,[.76,.93,1])
    star(b,x-1.08,y,z,2.24,-1,depth=.62)


def museum_detail(b, x, y, z, span, pitch):
    """National Museum West Colonnade: 11 solid-backed relief floral-crest medallions, green coffer frieze & fluted square columns."""
    # Twin horizontal stone lintels spanning the 11 bays
    for h,d,w in [(19.82,.22,1.98),(20.58,.15,1.90),(23.30,.16,1.98),(23.46,.42,1.86)]:
        b.box(x+.78,y+h,z,w,d,span,PALE,ao_bot=.78)
    for i in range(11):
        mid=z+(i-5)*pitch
        cy=y+22.02
        # Solid beveled stone heraldic backing plaque behind each medallion (matching wiki_nat_museum_1.jpg, no hollow wire fork!)
        b.box(x-.04, cy-1.30, mid, .26, 2.60, 2.34, PALE, ao_bot=.80)
        b.box(x-.18, cy-1.18, mid, .14, 2.36, 2.08, SHADE, ao_bot=.74)
        frame(b, x-.23, cy-1.24, mid, 2.22, 2.48, .16, .12, 'mat_sq_badge')
        # Sculpted flanking wheat-wreath arcs + lush central relief rosette
        for side in (-1,1):
            path=[(x-.27,cy+dy,mid+side*dz) for dz,dy in
                  [(.06,-1.02),(.52,-.92),(.82,-.52),(.88,.48),(.74,.88),(.48,.96)]]
            tube(b,path,.10,'mat_sq_badge',7)
            for row in range(3):
                tube(b,[(x-.29,cy-.82+row*.48,mid+side*.12),
                        (x-.32,cy-.68+row*.48,mid+side*.46),
                        (x-.30,cy-.42+row*.48,mid+side*.72)],.078,'mat_sq_badge',6)
        rosette(b,x-.28,cy+.08,mid,.72,-1,'mat_sq_badge',12)
        b.box(x-.24,cy-1.08,mid,.22,2.14,.16,'mat_sq_badge')
        # Authentic olive-emerald ceramic coffer frieze band (five refined sunken squares per bay)
        for j in range(-2,3):
            pz=mid+j*1.55
            frame(b,x-.436,y+24.44,pz,1.39,1.45,.20,.095,'mat_sq_nm_frieze')
            frame(b,x-.482,y+24.63,pz,1.04,1.08,.085,.058,'mat_sq_badge')
            rosette(b,x-.495,y+25.16,pz,.36,-1,'mat_sq_badge',8)
    for i in range(12):
        pz=z+(i-5.5)*pitch
        # Refined vertical architectural flutes along the square columns (front & inner side channels)
        for sign in (-1,1):
            b.box(x-.375,y+1.52,pz+sign*.854,.145,21.75,.14,PALE)
            b.box(x-.384,y+1.56,pz+sign*.72,.044,21.65,.032,SHADE)
        # Clean stepped base plinth & triple-tiered geometric capital
        for offset,w,h,mat in [(.22,2.27,.13,PALE),(.35,2.12,.14,PALE),
                                (22.88,2.08,.15,PALE),(23.03,2.28,.17,PALE),
                                (23.78,2.52,.15,'mat_sq_badge'),(23.93,2.62,.20,PALE),
                                (24.13,2.70,.31,'mat_sq_badge')]:
            b.box(x+.60,y+offset,pz,w,h,w,mat)
        b.box(x+.68,y+24.44,pz,2.34,1.48,1.92,'mat_sq_nm_frieze')
        b.box(x+.68,y+25.61,pz,2.69,.33,2.25,'mat_sq_badge')
        b.box(x+7.72,y+23.54,pz,13.8,.59,.74,PALE)
        # The rear colonnade is structural too, including both terminal piers.
        back = x + 9.65
        b.box(back,y,pz,2.048,1.45,2.048,PALE,skip_bottom=True)
        b.box(back,y+1.45,pz,1.95,21.75,1.95,'mat_sq_nm_col',ao_bot=.86,ao_top=.96)
        b.box(back,y+23.20,pz,2.45,1.20,2.45,'mat_sq_nm_col',ao_bot=.84)
        for dy,sz,h in [(.22,2.27,.13),(.35,2.12,.14),(22.92,2.19,.28),(24.24,2.65,.22)]:
            b.box(back,y+dy,pz,sz,h,sz,PALE)
    for i in range(4):
        b.box(x+3.12+i*3.22,y+23.92,z,.21,.23,span,PALE)


def tower(b, x, y, z):
    for h,w,t in [(25.30,16.82,.16),(25.52,17.19,.26),(29.04,17.15,.24),
                  (29.33,17.6,.16),(30.43,17.18,.18),(30.74,17.62,.18),
                  (31.02,17.86,.18),(32.06,17.56,.16),(32.29,16.16,.12),
                  (33.3,15.73,.22),(33.67,14.44,.14)]:
        b.box(x,y+h,z,w+5.4,t,w,PALE)
    for i in range(-9,10):
        b.box(x-11.65,y+30.32,z+i*.907,.54,.58,.55,PALE,ao_bot=.65)
        b.box(x-11.17,y+29.49,z+i*.844,.24,.85,.59,PALE,ao_bot=.78)
    for s in (-1,1):
        for j in range(-12,13):
            b.box(x+j*.90,y+30.32,z+s*8.81,.55,.58,.54,PALE,ao_bot=.67)
    for j in (-1,0,1):
        rosette(b,x-11.49,y+27.02,z+j*2.08,.91,-1,PALE,12)


def bronze_roof(b,x,y,z):
    """gmp 2011 National Museum Fifth Facade: perimeter bronze louvers, coffered structural truss ribs,
    recessed louvered skylight courts & 20,000m2 ecological rooftop green strips (strict top <= y+3.30 = 42.80m!)."""
    mat='mat_sq_nm_bronze_roof'
    edge='mat_sq_roof_edge'
    # Perimeter architectural bronze sun-shading louvers & triple cornice edge
    for side in (-1,1):
        for i in range(-168,169):
            b.box(x+side*79.18,y+.26,z+i*.90,1.43,2.15,.108,mat,ao_bot=.4,rot_y=side*.24)
        for k in range(-85,86):
            b.box(x+k*.92,y+.26,z+side*152.76,.095,2.15,1.22,mat,ao_bot=.45)
        for k in range(-68,69):
            b.box(x+side*70.55,y-3,z+k*2.05,.21,3,.095,mat)
        for k in range(3):
            b.box(x+side*(79.93-k*.32),y+3.12-.4*k,z,.34,.093,306-1.2*k,edge)
            b.box(x,y+3.12-.4*k,z+side*(153.61-k*.32),159.76-k*1.2,.093,.34,edge)
    # Parallel standing seams, stopping at the skylight zone.
    for side in (-1,1):
        for i in range(18):
            b.box(x+side*(33.0+2.54*i),y+3.13,z,.073,.062,298.,mat,skip_bottom=True)
    # 5 Recessed Central Atrium Skylight Wells with deep bronze curbs & dense architectural sun-shading louver grids
    for k in range(-2,3):
        mid=z+k*48
        # Raised stepped bronze skylight curb collar (strict top y+3.28)
        for side in (-1,1):
            b.box(x, y+3.02, mid+side*15.4, 64.0, .25, 1.1, edge, skip_bottom=True)
            b.box(x+side*31.5, y+3.02, mid, 1.1, .25, 31.8, edge, skip_bottom=True)
        # Deep cross-hatched architectural bronze shading louvers over the recessed glass well
        for i in range(-15,16):
            b.box(x+i*2.02, y+3.14, mid, .18, .13, 30.2, mat)
        for i in range(-6,7):
            b.box(x, y+3.15, mid+2.4*i, 62.2, .12, .20, mat)
    for side in (-1,1):
        gx=x+side*53.5
        # North & South hidden bronze louvered rooftop HVAC screens (kept strictly <= y+3.27!)
        for end in (-1, 1):
            b.box(gx, y + 2.98, z + end * 134.0, 26.0, .29, 18.0, SASH, skip_bottom=True)
            for l in range(-4, 5):
                b.box(gx + l * 2.8, y + 3.22, z + end * 134.0, .24, .06, 17.6, edge)
def lantern(b,x,y,z,h):
    steel='mat_sq_steel'
    globe='mat_sq_lamp_globe'
    b.box(x,y,z,1.82,.27,1.82,WHITE)
    belts(b,x,y,z,[(.27,1),(.36,.98),(.48,.81),(.62,.72),(1.34,.62),(1.43,.72),
                  (1.58,.72),(1.76,.46),(1.86,.48),(2.15,.25)],WHITE,8)
    b.cyl(x,y+2.15,z,.246,.139,h-4.25,steel,segs=12)
    top=y+h-1.1
    belts(b,x,top,z,[(-1.1,.18),(-.95,.33),(-.84,.29),(-.65,.47),(-.55,.37),
                      (-.32,.26),(-.1,.31),(.1,.155),(.78,.073)],GOLD,10)
    for i in range(9):
        a=pi*i*.25
        d=0 if i==8 else (1.48 if i%2==0 else 1.015)
        height=.68 if not d else (-.20 if i%2==0 else .235)
        def p(t,v):
            return x+t*cos(a),top+v,z+t*sin(a)
        if d:
            tube(b,[p(d*t,height-.66*sin(pi*t)**.72-(height+.43)*(1-t)**2)
                    for t in (0,.24,.52,.76,.93,1)], [.094,.083,.071,.062,.063,.102],GOLD,5,
                 axis=(-sin(a),0,cos(a)))
        xx,yy,zz=p(d,height)
        b.cyl(xx,yy-.08,zz,.12,.266,.235,GOLD,segs=8)
        b.cyl(xx,yy+.155,zz,.266,.23,.06,'mat_sq_door_brass',segs=8)
        for j in range(6):
            def tip(delta,r,dy):
                u=tau*(j+delta)/6
                return xx+r*cos(u),yy+dy,zz+r*sin(u)
            b._add_face([tip(-.47,.21,.10),tip(0,.325,.355),tip(.47,.21,.10),tip(0,.15,.05)],GOLD)
        b.sphere(xx,yy+.46,zz,.365 if not d else .323,globe,rings=6,segs=10)


def evergreen(b,x,y,z,h,r,seed):
    """A tapered leader, irregular scaffold limbs and paired sprays on each lateral."""
    rng=random.Random(seed)
    pine=seed%4!=0 and seed<700
    broad=pine and seed%5!=1
    h*=rng.uniform(.92,1.035)
    r*=rng.uniform(1.23,1.68) if pine else rng.uniform(.71,.94)
    bark='mat_sq_bark'
    leaf='mat_sq_pine' if pine else 'mat_sq_foliage_cedar'
    lean=rng.uniform(-.4,.4)
    trunk=[(x+lean*t*t,y+h*t*(.929 if broad else 1),z+.09*sin(t*6)) for t in (0,.24,.56,.79,.97)]
    tube(b,trunk,[.237,.186,.116,.081,.031],bark,8)
    tiers=10 if pine else 9
    phase=rng.uniform(0,tau)
    for layer in range(tiers):
        f=layer/tiers
        t=(.20 if pine else .15)+(.78 if pine else .83)*f
        reach=r*((1-f)**.61 if pine else .74*(1-f**2)**.44)
        if broad:
            # Mature pines carry irregular, broad crowns on separated scaffold limbs.
            t=.346+.553*f
            reach=r*(.60+.38*sin(f*2.97)+.047*sin(layer*3.14+phase))
        count=rng.randint(5,8)
        for j in range(count):
            a=phase+j*tau/count+rng.uniform(-.28,.28)
            span=reach*rng.uniform(.69,1.17)
            sy=y+h*(t+rng.uniform(-.024,.024))
            tip=rng.uniform(-.72,.22)+f*.69 if pine else 1.72
            if broad:
                tip=.21+(.88-.72*f)*(.57+.44*cos(a+phase))+.34*sin(3*a+seed)
            def p(d,lift,off=0):
                return (x+lean*t*t+cos(a)*d-sin(a)*off,sy+lift,z+sin(a)*d+cos(a)*off)
            if layer<8 and j%2==0:
                tube(b,[p(0,0),p(span*.46,tip*.45+.087),p(span*.92,tip)],
                     [.068,.043,.019],bark,4,axis=(-sin(a),0,cos(a)))
            tint=rng.uniform(.85,1)
            tone=(tint*rng.uniform(.85,1.02),tint,tint*rng.uniform(.80,1.05))
            for card in range(3):
                start=span*(.025 if card==0 else .39)
                end=span*(1.11 if card else .77)
                w=max(.47,span*.27)*rng.uniform(.87,1.25)
                roll=rng.uniform(-.63,.63) if pine else rng.uniform(-1.22,1.22)
                base=tip*.38+(.01 if pine else .16)
                rise=tip+rng.uniform(-.07,.52) if pine else tip+.24
                if f>.75: rise*=.81
                if broad:
                    w*=.89
                    roll*=.66
                    rise+=.12*cos(a*4+seed)
                # Fold down the edges of each bough; leaf alphas meet on its central vein.
                lateral=(0,-.26,.26)[card]*span
                for side in (-1,1):
                    u=.5+.5*side
                    v=w*side
                    pts=[p(start,base),p(start,base+sin(roll)*v-.35,cos(roll)*v),
                         p(end,rise+sin(roll)*v-.19,cos(roll)*v+lateral),p(end+.19,rise,lateral)]
                    b._add_face(pts,leaf,[.71,.85,1,1],[(.5,0),(u,0),(u,1),(.5,1)],tone=tone)
        phase+=2.39996


def rail(b,x,y,z,length,along_z):
    """Continuous posts, two rails and a folded diamond lattice facing the road."""
    def p(d,dy):
        return (x,y+dy,z+d) if along_z else (x+d,y+dy,z)
    def bar(d,dy,w,h,t,mat):
        b.box(*p(d,dy),t if along_z else w,h,w if along_z else t,mat)
    for dy in (.135,.88,1.035):
        bar(0,dy,length,.049,.058,BRASS)
    bays=round(length/3.6)
    pitch=length/bays
    for j in range(bays+1):
        d=-length*.5+j*pitch
        bar(d,0,.14,1.165,.14,BRASS)
        bar(d,.02,.31,.115,.31,SASH)
        bar(d,1.155,.15,.064,.15,GOLD)
        if j==bays: break
        for i in range(8):
            a=d+i*pitch/8
            c=a+pitch/8
            if i: bar(a,.12,.034,.91,.04,BRASS)
            for l,m in ((.19,.605),(.605,.19)):
                b._add_face([p(a,l),p(c,m),p(c,m+.061),p(a,l+.061)],GOLD)