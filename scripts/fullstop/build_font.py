"""Cuts Fullstop from Ysabeau: the same letters in four weights, with every dot,
full stop, comma and quote redrawn as a big round ball. See README.md.

  python3 scripts/fullstop/build_font.py <folder with the two Ysabeau files> [folder to write to]
"""
import math, os, sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.transformPen import TransformPen
from fontTools import subset
SRC=sys.argv[1]
OUT=sys.argv[2] if len(sys.argv)>2 else os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../src/fonts')
def circle(pen,cx,cy,r,n=8):           # clockwise, all curves
    R=r/math.cos(math.pi/n); on=[(cx+r*math.cos(-2*math.pi*i/n),cy+r*math.sin(-2*math.pi*i/n)) for i in range(n)]
    off=[(cx+R*math.cos(-2*math.pi*(i+.5)/n),cy+R*math.sin(-2*math.pi*(i+.5)/n)) for i in range(n)]
    pen.moveTo(on[0])
    for i in range(n): pen.qCurveTo(off[i],on[(i+1)%n])
    pen.closePath()
def tail(pen,cx,cy,r,slant=0):         # hangs off the ball's right side, sweeps down and left
    L=r*2.15
    pts=lambda x,y:(cx+x*r+slant*(y*r),cy+y*r)
    pen.moveTo(pts(.995,.05)); pen.qCurveTo(pts(1.02,-1.15),pts(.42,-1.95),pts(-.42,-2.5))
    pen.lineTo(pts(-.55,-2.3)); pen.qCurveTo(pts(.25,-1.5),pts(.2,-.6)); pen.closePath()
def contours(gs,n):
    p=DecomposingRecordingPen(gs); gs[n].draw(p); out=[];cur=[]
    for op,a in p.value:
        cur.append((op,a))
        if op=='closePath': out.append(cur);cur=[]
    return out
def box(c):
    pts=[q for op,a in c for q in a if q]; xs=[q[0] for q in pts]; ys=[q[1] for q in pts]; return min(xs),min(ys),max(xs),max(ys)
def replay(c,pen):
    for op,a in c: getattr(pen,op)(*a)
def build(src,wght,style,cssw,r,italic=False):
    f=instantiateVariableFont(TTFont(os.path.join(SRC,src)),{'wght':wght}); cm=f.getBestCmap(); gs=f.getGlyphSet(); glyf=f['glyf']; hmtx=f['hmtx']
    sl=.18 if italic else 0
    new={}
    def dots(n,grow=True,rr=r):
        pen=TTGlyphPen(None); w=gs[n].width; dx=0; cs=contours(gs,n)
        for c in cs:
            x0,y0,x1,y1=box(c)
            if max(x1-x0,y1-y0)<150 and .8<(x1-x0)/(y1-y0)<1.25:
                cx,cy=(x0+x1)/2,(y0+y1)/2
                if y0<10: cy=rr-7
                circle(pen,cx+(rr-(x1-x0)/2 if grow else 0),cy,rr)
            else: replay(c,TransformPen(pen,(1,0,0,1,(rr-45)*.9 if grow else 0,0)))
        new[n]=(pen.glyph(),w+(round(2*(rr-45)) if grow else 0))
    for ch in '.:!?¡¿·…': dots(cm[ord(ch)])
    for ch in 'ij': dots(cm[ord(ch)],False,r*.97)
    for ch in 'äëïöüÄËÏÖÜÿ':
        dots(cm[ord(ch)],False,r*.8)
    per=new[cm[ord('.')]][1]; pc=contours(gs,cm[ord('.')])[0]; px=(box(pc)[0]+box(pc)[2])/2+(r-45)
    def comma(n,balls,w,flip=False,extra=None):
        pen=TTGlyphPen(None)
        for cx,cy in balls:
            if flip:
                t=TransformPen(pen,(-1,0,0,-1,2*cx,2*cy)); circle(t,cx,cy,r*.94); tail(t,cx,cy,r*.94,sl)
            else: circle(pen,cx,cy,r*.94); tail(pen,cx,cy,r*.94,sl)
        if extra: circle(pen,*extra)
        new[n]=(pen.glyph(),round(w))
    base=r-7; comma(cm[ord(',')],[(px,base)],per)
    semi=contours(gs,cm[ord(':')]); top=max((box(c)[1]+box(c)[3])/2 for c in semi)
    comma(cm[ord(';')],[(px,base)],per,extra=(px+sl*top,top,r))
    qy=658-r*.94; qx=px+(50 if italic else -12); d=r*2+58
    comma(cm[ord('’')],[(qx,qy)],per-24); comma(cm[ord('”')],[(qx,qy),(qx+d,qy)],per-24+d)
    fy=658-r*2.3
    comma(cm[ord('‘')],[(qx,fy)],per-24,True); comma(cm[ord('“')],[(qx,fy),(qx+d,fy)],per-24+d,True)
    for n,(g,w) in new.items():
        glyf[n]=g; g.recalcBounds(glyf); hmtx[n]=(w,getattr(g,'xMin',0))
        for i in range(len(g.flags)): g.flags[i]|=(0x40 if i==0 else 0)
    for t in('prep','STAT','gasp'):
        if t in f: del f[t]
    nm=f['name']; fam='Fullstop'; full=f'{fam} {style}'; ps=f'{fam}-{style.replace(" ","")}'
    old=nm.getDebugName(0)
    for rec in list(nm.names):
        if rec.nameID in(16,17,21,22,25) or rec.nameID>255 or rec.nameID in(7,10,11,12,18): nm.removeNames(nameID=rec.nameID)
    for i,v in {0:old+'. Fullstop is a modified version, drawn for ambrosevannier.com.',1:full if cssw not in(400,) else fam,2:'Italic' if italic else 'Regular',3:ps+';1.0',4:full,5:'Version 1.000',6:ps,16:fam,17:style}.items(): nm.setName(v,i,3,1,0x409)
    f['OS/2'].usWeightClass=cssw
    o=subset.Options(); o.flavor='woff2'; o.layout_features=['kern','mark','mkmk','ccmp','locl','liga','calt','onum','lnum','tnum','pnum','frac','case']; o.name_IDs=['*']; o.notdef_outline=True; o.hinting=False
    s=subset.Subsetter(o); s.populate(unicodes=list(range(0x20,0x7f))+list(range(0xa0,0x180))+[0x2013,0x2014,0x2018,0x2019,0x201c,0x201d,0x2022,0x2026,0x2190,0x2191,0x2192,0x2193,0x2197,0x00d7,0x2212,0x1e33,0x1e43]); s.subset(f)
    out=os.path.join(OUT,f'fullstop-{cssw}{"i" if italic else ""}.woff2'); f.flavor='woff2'; f.save(out); print(out,os.path.getsize(out))
R='Ysabeau[wght].ttf'; I='Ysabeau-Italic[wght].ttf'
build(R,270,'Light',300,74); build(R,440,'Regular',400,74); build(R,640,'SemiBold',600,88); build(I,440,'Italic',400,72,True)
