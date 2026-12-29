# Independent 3-D ribbons with closed elliptical cross sections, in Blender metres.
# The runtime expands the same profiles and deforms them with pressure at release.
from math import sqrt,cos,sin,pi,atan2
import random
rng=random.Random(14039)
rnd=rng.random
liquid=mat('Clear spill',(.80,.937,1.),0,.078)
bs=liquid.node_tree.nodes.get('Principled BSDF')
bs.inputs['IOR'].default_value=1.333
bs.inputs['Transmission Weight'].default_value=.98
allp=[];allf=[];tracks=[]
def branch(a,v,w,phase,sec):
    rows=16
    sides=8
    ids=[]
    curve=(rnd()-.5)*(.106 if sec else .056)
    variation=(rnd()-.5)*.35
    end=(sqrt(.36+19.62*10.197)-.60)/9.81
    for j in range(rows+1):
        t=j/rows
        age=t*end
        z=14.278-.60*age-4.905*age*age
        wall=.893+.25223*(14.098-z) if z>4.492 else 3.316+.919*(4.492-z) if z>4.312 else 3.481+.087*(4.312-z)
        r=.982+age*v
        landed=max(0.,min(1.,(wall-r)/.15))
        angle=a+curve*t*t+sin(phase+7.*t)*.012*t
        r=.5*(r+wall+.022+sqrt((r-wall-.022)**2+.0032))
        wide=(w*(.38+.62/(1.+3.2*age))+.009)*(1.+.86*landed)*(1+variation*sin(phase+12.*t))
        thick=(.008+.028*(1.-sec*.43))*(1.-landed*.52)/(1.+.69*age)
        slope=v/(.6+age*9.81) if not landed else .252
        s=1./sqrt(1+slope*slope)
        start=len(allp)
        ids.append(start)
        for k in range(sides):
            theta=k*2*pi/sides
            rr=r+s*thick*cos(theta)
            yaw=-wide*sin(theta)
            allp.append((cos(angle)*rr-sin(angle)*yaw,sin(angle)*rr+cos(angle)*yaw,z+s*slope*thick*cos(theta)))
            if j:
                iv=start+k
                iv2=start+(k+1)%sides
                allf.append((iv-sides,iv2-sides,iv2,iv))
    tracks.append([round(v,6),round(phase,5),sec,ids])
for j in range(39):
    a=(j+.68*(rnd()-.5))*2*pi/39
    v=.55+1.01*rnd()
    w=.037+.074*rnd()
    phase=77.*rnd()
    sign=1 if rnd()>.5 else -1
    branch(a,v,w,phase,0)
    branch(a+sign*(w*.74+.018),v*(.89+.29*rnd()),w*(.19+.29*rnd()),phase+.31,1)
    if rnd()<.55:branch(a-sign*w*.92,v*(.83+.39*rnd()),.013+.016*rnd(),phase+.66,1)
water=link('Upper fountain | streams before animation',allp,allf,liquid)
for face in water.data.polygons: face.use_smooth=True
water.location=(35,0,0)
out=[]
for v,seed,sec,ids in tracks:
    rings=[]
    for i in ids:
        ring=[water.data.vertices[i+k].co for k in range(8)]
        o=(ring[0]+ring[4])*.5
        rings.extend((round(atan2(o.y,o.x)*100000),round((ring[2]-ring[6]).length*50000),round((ring[0]-ring[4]).length*50000)))
    out.append([v,seed,sec,rings])
Path('weir.json').write_text(json.dumps(out,separators=(',',':')))
print('Weir',len(out),'streams and',len(allf),'quads')

