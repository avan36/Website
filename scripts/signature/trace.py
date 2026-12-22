import json, math, numpy as np, cairosvg, io
from PIL import Image
from skimage.morphology import skeletonize
from scipy.ndimage import distance_transform_edt, label
J=json.load(open('shaped.json')); b=J['bounds']; pad=40
S=0.5  # px per unit
W=int((b[2]-b[0]+2*pad)*S); H=int((b[3]-b[1]+2*pad)*S)
ox=b[0]-pad; oy=b[1]-pad
svg=f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="{ox} {oy} {W/S} {H/S}"><rect x="{ox}" y="{oy}" width="{W/S}" height="{H/S}" fill="#fff"/><path d="{" ".join(J["ds"])}" fill="#000"/></svg>'
png=cairosvg.svg2png(bytestring=svg.encode())
im=np.array(Image.open(io.BytesIO(png)).convert('L'))<128
dt=distance_transform_edt(im)
sk=skeletonize(im)
print('size',W,H,'max half-width px',dt.max(), 'p95', np.percentile(dt[sk],95))
ys,xs=np.nonzero(sk); P=set(zip(ys.tolist(),xs.tolist()))
N8=[(-1,-1),(-1,0),(-1,1),(0,-1),(0,1),(1,-1),(1,0),(1,1)]
def nb(p): return [(p[0]+a,p[1]+c) for a,c in N8 if (p[0]+a,p[1]+c) in P]
deg={p:len(nb(p)) for p in P}
nodes={p for p in P if deg[p]!=2}
# cluster junction pixels
cid={}; clusters=[]
for p in nodes:
  if p in cid: continue
  st=[p]; cid[p]=len(clusters); cl=[p]
  while st:
    q=st.pop()
    for r in nb(q):
      if r in nodes and r not in cid: cid[r]=cid[p]; cl.append(r); st.append(r)
  clusters.append(cl)
cen=[(sum(q[0] for q in c)/len(c), sum(q[1] for q in c)/len(c)) for c in clusters]
isend=[len(c)==1 and deg[c[0]]==1 for c in clusters]
# trace edges
edges=[]; used=set()
for ci,c in enumerate(clusters):
  for p in c:
    for q in nb(p):
      if q in nodes or (p,q) in used: continue
      path=[p,q]; used.add((p,q)); prev=p; cur=q
      while cur not in nodes:
        nx=[r for r in nb(cur) if r!=prev and r!=path[-2]]
        nx=[r for r in nx if not (r in nodes and cid[r]==ci and len(path)<3)] or nx
        if not nx: break
        # prefer non-node continuation
        r=nx[0]; prev,cur=cur,r; path.append(cur)
        if len(path)>20000: break
      if cur in nodes:
        used.add((path[-1],path[-2]))
        edges.append({'a':ci,'b':cid[cur],'pts':path})
# dedupe edges (same pixel set)
seen=set(); E=[]
for e in edges:
  k=frozenset(e['pts'][1:-1]) if len(e['pts'])>2 else frozenset(e['pts'])
  if k in seen: continue
  seen.add(k); E.append(e)
# pure cycles (no nodes)
rest=P-set(q for e in E for q in e['pts'])-nodes
lab={}
print('clusters',len(clusters),'edges',len(E),'leftover px',len(rest))
def length(pts): return sum(math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]) for i in range(1,len(pts)))
# prune short spurs
halfw=float(np.percentile(dt[sk],95))
def degc(ci,Es): return sum((e['a']==ci)+(e['b']==ci) for e in Es)
for it in range(2):
  keep=[]
  for e in E:
    L=length(e['pts']); ea=degc(e['a'],E)==1; eb=degc(e['b'],E)==1
    if (ea or eb) and not (ea and eb) and L<halfw*2.2: continue
    keep.append(e)
  E=keep
print('after prune',len(E))
json.dump({'E':[{'a':e['a'],'b':e['b'],'pts':e['pts']} for e in E],'cen':cen,'S':S,'ox':ox,'oy':oy,'W':W,'H':H,'halfw':halfw,'maxhw':float(dt.max())},open('graph.json','w'))
