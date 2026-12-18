from pathlib import Path as P
import sys,re,numpy as np,shapely as sh
from shapely.geometry import Polygon,Point,box
from shapely.affinity import translate,scale,skew,rotate
def extract(path):
 d=re.search(r' d="([^"]+)"',P(path).read_text(encoding='utf8')).group(1)
 tokens=re.findall(r'[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?',d)
 x=np.array([0.,0.]);parts=[];i=0
 while i<len(tokens):
  if tokens[i].isalpha():cmd=tokens[i];i+=1
  if cmd=='z':
   x=poly[0];g=Polygon(poly).buffer(0)
   parts.append(translate(g,-285.011,-623.213));continue
  n={'m':2,'l':2,'c':6,'s':4}[cmd]
  t=np.array(tokens[i:i+n],float).reshape(-1,2)+x;i+=n
  if cmd=='m':poly=[t[0]];cmd='l'
  elif cmd=='l':poly.append(t[0])
  else:
   if cmd=='s':t=np.vstack([2*x-prev,t])
   prev=t[-2]
   for u in np.linspace(0,1,19)[1:]:poly.append((1-u)**3*x+3*u*(1-u)**2*t[0]+3*u*u*(1-u)*t[1]+u**3*t[2])
  x=t[-1]
 return parts
if __name__=='__main__':
 gs=extract('sign.svg')
 for g in gs:print(g.area,np.round(g.bounds))
 gg=sh.symmetric_difference_all(gs)
 for y in range(0,95,4):print(''.join('●' if gg.intersects(box(x,y,x+1.8,y+2)) else ' ' for x in range(0,263,3)))
