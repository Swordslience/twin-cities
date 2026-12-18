# Compile sampled Bezier outlines and brush paths. Retain the original eight large characters.
from pathlib import Path as P
import sys
dst=P(__file__).resolve().parents[2]/'data'/'r16f'
src=dst.parent/'r16e'
legacy=(dst.parents[1]/'scripts/r16e_assets/ink.py').read_text(encoding='utf8')
from sigpart import *
import json,shapely as sh
from shapely.geometry import Point,Polygon
from shapely.affinity import rotate,translate,scale,skew
import cv2 as cv
exec(legacy[legacy.index('def brush('):legacy.index('H=cv.')])
exec(legacy[legacy.index('def parts('):legacy.index("save('hall'")])
exec(legacy[legacy.index('def vector('):legacy.index("if P(__file__)")])
exec(legacy[legacy.index('a=gray(dst.parents'):legacy.index('one=pen(')])
def fit(shape,x,y,w,h):
 x0,y0,x1,y1=shape.bounds
 return translate(scale(translate(shape,-x0,-y0),w/(x1-x0),h/(y1-y0),origin=(0,0)),x,y)
paths=extract(dst/'source-sign.svg')
sig=[]
for name,idx,rect in [('毛',[5,6,7],(57,1331,72,86)),('泽',[2,3,4],(47,1422,83,93)),('东',[0,1],(62,1514,61,85))]:
 gm=sh.symmetric_difference_all([paths[i] for i in idx]).buffer(0).simplify(.157)
 sig.append((name,fit(gm,*rect)))
# New date paths, variable-width brush with running connections, uneven cadences.
d=[
pen([1,18,.16,6,18,1.15,10,17,1.9,24,13,2.04,30,13,1.54,32,14,.1]),
pen([16,4,.24,18,4.5,1.32,15,15,2.2,11,24,1.85,3,30,.15],[3,13,.21,6,15,1.51,12,13,1.12,23,9,1.83,25,10,1.14,18,23,1.21,18,28,2.4,25,28,2.41,32,24,1.52,31,17,.15]),
pen([9,8,.23,12,8,1.67,27,3,1.43,29,4,.38,23,7,.25,17,13,1.4,10,23,1.98,15,18,.57,22,14,1.53,25,16,1.58,20,24,1.42],[1,30,.17,7,28,1.5,17,24,1.55,27,23,1.81,32,24,.24]),
pen([5,7,.2,9,7,1.12,22,3,1.47,26,3,.37,18,8,.94,11,21,1.82,14,17,.55,22,12,1.42,24,14,1.43,19,25,1.67],[2,30,.16,6,29,1.6,16,25,1.38,26,23,1.95,31,24,.26]),
pen([14,2,.47,13,5,1.85,4,13,.17],[11,8,.24,14,9,1.34,27,5,1.34,17,12,.27,9,16,1.42,22,12,1.27],[10,15,.5,9,20,1.31,10,21,.41],[2,23,.18,5,24,1.35,18,19,1.64,30,18,1.28,33,19,.17],[20,8,.27,19,12,1.61,17,26,1.95,16,35,.21]),
pen([15,2,.22,18,6,2.18,16,9,.42],[3,14,.2,6,15,1.05,24,10,1.75,30,11,.37],[15,17,.44,12,21,2.08,4,29,.18],[22,18,.31,27,22,1.64,30,27,2,28,27,.18]),
pen([11,6,.4,12,10,1.89,10,20,1.32,4,31,.25],[11,7,.26,17,6,1.19,25,2,1.6,26,4,1.48,23,22,1.6,20,32,1.91,15,26,.31],[10,15,.61,20,10,1.14,14,18,.21,10,22,1.31,19,17,.85]),
pen([15,2,.26,16,6,1.62,12,19,1.51,4,29,.21],[4,14,.25,8,15,1.47,22,8,1.34,23,10,1.56,17,24,1.64,18,29,1.88,26,28,2.08,32,24,1.8,31,16,.25]),
pen([8,6,.19,10,9,1.4,8,28,1.42,9,30,.48],[9,7,.7,22,3,1.67,25,4,1.63,21,25,1.86,19,29,.27],[9,17,.33,17,13,1.21,19,14,.22],[9,27,1.49,19,24,1.12,22,25,.28])]
for i,(c,q,(x,y,w,h)) in enumerate(zip('一九五五年六月九日',d,[(66,1689,47,10),(67,1711,43,49),(64,1769,46,42),(62,1817,44,44),(58,1867,51,61),(17,1681,44,48),(21,1735,34,56),(14,1795,42,50),(19,1854,30,49)])):
 sig.append((c+str(i),fit(skew(q,-4.2,0),x,y,w,h)))
save('mao',[('人民英雄永垂不朽',g)]+sig,512,2304,.50)
save('signature',sig,512,2304)
save('autograph',sig[:3],512,2304)
for tag,rect in [('signature','3 1320 139 628'),('autograph','36 1320 107 294')]:
 f=dst/(tag+'.svg');f.write_text(f.read_text().replace('0 0 512 2304',rect))

