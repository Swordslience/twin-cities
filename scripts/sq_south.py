"""R16A south axis: monument stonework, memorial reliefs and Zhengyangmen architecture."""
import math
import os
from math import cos, sin, pi, tau
from sq_craft import tube, rosette, WHITE, CARVE, GOLD, PALE, SASH

GRANITE='mat_sq_monument_granite'
MOLD='mat_sq_stair_lip'
HEXI='mat_sq_zy_hexi'
CYAN='mat_sq_zy_cyan'
BLUE='mat_sq_zy_blue'
GREEN='mat_sq_zy_green_tile'
RED='mat_sq_zy_red_wood'
RAIL='mat_sq_zy_rail'

# Xinhua / Li Xin, 16–25 in the original series, ordered by wall, not camera left.
# Pixel bounds of the marble field. Full source photos remain inside the runtime GLB.
BOUNDS={
    'e1': (16, 55,60,940,409), 'e2': (17, 91,80,908,403),
    's1_left': (18, 65,88,932,555), 's2_center': (19, 81,83,915,536),
    's3_right': (20, 79,77,933,524), 'w2': (21, 19,45,966,394),
    'w1': (22, 36,43,958,381), 'n2_center': (23, 60,58,933,322),
    'n1_left': (24, 84,91,908,882), 'n3_right': (25, 144,118,866,819)
}


