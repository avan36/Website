import json, math
G=json.load(open('graph.json')); E=G['E']; cen=G['cen']
for i,e in enumerate(E): e['id']=i; e['pts']=[(p[1],p[0]) for p in e['pts']]  # x,y
def L(pts): return sum(math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]) for i in range(1,len(pts)))
inc={}
for e in E: inc.setdefault(e['a'],[]).append(e); inc.setdefault(e['b'],[]).append(e)
deg={n:len(v) for n,v in inc.items()}
def oriented(e,frm):
  return e['pts'] if e['a']==frm else e['pts'][::-1]
def dirv(pts,k=10):
  a=pts[0]; b=pts[min(k,len(pts)-1)]; d=math.hypot(b[0]-a[0],b[1]-a[1]) or 1; return ((b[0]-a[0])/d,(b[1]-a[1])/d)
visited=set(); strokes=[]
def other(e,n): return e['b'] if e['a']==n else e['a']
while len(visited)<len(E):
  un=[e for e in E if e['id'] not in visited]
  # start: leftmost unvisited edge; begin at its end that is a terminal if possible, else left end
  e0=min(un,key=lambda e:min(p[0] for p in e['pts']))
  ends=[e0['a'],e0['b']]
  term=[n for n in ends if deg[n]==1]
  start=min(term or ends,key=lambda n:cen[n][1]*0+cen[n][0]) if term else min(ends,key=lambda n:cen[n][0])
  # walk
  cur=start; stroke=[]; e=e0; incoming=None
  while e is not None:
    pts=oriented(e,cur); visited.add(e['id']); stroke+=pts if not stroke else pts[1:]
    cur=other(e,cur); incoming=dirv(pts[::-1])  # direction arriving: from end backward reversed
    incoming=(-incoming[0],-incoming[1])
    cand=[f for f in inc.get(cur,[]) if f['id'] not in visited]
    if not cand: break
    def turn(f):
      d=dirv(oriented(f,cur)); return -(d[0]*incoming[0]+d[1]*incoming[1])
    e=min(cand,key=turn)
    if turn(e)>0.6: break  # too sharp: lift the pen
  strokes.append(stroke)
print(len(strokes),[round(L(s)) for s in strokes])
json.dump(strokes,open('strokes.json','w'))
# debug image
from PIL import Image, ImageDraw
import colorsys
im=Image.open('sig.png') if False else Image.new('RGB',(G['W'],G['H']),'white')
d=ImageDraw.Draw(im)
for i,s in enumerate(strokes):
  c=tuple(int(255*v) for v in colorsys.hsv_to_rgb(i/len(strokes)*0.85,0.9,0.85))
  d.line(s,fill=c,width=3); d.ellipse([s[0][0]-5,s[0][1]-5,s[0][0]+5,s[0][1]+5],fill=c); d.text((s[0][0]+6,s[0][1]-14),str(i),fill=c)
im.save('order.png')
