"""Round 14. Run python -B scripts/check_inner_axis.py [decoded-model-directory].
Only numpy and check_gate_surfaces are required. Test world-space triangles.
"""
from pathlib import Path
import json
from collections import Counter
import sys
import numpy as np
from check_gate_surfaces import primitives, hits

root = Path(__file__).resolve().parents[1]/'assets'
folder = Path(sys.argv[1]) if len(sys.argv)>1 else root/'models'
def header(path):
    with path.open('rb') as f:
        data=f.read(20)
        return json.loads(f.read(int.from_bytes(data[12:16],'little')))

def get(file, *names):
    return np.concatenate([t for m,t in primitives(folder/('fc_'+file+'.glb'),['mat_bj_'+s for s in names])])

checks=[]
def expect(tris,u,v,n,tag):
    count=hits(tris,u,v)
    assert count==n,(tag,u,v,'expected',n,'got',count)
    checks.append(tag)

# Only the exposed walking surface counts. The ground under the terrace is one level lower.
ground=get('base_moat','flagstone','pale_paving','hanbaiyu')
level=ground[(np.ptp(ground[:,:,1],axis=1)<.004)&(ground[:,0,1]>-.004)&(ground[:,0,1]<.1)][:,:,(0,2)]
for s in (-1,1):
    for x in (11.213,18.644,32.412,47.883):
        for z in (172,191,241,282):
            for delta in (-2.31,-.111,.061,2.32):
                expect(level,x*s,z+delta,1,'square')

decks=get('inner_jingshan','pale_paving')
for z,h,xs in ((-133.59,1.5,[.425,2.31,3.796]),(-254.597,2.30,[.314,2.38,10.17,14.43])):
    deck=decks[np.max(abs(decks[:,:,1]-h),axis=1)<.004][:,:,(0,2)]
    for x in xs:
        for side in (-1,1):
            for d in (-.117,-.036,-.012,.012,.04,.172):
                expect(deck,x*side,z+d,1,'deck')

glaze=get('inner_jingshan','liuli')
for s in (-1,1):
    # Shoot across each side of the hollow fret, higher course offset by half a pitch.
    select=glaze[np.max(abs(glaze[:,:,0]-s*11.18),axis=1)<.38][:,:,1:]
    for j in range(242,269):
        for row in (0,1):
            at=j+row*.5
            h=2.3+.245+row*.303
            expect(select,h,-at-.079,2,'ceramic support')
            expect(select,h,-at-.261,0,'open fret')
    # Single vertical paint plate at each central joint.
    for file,span,z,y in [('inner_jingshan',3.1,-116.37,8.41),('outer_court',63.96/22,111.215,18.15)]:
        paint=get(file,'pier_paint')
        paint=paint[np.max(abs(paint[:,:,2]-z),axis=1)<.045][:,:,:2]
        for offset in (-.113,.007,.122):
            expect(paint,span*s+offset,y,1,'pier junction')

# Closed bays beside the passage must not obstruct the central view.
walls=get('inner_jingshan','plinth','lacquer','wall','city_brick','liuli','dark_wood','beam_red','dougong')
portal=walls[(np.min(walls[:,:,2],axis=1)<-326.)&(np.max(walls[:,:,2],axis=1)>-335.5)][:,:,:2]
for x in (-1.321,-.845,-.141,.273,.917,1.323):
    for y in (1.64,2.291,2.728,3.17,3.893):
        expect(portal,x,y,0,'open passage')

# A clear lifting hole in the western coffer, with solid carved stone above it.
stone=get('outer_court','plinth')
knob=stone[(np.max(abs(stone[:,:,0]+25.16),axis=1)<.47)&(np.max(abs(stone[:,:,2]-329.54),axis=1)<.28)][:,:,:2]
for off in (-.067,.017,.079):
    expect(knob,-25.16+off,1.636,0,'coffer eye')
    expect(knob,-25.16+off,1.731,2,'coffer loop')

for d in (root/'models',root/'models_opt'):
    doc=header(d/'fc_inner_jingshan.glb')
    props=[v for n in doc['nodes'] for v in json.loads(n.get('extras',{}).get('palaceProps','[]'))]
    vats=[x for kind,x,y,z,*_ in props if kind=='urn' and abs(z+108.7)<.02]
    pots=[x for kind,x,y,z,*_ in props if kind=='incense' and abs(z+199.61)<.02]
    assert sorted(vats)==[-19.8,19.8] and sorted(pots)==[-17.28,-7.7,7.7,17.28]
    grove=header(d/'fc_trees.glb')
    trees=[x for n in grove['nodes'] for x,y,z,*_ in json.loads(n.get('extras',{}).get('placements','[]'))
           if -370<z<-347 and abs(x)<5]
    assert len(trees)==4 and min(map(abs,trees))>4.2
print('Inner axis',len(checks),'rays passed',dict(Counter(checks)))
