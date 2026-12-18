"""Vector paths in plaque photo coordinates. Project onto the stone, remove all lighting from mesh contours."""
import numpy as np, shapely as sh, cv2 as cv,json
from shapely.geometry import Polygon,Point
from pathlib import Path as P
dst=P(__file__).resolve().parents[2]/'data'/'r16e'
dst.mkdir(exist_ok=True)
def brush(a):
 pts=np.array(a,dtype=float).reshape(-1,3)
 if len(pts)>2:
  for k in range(2):
   pts=np.vstack([pts[0],np.stack([pts[:-1]*.805+pts[1:]*.195,pts[:-1]*.195+pts[1:]*.805],1).reshape(-1,3),pts[-1]])
 p=[Point(x,y).buffer(r,quad_segs=5) for x,y,r in pts]
 return sh.union_all([sh.union_all([u,v]).convex_hull for u,v in zip(p,p[1:])])
H=cv.getPerspectiveTransform(np.float32([(78,167),(578,216),(591,344),(78,297)]),np.float32([(0,0),(660,0),(660,172),(0,172)]))
def glyph(*a):
 g=sh.union_all([brush(b) for b in a]).buffer(.95).buffer(-.95).simplify(.177)
 return sh.transform(g,lambda p:cv.perspectiveTransform(p[None,:,:],H)[0])
letters=[
glyph([123,215,.35,132,211,1.6,146,202,3,153,202,2.3,155,204,.6],
[125,224,1.1,128,227,3,141,223,2.5,158,218,3,162,219,1],
[116,244,.6,120,248,3,145,241,3.2,161,235,3.1,170,235,1.3],
[136,215,.8,139,221,3.6,138,236,3,139,249,3.85,143,256,3.45,151,261,3.15,161,263,3.1,173,262,3.85,183,258,4,183,250,3,178,222,.4]),
glyph([222,206,1.4,227,209,3.8,228,212,3.5,224,218,.7],
[207,223,.6,210,227,3.1,231,223,2.95,243,223,3,248,225,.7],
[226,226,1.8,228,233,3.6,230,255,2.7,228,261,1],
[214,241,.8,217,245,3.3,237,241,3.2,245,241,1.3],
[204,260,1,208,265,4,226,262,3.6,246,260,3.4,254,263,1.1]),
glyph([298,212,1.5,304,215,3.7,306,219,1.6],[281,221,.8,285,225,2.8,299,224,2.2,321,225,2.85,328,227,1],
[298,225,1,294,231,2.85,285,242,2.1,271,257,.4],[296,233,.8,303,236,2.5,321,234,2.25,326,237,1],
[300,230,1.37,301,243,1.92,311,241,1.69,316,230,1.38],
[290,243,.6,296,245,2.5,310,244,2.2,321,242,1.4],
[295,249,1,294,256,3,296,263,2.2],[295,253,1,309,249,2.55,324,251,2.95,328,254,3.2,326,264,3.2,320,266,2.35,313,258,.65],
[304,243,1,307,251,3.4,308,274,3.1,307,295,1.55,306,307,.31]),
glyph([366,225,.6,361,227,2.9,350,241,2.15,368,236,2.25,354,254,3.05,368,250,.6],
[346,276,.8,350,277,3,360,266,2,370,256,.5],
[373,237,1,377,239,2.65,394,236,2.47,385,248,2.8,373,252,1.7,390,251,1.6],
[371,253,.6,374,257,3.05,375,272,3.2,380,278,3.5,391,281,3.4,405,280,3.8,409,277,3.5,402,255,.5]),
glyph([426,252,.45,436,246,1.55,450,235,2.7,454,235,1],[450,244,1.2,459,246,2.3,474,249,2.55,471,253,.7],
[439,258,.5,443,262,2.7,454,254,2.1,464,256,2.3,454,267,1.55],
[435,269,1.65,433,278,3,433,288,2.85,435,291,.55],
[450,267,.6,455,271,3.2,461,276,2.3,467,275,.8],
[442,271,1,443,279,3.65,448,286,3.1,457,289,3.3,471,289,3.15,478,285,2.2,467,277,.5],
[470,268,.9,476,271,2.95,479,275,1]),
glyph([516,240,1.3,522,243,3.34,522,255,2.2],[509,245,.5,512,251,2.65,517,253,.8],[541,246,.7,535,251,2.4,528,255,.4],
[503,261,1.5,504,269,3.2,506,273,1.3],[505,260,.65,519,256,2.55,539,255,2.35,548,259,2.55,541,265,.8],
[514,265,1.4,517,276,2.65,519,279,1.45],[516,266,.45,532,264,2.5,539,266,2.35,533,274,2.6,518,277,2.25],
[511,285,.6,515,288,2.5,536,286,2.25,542,287,.7],[524,280,1.1,527,286,2.9,527,296,1.68],
[507,297,.7,511,300,3.1,536,298,2.86,549,299,2.2,552,301,.55])]
def parts(g):
 return [p for p in sh.get_parts(g) if p.geom_type=='Polygon' and p.area>0.01]
