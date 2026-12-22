import uharfbuzz as hb, json
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
path=__import__('os').path.join(__import__('os').path.dirname(__file__),'../../node_modules')+'/@fontsource/mrs-saint-delafield/files/mrs-saint-delafield-latin-400-normal.woff'
f=TTFont(path); f.flavor=None; f.save('msd.ttf')
blob=hb.Blob.from_file_path('msd.ttf'); face=hb.Face(blob); font=hb.Font(face)
buf=hb.Buffer(); buf.add_str('Ambrose'); buf.guess_segment_properties()
hb.shape(font,buf,{"kern":True,"liga":True,"calt":True})
gs=f.getGlyphSet(); order=f.getGlyphOrder()
x=0; ds=[]; minx=1e9;maxx=-1e9
from fontTools.pens.boundsPen import BoundsPen
bp_all=[]
for info,pos in zip(buf.glyph_infos,buf.glyph_positions):
  n=order[info.codepoint]
  pen=SVGPathPen(gs); tp=TransformPen(pen,(1,0,0,-1,x+pos.x_offset,-pos.y_offset)); gs[n].draw(tp)
  ds.append(pen.getCommands())
  bp=BoundsPen(gs); gs[n].draw(TransformPen(bp,(1,0,0,-1,x+pos.x_offset,-pos.y_offset)))
  bp_all.append(bp.bounds)
  print(n,pos.x_advance,pos.x_offset,bp.bounds)
  x+=pos.x_advance
b=[min(v[0] for v in bp_all if v),min(v[1] for v in bp_all if v),max(v[2] for v in bp_all if v),max(v[3] for v in bp_all if v)]
print('bounds',b)
json.dump({'ds':ds,'bounds':b},open('shaped.json','w'))
pad=20
vb=f"{b[0]-pad} {b[1]-pad} {b[2]-b[0]+2*pad} {b[3]-b[1]+2*pad}"
open('sig.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" width="{(b[2]-b[0]+2*pad)/2}"><rect x="{b[0]-pad}" y="{b[1]-pad}" width="100%" height="100%" fill="#f6f1e7"/><path d="{" ".join(ds)}" fill="#2f3d6b"/></svg>')
