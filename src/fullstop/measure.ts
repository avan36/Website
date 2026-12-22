// Reads the heading's outline from the real glyphs, where the browser placed
// them: each letter is drawn on a canvas at its own x, and the top of the ink
// is taken at every half pixel. The physics in `physics.ts` only sees that.
import type { Geo, Glyph } from './physics';

const RASTER = 2;
const ALPHA = 110;

interface Box { cx: number; cy: number; w: number; h: number; top: number }

/** Where the ink of `text` sits relative to its baseline and left edge. */
function inkBox(text: string, font: string, fontSize: number, above = Infinity): Box | null {
  const pad = Math.ceil(fontSize * 0.3);
  const probe = document.createElement('canvas').getContext('2d')!;
  probe.font = font;
  const w = Math.ceil(probe.measureText(text).width + pad * 2), h = Math.ceil(fontSize * 1.8), by = fontSize * 1.3;
  const c = document.createElement('canvas');
  c.width = w * RASTER; c.height = h * RASTER;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.scale(RASTER, RASTER); ctx.font = font; ctx.fillStyle = '#000'; ctx.fillText(text, pad, by);
  const d = ctx.getImageData(0, 0, c.width, c.height).data, W = c.width;
  const lim = Math.min(c.height, above === Infinity ? Infinity : Math.floor((above + by) * RASTER) - 2);
  let minX = 1e9, maxX = -1, minY = 1e9, maxY = -1;
  for (let y = 0; y < lim; y++) for (let x = 0; x < W; x++) {
    if (d[(y * W + x) * 4 + 3] > ALPHA) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  }
  if (maxX < 0) return null;
  return { cx: (minX + maxX + 1) / 2 / RASTER - pad, cy: (minY + maxY + 1) / 2 / RASTER - by, w: (maxX - minX + 1) / RASTER, h: (maxY - minY + 1) / RASTER, top: minY / RASTER - by };
}

export interface Parts {
  /** The box everything is measured from: the ball, thread and dot are placed inside it. */
  box: HTMLElement;
  chars: HTMLElement[];
  stop: HTMLElement;
  /** A zero-size inline box at the baseline. */
  mark: HTMLElement;
  /** Index of a char showing a dotless i, whose dot is the one that jumps. */
  dotless?: number;
}

export function measure(parts: Parts): Geo & { font: string; els: HTMLElement[] } {
  const hr = parts.box.getBoundingClientRect();
  const rel = (r: DOMRect) => ({ l: r.left - hr.left, t: r.top - hr.top, r: r.right - hr.left });
  const cs = getComputedStyle(parts.chars[0]);
  const fontSize = parseFloat(cs.fontSize);
  const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const baseline = rel(parts.mark.getBoundingClientRect()).t;
  const chars: Glyph[] = parts.chars.map((el) => {
    const q = rel(el.getBoundingClientRect());
    return { ch: el.dataset.ch ?? el.textContent ?? '', l: q.l, r: q.r };
  });

  const x0 = chars[0].l - 20, x1 = chars[chars.length - 1].r + 20;
  const W = Math.ceil((x1 - x0) * RASTER), H = Math.ceil(fontSize * 1.8 * RASTER), by = fontSize * 1.3;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.scale(RASTER, RASTER); ctx.font = font; ctx.fillStyle = '#000';
  for (const q of chars) if (q.ch.trim()) ctx.fillText(q.ch, q.l - x0, by);
  const d = ctx.getImageData(0, 0, W, H).data;
  const tops = new Float32Array(W);
  let capTop = Infinity, firstInk = Infinity, lastInk = -Infinity;
  for (let cx = 0; cx < W; cx++) {
    tops[cx] = Infinity;
    for (let ry = 0; ry < H; ry++) if (d[(ry * W + cx) * 4 + 3] > ALPHA) { tops[cx] = baseline + ry / RASTER - by; break; }
    if (tops[cx] < Infinity) {
      const gx = x0 + cx / RASTER;
      if (gx < firstInk) firstInk = gx;
      lastInk = gx;
      if (tops[cx] < capTop) capTop = tops[cx];
    }
  }

  const dot = inkBox('.', font, fontSize)!;
  const r = (dot.w + dot.h) / 4;
  // A gap narrower than the dot gets a bridge, so it can't wedge itself between two letters.
  const maxGap = 2.6 * r * RASTER;
  for (let i0 = 0; i0 < W;) {
    if (tops[i0] !== Infinity) { i0++; continue; }
    let i1 = i0;
    while (i1 < W && tops[i1] === Infinity) i1++;
    if (i0 > 0 && i1 < W && i1 - i0 < maxGap) { const lo = Math.max(tops[i0 - 1], tops[i1]); for (let k = i0; k < i1; k++) tops[k] = lo; }
    i0 = i1;
  }
  const top = (x: number) => { const i = Math.round((x - x0) * RASTER); return i < 0 || i >= W ? Infinity : tops[i]; };

  let tittle: Geo['tittle'];
  if (parts.dotless !== undefined) {
    // the dot is the part of an i above the top of a dotless one
    const stem = inkBox('\u0131', font, fontSize);
    const t = stem && inkBox('i', font, fontSize, stem.top);
    const q = chars[parts.dotless];
    if (t && q) tittle = { x: q.l + t.cx, y: baseline + t.cy, d: (t.w + t.h) / 2 };
  }

  const pageRight = document.documentElement.clientWidth - hr.left;
  return {
    s: fontSize / 80, r, tx: rel(parts.stop.getBoundingClientRect()).l + dot.cx, ty: baseline + dot.cy,
    top, capTop, firstInk, lastInk, chars, pageRight, tittle, font, els: parts.chars,
  };
}