def save(tag,items,w,h,bevel=0):
 paths=[];mesh=[]
 for label,gm in items:
  path=''
  for g in parts(gm):
   g=sh.orient_polygons(g)
   def rings(g):
    return [np.array(r.coords) for r in [g.exterior,*g.interiors]]
   for ring in rings(g):
    path+='M'+' '.join('%g,%g'%(round(x,2),round(y,2)) for x,y in ring[:-1])+'Z'
   top=g
   if bevel:
    inner=g.buffer(-bevel,quad_segs=2)
    if not inner.is_empty:
     top=inner
     for tri in sh.constrained_delaunay_triangles(g.difference(inner)).geoms:
      mesh.append([[round(x,3),round(y,3),1 if inner.distance(Point(x,y))<.001 else .72] for x,y in list(sh.orient_polygons(tri).exterior.coords)[:-1]])
   for tri in sh.constrained_delaunay_triangles(top).geoms:mesh.append([[round(x,3),round(y,3),1] for x,y in list(sh.orient_polygons(tri).exterior.coords)[:-1]])
   for ring in rings(g):
    d=.72 if bevel and top is not g else 1
    for (x,y),(u,v) in zip(ring,ring[1:]):mesh.append([[round(a,3),round(b,3),c] for a,b,c in [(x,y,0),(u,v,0),(u,v,d),(x,y,d)]])
  paths.append('<path id="'+label+'" d="'+path+'"/>')
 (dst/(tag+'.svg')).write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" fill="#b5791d" fill-rule="evenodd">'+'\n'.join(paths)+'</svg>',encoding='utf-8')
 (dst/(tag+'.json')).write_text(json.dumps(mesh,separators=(',',':')))
 print(tag,len(mesh))
save('hall',list(zip('毛主席纪念堂',letters)),660,172,1.13)
def vector(im,thresh,area=3,simp=.52):
 contours,hier=cv.findContours(np.uint8(im>thresh),cv.RETR_CCOMP,cv.CHAIN_APPROX_SIMPLE)
 def poly(i):
  return cv.approxPolyDP(contours[i],simp,True).reshape(-1,2)
 gs=[]
 for i,(_,_,kid,par) in enumerate(hier[0]):
  if par>=0 or cv.contourArea(contours[i])<area:continue
  holes=[]
  while kid>=0:
   if cv.contourArea(contours[kid])>area*.4 and len(poly(kid))>2:holes.append(poly(kid))
   kid=hier[0,kid,0]
  if len(poly(i))>=3:gs.append(Polygon(poly(i),holes).buffer(0))
 return sh.union_all(gs)
def gray(f):return cv.imdecode(np.fromfile(str(f),np.uint8),0)
if P(__file__).with_name('zhou.jpg').exists():
 a=gray(P(__file__).with_name('zhou.jpg'))
 print('back',a.shape)
 g=vector(255-a,90,2.1,.54)
 print(g.bounds)
 save('zhou',[('周恩来书碑文',g)],740,2000)

from shapely.affinity import translate,scale
# Date and signature occupy the two narrow columns at left of 永垂不朽.
a=gray(dst.parents[1]/'assets/textures/pbr/d_front.png')
a[1210:,:133]=0
g=vector(a,117,120,1.46)
print('front',g.bounds)
def pen(*lines):
 return sh.union_all([brush(l) for l in lines]).simplify(.32)
one=pen([3,17,.6,7,18,1.7,28,14,1.45,32,15,.4])
nine=pen([14,3,1,15,7,1.8,12,19,1.4,8,26,1.15,2,31,.25],[4,14,.45,7,15,1.5,22,10,1.8,19,23,1.4,20,28,1.7,25,29,1.9,31,27,2,30,21,.38])
five=pen([6,6,.6,10,7,1.31,27,3,1.3],[16,7,1.6,10,27,1.07],[9,16,.8,22,12,1.68,19,25,1.6],[2,29,.5,5,30,1.95,23,26,1.4,32,27,1])
year=pen([10,2,1.5,4,12,.42],[10,8,1,27,4,1.44],[9,15,1,24,12,1.25],[10,15,1.5,10,21,1],[2,23,1,27,18,1.55,32,18,.4],[18,8,1.7,18,28,1.65,17,33,.55])
six=pen([14,2,.75,18,7,2.3],[3,14,1,7,15,1.5,24,11,1.6,30,12,.7],[13,18,1.8,9,24,1.4,3,30,.4],[21,18,.6,28,25,1.75,29,28,2])
month=pen([10,6,1.25,9,21,1.33,4,31,.42],[10,6,1,23,3,1.8,24,28,1.78,22,32,1.3,18,27,.42],[10,14,1,20,11,1.35],[10,21,1.3,20,18,1.2])
day=pen([7,5,1.1,9,29,1.6],[8,6,1.22,23,3,1.8,22,28,1.88],[10,17,.7,20,14,1.19],[9,27,1.3,21,25,1.4])
mao=pen([6,13,.4,21,5,2.1,25,6,.55],[7,17,1,12,17,2,26,12,1.3],[3,24,.7,7,24,2.25,29,18,1.5],[14,11,1,16,22,2.35,18,28,2,23,31,2.25,31,29,2,30,22,.4])
ze=pen([3,5,.6,8,9,1.85],[1,15,.8,5,17,1.55],[3,26,1,6,29,1.65,11,18,.3],[12,7,1,27,3,1.64,22,10,1.3,10,16,.4],[14,7,.7,23,13,1.6,32,14,.4],[14,20,.8,28,17,1.26],[10,26,.7,30,22,1.48],[20,15,1.08,21,29,1.88,20,33,.5])
dong=pen([4,11,1,27,6,1.7],[19,2,1.5,7,19,1.4,25,15,.92],[18,13,.92,18,29,1.96,16,33,1.45,12,29,.3],[10,23,1.56,3,29,.38],[24,21,.65,30,26,1.94])
sig=[('毛泽东'[i],translate(scale(g1,2.1,2.5,origin=(0,0)),53+3*i,1340+94*i)) for i,g1 in enumerate([mao,ze,dong])]
for i,g1 in enumerate([one,nine,five,five,year,six,month,nine,day]):
 sig.append(('一九五五年六月九日'[i]+str(i),translate(scale(g1,1.38,1.38,origin=(0,0)),66 if i<5 else 14,1690+52*(i%5))))
save('mao',[('人民英雄永垂不朽',g)]+sig,512,2304)
save('signature',sig,512,2304)


