# The signature

The home page's signature is "Ambrose" in Mrs Saint Delafield, revealed along
a pen path so it writes itself in. These scripts make
`src/components/letter/signature.ts` from the font:

1. `shape.py` shapes "Ambrose" with HarfBuzz and writes the glyph outlines.
2. `trace.py` rasterizes them, skeletonizes the strokes and builds a graph.
3. `order.py` walks that graph the way a pen would: left to right, carrying on
   in the smoothest direction at each crossing, lifting where it turns sharply.
   It also draws `order.png`, numbered, to check the order by eye.
4. `emit.py` simplifies the pen path and writes the TypeScript, with each
   stroke's delay and duration (a pen is quicker on long strokes).

Run them in order from a scratch folder (they write their working files to the
current folder):

```sh
pip install fonttools uharfbuzz scikit-image scipy cairosvg pillow
d=$(mktemp -d) && cd "$d" && for s in shape trace order emit; do python3 ~/Website/scripts/signature/$s.py; done
```