def relief(b,key,x,y,z,w,h,nx,nz):
    """Sculpture grid, full interior UVs, tangent detail. All distances in metres."""
    import bpy,numpy as np
    from pathlib import Path as P
    root=P(__file__).resolve().parents[1]/'data'
    base=root/'r16f'; out=base/('relief_'+key+'.jpg')
    model=key in ('e1','n2_center')
    if not model and not out.exists():
        im=bpy.data.images.load(str(base/(key+'-art.png')),check_existing=False)
        iw,ih=im.size
        im.scale(4096,int(round(4096*ih/iw)))
        im.file_format='JPEG';im.filepath_raw=str(out)
        bpy.context.scene.render.image_settings.quality=95
        im.save()
        bpy.data.images.remove(im)
    fp=root/'r16e'/('stone_'+key+'.png') if model else out
    src=bpy.data.images.load(str(fp),check_existing=True)
    iw,ih=src.size
    mat=bpy.data.materials.new('mat_sq_sculpt_'+key)
    mat.use_nodes=True
    node=mat.node_tree.nodes.new('ShaderNodeTexImage')
    node.image=src
    mat.node_tree.links.new(node.outputs['Color'],mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
    print('R16F relief',key,iw,ih,flush=True)
    # A square subject needs a square return. Keep the survey socket and external granite surround.
    if key in ('n1_left','n3_right'):w=1.965
    def box(dx,dy,fw,fh,depth,proj,material):
        b.box(x+nz*dx+nx*proj,y+dy-fh/2,z-nx*dx+nz*proj,fw if nz else depth,fh,depth if nz else fw,material)
    for k in (-1,1):
        for foff,thick,proj,material in [(0,.026,.001,'mat_sq_carved_shadow'),(.03,.032,.016,'mat_sq_monument_granite'),(.054,.014,.007,'mat_sq_d_curb')]:
            box(k*(w/2+foff),0,thick,h+2*foff,.046,proj,material)
            box(0,k*(h/2+foff),w+2*foff,thick,.046,proj,material)
        if key in ('n1_left','n3_right'):
            box(k*1.362,0,.623,1.889,.047,.001,'mat_sq_monument_granite')
    pix=np.empty(len(src.pixels),'f4')
    src.pixels.foreach_get(pix)
    # Multi-scale local means computed in UV space, no extra copy of the large image.
    field=pix.reshape(ih,iw,4)[:,:,1]
    if model:
        depth=.003+.139*np.load(root/'sq_reliefs'/(key+'.npy'),allow_pickle=False)
        a,c=depth.shape
        u,v=np.linspace(0,1,c),np.linspace(0,1,a)
        q0,q1={'n2_center':(.062,1.),'e1':(.058,.98)}[key]
        depth=np.stack([np.interp(q0+v*(q1-q0),v,s) for s in depth.T],axis=1)
        sample=field[np.ix_((v*(ih-1)).astype(int),(u*(iw-1)).astype(int))]
        depth+=.013*(sample-.52)
    else:
        rows=180 if key.startswith('n') else 80
        cols=round(rows*w/h)
        v=np.linspace(0,1,rows+1);u=np.linspace(0,1,cols+1)
        # area-sampled grid, smooth the broad volumes before applying the micro-normal
        a=np.add.reduceat(field,np.linspace(0,ih,rows+2,dtype=int)[:-1],axis=0)
        a=np.add.reduceat(a,np.linspace(0,iw,cols+2,dtype=int)[:-1],axis=1)
        a/=np.diff(np.linspace(0,ih,rows+2,dtype=int))[:,None]*np.diff(np.linspace(0,iw,cols+2,dtype=int))[None,:]
        a=np.clip((a-np.median(a))/max(a.std(),.035),-2.4,2.)
        smooth=a.copy()
        for _ in range(3):
            smooth[1:-1,1:-1]=(smooth[1:-1,1:-1]*4+smooth[:-2,1:-1]+smooth[2:,1:-1]+smooth[1:-1,2:]+smooth[1:-1,:-2])/8.
        depth=.063+.019*smooth+.0038*a
    del pix,field
    du=np.minimum(u,1-u)*w;dv=np.minimum(v,1-v)*h
    fade=np.clip(np.minimum(dv[:,None],du[None,:])/.068,0,1)
    depth=.002+(np.clip(depth,.002,.158)-.002)*fade*fade*(3-2*fade)
    prev=[]
    for j,t in enumerate(v):
        row=[]
        for i,q in enumerate(u):
            offset=(q-.5)*w
            d=depth[j,i]
            row.append(((x+nz*offset+nx*d,y+h*(t-.5),z-nx*offset+nz*d),(q,t)))
            if i and j:
                pts,uvs=zip(prev[i-1],prev[i],row[i],row[i-1])
                b._add_face(pts,mat.name,custom_uvs=uvs)
        prev=row


def coping(b,px,py,pz,h,mat,yaw):
    # Softened carved double shoulder and round stone bud.
    b.box(px,py+h+.163,pz,.305,.088,.305,mat,rot_y=yaw)
    b.cyl(px,py+h+.25,pz,.132,.102,.048,mat,8,cap_top=False)
    b.cyl(px,py+h+.298,pz,.109,.157,.069,mat,8,cap_top=False)
    b.cyl(px,py+h+.367,pz,.157,.102,.094,mat,8)
    b.cyl(px,py+h+.461,pz,.079,.02,.057,mat,8)


def lattice(b,x,y,z,w,h,yaw,mat):
    """Open stonework. A continuous rail encloses folded leaves with real voids."""
    a,c=sin(yaw),cos(yaw)
    def p(t,dy,d):
        return (x+c*t+a*d,y+dy,z-a*t+c*d)
    for sign in (-1,1):
        for q in (-1,1):
            # Paired turned scrolls, raised central rib and recessed edges.
            root=w*sign*.205
            for k in range(2):
                u=k*.5
                t=root+w*sign*.175*u
                end=root+w*sign*.175*(u+.5)
                low=h*.57+q*(.19 if k==0 else .091)
                high=h*.57+q*(.091 if k==0 else .0)
                tube(b,[p(t,low,0),p(end,high,0)],.049,mat,4,axis=(a,0,c))
        b.box(*p(sign*.393*w,.36,0),.085,h-.61,.12,mat,rot_y=yaw)
    b.box(x,y+.38,z,.135,h-.61,.158,mat,rot_y=yaw)


def nosing(b,x,y,z,width,run,rise,count,direction):
    along_z=direction[-1]=='Z'
    sign=1 if direction[0]=='+' else -1
    for i in range(count):
        a=sign*(run*(i/count-.5)+.053)
        xx=x+(0 if along_z else a)
        zz=z+(a if along_z else 0)
        top=y+rise*(i+1)/count
        w,d=(width,.15) if along_z else (.15,width)
        b.taper_box(xx,top-.073,zz,w,d,w-.024,d-.032,.075,MOLD,ao_bot=.78)


class Quarter:
    """Map a local east-facing motif to a cardinal wall around (0,cz)."""
    def __init__(self,b,cz,k):
        self.b,self.cz=b,cz
        self.c,self.s=round(cos(k*pi/2)),round(sin(k*pi/2))
    def pt(self,x,y,z):
        return self.c*x-self.s*z,y,self.cz+self.s*x+self.c*z
    def _add_face(self,pts,*args,**kw):
        return self.b._add_face([self.pt(*v) for v in pts],*args,**kw)
    def sphere(self,x,y,z,*args,**kw):
        return self.b.sphere(*self.pt(x,y,z),*args,**kw)
    def box(self,x,y,z,w,h,d,*args,**kw):
        if self.s:w,d=d,w
        self.b.box(*self.pt(x,y,z),w,h,d,*args,**kw)


def monument(b,cz,y3,cap):
    for k in range(4):
        f=Quarter(b,cz,k)
        x=5.32 if k%2==0 else 3.93
        width=7.45 if k%2==0 else 10.46
        for y,t,ex in [(y3+.94,.094,.14),(y3+1.11,.048,.08),(y3+2.3,.045,.08),(y3+2.38,.09,.16)]:
            f.box(x,y,0,ex+.18,t,width,GRANITE)
        for j in range(-2,3):
            z=j*width/5
            rosette(f,x+.026,y3+1.73,z,.445,1,GRANITE,10)
            for sign in (-1,1):
                tube(f,[(x+.068,y3+1.74+.38*sin(a*pi/7),z+sign*(.24+a*width/120))
                        for a in range(9)],.045,MOLD,4)

def memorial(b,cz,cols,deck,ent,up,r1,r2):
    """Refined Memorial Hall details matching wiki_square_2.jpg: monolithic octagonal pillars,
    single large carved evergreen floral medallions per bay, inner-7-bay windows + bronze portals & 2-tier red plinth."""
    from sq_craft import glazed_face,frame,BRASS
    stone='mat_sq_memorial_stone'
    col_mat='mat_sq_memorial_col'
    for x,z in cols:
        for hh,r,s,dy in [(.82,1.01,1.01,.11),(.93,.98,.85,.17),(1.1,.87,.86,.12),
                          (16.15,.82,.86,.12),(16.27,.85,1.,.28),(16.55,1.02,1.02,.18)]:
            b.cyl(x,deck+hh,z,r,s,dy,col_mat,8,pi/8)
        b.box(x,deck+17.17,z,2.098,.32,2.098,col_mat)
    for k in range(4):
        f=Quarter(b,cz,k)
        # Strictly inner 7 bays (i = -3..3, |t| <= 24.9m << 39.5m!) so zero mullions ever hang past wall corners!
        for i in range(-3,4):
            t=i*91.2/11
            win_w = 6.50 if abs(i) < 2 else 5.88
            for m in (-2,-1,0,1,2):
                f.box(39.738,deck+1.2,t+m*win_w/6,.148,14.86,.073,SASH)
            for j in range(1,10):
                f.box(39.75,deck+1.21+1.49*j,t,.13,.074,win_w,SASH)
            for sign in (-1,1):
                f.box(39.77,deck+1.2,t+sign*(win_w*.5),.28,14.9,.12,SASH)
            # Ceremonial bronze entrance portals in center 3 bays on North & South facades (k%2==1)
            if k % 2 == 1 and abs(i) < 2:
                f.box(39.82, deck + 0.12, t, .36, 4.45, win_w + 0.42, SASH)
                frame(f, 39.96, deck + 0.14, t, win_w + 0.24, 4.35, .18, .14, BRASS)
                f.box(39.94, deck + 3.25, t, .18, .14, win_w + 0.10, BRASS)
                f.box(39.92, deck + 0.20, t, .14, 3.04, .12, BRASS)
        # Single grand square-framed evergreen/sunflower relief medallion per bay (matching wiki_square_2.jpg!)
        for x,y,count,step,h,w in [(46.90,ent+.38,5,91.2/11,2.02,5.95),(37.21,up+.72,4,8,3.14,5.80)]:
            for i in range(-count,count+1):
                if not i and count==5 and k%2:continue
                z=i*step
                frame(f,x,y,z,w,h,.26,.15,stone)
                frame(f,x+.084,y+.21,z,w-.42,h-.42,.096,.058,MOLD)
                # Central large lush sunflower/evergreen medallion + 4 corner floral leaf accents
                r_big = min(w * .24, h * .38)
                rosette(f, x + .065, y + h * .5, z, r_big, 1, CARVE, 16)
                for sz in (-1, 1):
                    for sy in (-1, 1):
                        rosette(f, x + .068, y + h * (.5 + sy * .26), z + sz * (w * .32), r_big * .34, 1, CARVE, 8)
        for x,y,w in [(46.70,ent,93.4),(37.,up,74.)]:
            f.box(x,y,0,.44,.23,w,stone)
            f.box(x,y+.25,0,.22,.076,w,stone)
        for x,y,w,run,rise in [(51.8,r1,99.4,2.1,2.35),(40.9,r2,78.2,1.8,2.2)]:
            glazed_face(f,x,y,0,w,run,rise,1,zone='memorial')
            f.box(x-.69,y-.44,0,.67,.15,w,stone)
            for j in range(-int(w/2.65),int(w/2.65)+1):
                f.box(x-2.6,y-.55,j*1.30,3.33,.22,.16,stone,ao_bot=.58)
    # Refined two-tier stepped Daduhe maroon granite plinth ledges & moldings
    for hh,w,d in [(.04,106.5,.34),(.38,106.1,.22),(1.15,105.9,.22),(1.38,105.68,.12),(3.48,105.78,.16),(3.76,105.92,.18)]:
        b.box(0,deck-4+hh,cz,w,d,w,'mat_sq_daduhe_red')


def arc(b,x,y,z,r,axis='Z',sign=1):
    """Cut-stone voussoirs with projecting intrados, keystone and drip moulding (supports both South +Z and East/West ±X)."""
    def p(a,d,t):
        u=r*cos(a)*d
        if axis=='Z':
            return (x+u,y+r*sin(a)*d,z+sign*t)
        return (x+sign*t,y+r*sin(a)*d,z+u)
    # Only the projecting stone hood is curved. The reveal below is rectangular.
    section=[(.78,-.16),(.78,.48),(.85,.55),(1,.55),(1.035,.44),(1.035,-.16)]
    for j in range(16):
        a,c=j*pi/16,(j+1)*pi/16
        for (d,t),(dd,tt) in zip(section,section[1:]):
            b._add_face([p(a,d,t),p(a,dd,tt),p(c,dd,tt),p(c,d,t)][::sign],
                        'mat_sq_arch',[.86,.99,1,.90])
    for s in (-1,1):
        if axis=='Z':
            b.box(x+s*.91*r,y-.19,z+sign*.24,.43,.24,.78,WHITE)
        else:
            b.box(x+sign*.24,y-.19,z+s*.91*r,.78,.24,.43,WHITE)
    if axis=='Z':
        b.box(x,y+.76*r,z+sign*.28,.22,.34,.63,WHITE)
    else:
        b.box(x+sign*.28,y+.76*r,z,.63,.34,.22,WHITE)


def stone_lion_pair(b, cz, y0, half_x=6.6, z_off=0.0):
    """Architectural carved Hanbaiyu stone guardian lion pair on stepped pedestals flanking Zhengyangmen gates."""
    for sx in (-1, 1):
        lx = sx * half_x
        lz = cz + z_off
        # Stepped Hanbaiyu Sumeru pedestal
        b.box(lx, y0, lz, 2.35, 0.36, 2.75, WHITE, ao_bot=0.80, skip_bottom=True)
        b.box(lx, y0 + 0.36, lz, 1.95, 0.82, 2.30, WHITE, ao_bot=0.84)
        b.box(lx, y0 + 1.18, lz, 2.20, 0.24, 2.55, WHITE, ao_bot=0.88)
        # Sculpted seated guardian lion silhouette (haunches, chest, mane & head)
        yb = y0 + 1.42
        b.taper_box(lx, yb, lz, 1.28, 1.65, 1.04, 1.32, 0.92, WHITE, ao_bot=0.84, ao_top=0.98)
        b.sphere(lx, yb + 1.15, lz + (0.28 if z_off >= 0 else -0.28), 0.56, WHITE, rings=6, segs=10)
        b.sphere(lx, yb + 1.56, lz + (0.34 if z_off >= 0 else -0.34), 0.44, WHITE, rings=6, segs=10)


def gate(b,cz,y2,y3):
    # Open vermilion railing at the middle drip and iconic gold-and-white cloud-scroll waist band (11_zhengyangmen_gate_1.jpg)
    for k in range(4):
        f=Quarter(b,cz,k)
        reach=9.85 if k%2 else 19.75
        w=39.6 if k%2 else 19.8
        for dy,h,t,m in [(.04,.13,.44,GOLD),(.76,.11,.44,GOLD),(.88,.12,.42,BLUE),
                         (1.025,.165,.20,RAIL),(1.528,.103,.153,RAIL),(1.97,.116,.167,RAIL)]:
            f.box(reach+.046,y2+dy,0,t,h,w,m)
        # Rhythmic gold-and-emerald carved scroll panels along the white-gold waist band
        n=round(w/1.46)
        for j in range(n+1):
            u=(j/n-.5)*(w-.22)
            f.box(reach,y2+.96,u,.142,1.29,.142,RAIL)
            f.box(reach,y2+2.25,u,.157,.084,.157,GOLD)
            if j<n:
                um = u + w/(2*n)
                f.box(reach,y2+1.17,um,.12,.81,.095,RAIL)
                f.box(reach+.194,y2+.20,um,.035,.52,w/n-.24,HEXI)
                f.box(reach+.215,y2+.32,um,.035,.28,w/n-.48,GOLD)
        for dy,h,d,mat in [(0,.124,.24,GOLD),(.124,1.29,.14,HEXI),(1.41,.12,.26,BLUE)]:
            f.box(reach-2.02,y3+dy,0,d,h,w-4.65,mat)
    # Tier 1 & Tier 2 colonnade doors, central lattice window (明间大窗) & Hexi lintels matching wiki_zhengyangmen_4.jpg
    for y,d,w,h in [(14.86,8.4,38.6,5.54),(y2+.95,7.5,35.8,4.48)]:
        for s in (-1,1):
            for j in range(7):
                x=(j-3)*w/7
                # Central bay (j==3) recessed dark multi-pane palace lattice window
                if j == 3:
                    b.box(x, y + 0.65, cz + s * (d + 0.03), w / 7 - 0.9, h - 1.35, 0.10, 'mat_sq_zy_arrow_dark')
                for i in range(-2,3):
                    b.box(x+i*.912,y,cz+s*(d+.06),.07,h,.13,RED)
                for dh in (.22,h*.42,h*.77,h-.21):
                    b.box(x,y+dh,cz+s*(d+.09),w/7-.52,.13,.19,RED)
                b.box(x,y+h-.45,cz+s*(d+.14),w/7,.46,.42,HEXI)
    # Stone guardian lions flanking both North & South arch entries of Zhengyangmen Gate Tower (wiki_zhengyangmen_4.jpg)
    stone_lion_pair(b, cz, 0.16, half_x=7.2, z_off=-17.2)
    stone_lion_pair(b, cz, 0.16, half_x=7.2, z_off=+17.2)


def eaves(b,x,y,z,w,d,wt,dt,rise,main,trim,top):
    """Curved ridge-to-drip tile strips. Ends sweep continuously into the hip."""
    # Beyond the centre line, split into short strips to avoid fan-like UV distortion.
    for k in range(4):
        f=Quarter(b,z,k)
        a,l,at,lt=(d,w,dt,wt) if k%2 else (w,d,wt,dt)
        length=l+.5
        num=round(length/.29)
        def point(s,t,extra=0):
            breadth=length*(1-t)+lt*t
            run=(a+.5)*(1-t)+at*t
            uplift=.87*abs(s)**9*(1-t)**2
            return (run*.5, y+rise*(.51*t+.49*t*t)+uplift+extra,breadth*s*.5)
        # Feather the ridge into the ends of the eave. The cap beam sets the apex.
        for i in range(num):
            s=-1+2*i/num
            t=-1+2*(i+1)/num
            for j,(lo,hi) in enumerate([(0,.068),(.068,.395),(.395,.68),(.68,1)]):
                mat=trim if j==0 or min(i,num-1-i)<2 else main
                mid=(s+t)*.5
                for u,v,m,n in [(s,mid,0,.069),(mid,t,.069,0)]:
                    f._add_face([point(u,lo,m),point(u,hi,m),point(v,hi,n),point(v,lo,n)],
                                mat,[.9,.93,.99,.97])
            # Eave-end roundels and blue-green fascia with a gilt lower edge.
            end=point((s+t)*.5,0)
            for dy,r,mat in [(-.076,.106,trim)]:
                f._add_face([(end[0]+.044,end[1]+dy+r*sin(-q*tau/7),end[2]+r*cos(-q*tau/7))
                             for q in range(7)],mat)
            for low,high,mat in [(-.23,.019,trim),(-.41,-.23,BLUE),(-.462,-.41,'mat_sq_leaf_tip')]:
                f._add_face([point(s,0,low),point(s,0,high),point(t,0,high),point(t,0,low)],mat)
            f._add_face([point(s,0,-.46),point(t,0,-.46),point(t,.48,-rise*.364-.46),
                         point(s,.48,-rise*.364-.46)],HEXI)
        tube(f,[point(1,j/10,.112) for j in range(11)],.144,trim,7,axis=(0,1,0))
        # Three interlocked bearing layers project under the soffit.
        bays=max(4,round((l-1.3)/1.69))
        high=top and z>2000
        def part(x,h,z,width,ht,depth,mat):
            scale=.51 if high else 1.
            f.box(x,y+(h-y)*scale,z,width,ht*scale,depth,mat)
        part(a/2-.76,y-1.303,0,.29,.105,l-1.3,BLUE)
        part(a/2-.71,y-.54,0,.48,.16,l-1.04,CYAN)
        for i in range(bays):
            u=(l-1.43)*((i+.5)/bays-.5)
            for dx,h,wd,ht,dp,mat in [
                    (-.59,-1.32,.41,.18,.49,BLUE),(-.52,-1.14,.68,.13,.53,CYAN),
                    (-.44,-1.01,.29,.29,.76,HEXI),(-.41,-.77,1.18,.128,.46,BLUE),
                    (-.24,-.64,.49,.19,.58,CYAN),(-.15,-.46,.81,.14,.61,HEXI)]:
                part(a/2+dx,y+h,u,dp,ht,wd,mat)
            for side in (-1,1):
                part(a/2-.38,y-.91,u+side*.38,.26,.213,.24,CYAN)
                part(a/2-.25,y-.842,u+side*.38,.063,.089,.094,'mat_sq_badge')
            part(a/2-.011,y-.964,u,.088,.137,.163,'mat_sq_badge')

    if top:
        # Curved ridge-end silhouette within the R16 finial envelope.
        for s in (-1,1):
            ex=(wt*.5+.15)*s
            tube(b,[(ex+s*dx,y+rise+dy,z) for dx,dy in [(0,.39),(.2,.84),(.28,1.29),
                  (.18,1.81),(-.19,2.25),(-.55,2.47)]],[.55,.58,.55,.422,.26,.12],trim,10,axis=(0,0,1))


def bracket(b,y,z):
    for side,n,d in [(-1,3,19.54),(1,12,9.85)]:
        for k in range(-n,n+1):
            x=k*(2.2 if side<0 else 2.25)
            for j in range(4):
                b.box(x,y-1.43+j*.263,z+side*(d-.41+.205*j),.51+j*.084,.278,1.34,WHITE,ao_bot=.69)
            for s in (-1,1):
                b.box(x+s*.41,y-.78,z+side*(d+.04),.32,.41,.73,WHITE)


def vault_rim(b,cz,height,depth,radius,spring,batter,sides=(-1,1)):
    for sign in sides:
        def p(x,y,offset):
            return (x,y,cz+sign*(depth-batter*(y-.16)/height+offset))
        for j in range(25):
            a,c=j*pi/25,(j+1)*pi/25
            for r1,r2,d in [(radius,radius+.11,.126),(radius+.12,radius+.46,.087),
                            (radius+.47,radius+.57,.122)]:
                b._add_face([p(r*cos(t),spring+r*sin(t),d) for r,t in
                            [(r1,a),(r2,a),(r2,c),(r1,c)]][::sign],
                            'mat_sq_vault',[.68,.98,.85,.69])
        for s in (-1,1):
            for j in range(10):
                y=.16+(spring-.16)*j/10
                h=(spring-.16)/10
                b._add_face([p(s*radius,y,.086),p(s*(radius+.57),y,.086),
                             p(s*(radius+.57),y+h,.086),p(s*radius,y+h,.086)][::s*sign],
                            'mat_sq_vault',[.75,.88,.97,.89])


def recessed_wall(b,cz,base,face,half,depth,height,rows):
    """Build battered wall panels around openings. Coordinates run left-to-right from outside."""
    brick='mat_sq_zy_brick'
    def p(u,v,d=0):
        z=depth(v)+d
        return (u,base+v,cz+z) if face==0 else (face*z,base+v,cz-face*u)
    def field(a,c,l,r,L,R):
        b._add_face([p(l,a),p(r,a),p(R,c),p(L,c)],brick,[.93,.93,.98,.98])
    prev=0.
    count=0
    for a,h,centres,w,hood in rows:
        c=a+h
        field(prev,a,-half(prev),half(prev),-half(a),half(a))
        l,L=-half(a),-half(c)
        for u in centres:
            start,end=u-w/2,u+w/2
            field(a,c,l,start,L,start)
            ring=[(start,a),(end,a),(end,c),(start,c)]
            inner=[p(t,v,-.67) for t,v in ring]
            b._add_face(inner,'mat_sq_zy_arrow_dark',[.62,.62,.37,.37])
            for j in range(4):
                b._add_face([p(*ring[j-1]),p(*ring[j]),inner[j],inner[j-1]],brick,[.78,.78,.26,.26])
            x,y,z=p(u,a,.031)
            b.box(x,y-.1,z,.45 if face else w+.29,.126,w+.29 if face else .45,WHITE if hood else brick)
            if hood:
                arc(b,*p(u,c,-.039),w*.686,axis='X' if face else 'Z',sign=face or 1)
                if u!=centres[-1]:
                    ux=centres[centres.index(u)+1]
                    dd=ux-u-1.265*w
                    if dd>0:
                        x0,y0,z0=p((u+ux)/2,c,.216)
                        b.box(x0,y0-.09,z0,.48 if face else dd,.21,dd if face else .48,'mat_sq_arch')
            count+=1
            l=L=end
        field(a,c,l,half(a),L,half(c))
        prev=c
    field(prev,height,-half(prev),half(prev),-half(height),half(height))
    return count


def arrow_storeys(b,cz,base,upper=False):
    height=2.3 if upper else 13.8
    hx=lambda v:22.8 if upper else 26.-2.2*v/height
    hz=lambda v:6.7 if upper else 8.2-1.30*v/height
    count=0
    for face in (0,-1,1):
        n=4 if face else 13
        span,depth=(hz,hx) if face else (hx,hz)
        rows=[]
        for j,a in enumerate([.18] if upper else [1.8,5.78,9.61]):
            reach=span(a+1.)-(2.06 if face else 3.12)
            rows.append((a,1.44 if upper else 1.82,[reach*(2*i/(n-1)-1) for i in range(n)],1.42 if face else 1.53,not upper and j<2))
        count+=recessed_wall(b,cz,base,face,span,depth,height,rows)
    b._add_face([(side*hx(v),base+v,cz-hz(v)) for side,v in [(1,0),(-1,0),(-1,height),(1,height)]],'mat_sq_zy_brick')
    b._add_face([(-hx(height),base+height,cz+hz(height)),(hx(height),base+height,cz+hz(height)),
                 (hx(height),base+height,cz-hz(height)),(-hx(height),base+height,cz-hz(height))],'mat_sq_zy_brick')
    return count


def arrow_annex(b,cz,y):
    # Five bays, three timber portals. North steel light is separate from the 94 openings.
    count=0
    for side in (-1,1):
        rows=[(1.21,1.54,[-1.66,1.66],1.31,True),(4.21,1.54,[-1.66,1.66],1.31,True),(7.2,1.42,[0.],1.33,False)]
        count+=recessed_wall(b,cz-11.85,y,side,lambda v:4.23,lambda v:19.,9.6,rows)
    z=cz-16.08
    brick='mat_sq_zy_brick'
    b.box(0,y,z+.12,38,9.6,.24,brick)
    b.box(0,y+.04,z+3.0,38,.19,6.1,brick)
    for j in range(-2,3):
        x=j*7.33
        b.box(x,y+.24,z-.055,4.31,5.01,.16,'mat_sq_zy_arrow_dark')
        for sign in (-1,1):
            b.box(x+sign*2.29,y+.24,z-.19,.33,5.22,.58,brick)
            if abs(j)<2:
                b.box(x+sign*.972,y+.25,z-.15,1.91,3.62,.14,'mat_sq_zy_red_wood')
                for k in range(4):
                    b.box(x+sign*(.25+k*.464),y+.37,z-.23,.078,3.38,.082,SASH)
        b.box(x,y+5.31,z-.17,5.01,.28,.61,brick)
        for k in range(-5,6):
            h=4.61 if abs(j)==2 else 1.24
            b.box(x+k*.351,y+5.12-h,z-.19,.087,h,.092,SASH)
        for k in ([1.03,2.15,3.23,4.45] if abs(j)==2 else [4.45]):
            b.box(x,y+k,z-.21,4.11,.087,.084,SASH)
    b.box(0,y+6.52,z-.045,3.20,2.16,.15,'mat_sq_glass_dark')
    for j in range(-4,5):
        b.box(j*.4,y+6.52,z-.15,.063,2.16,.082,SASH)
    for j in range(5):
        b.box(0,y+6.52+j*.54,z-.15,3.24,.063,.082,SASH)
    return count