// Reads the heading's letters from the real glyphs. They are always drawn at
// 80px, whatever size the screen shows, so the physics sees the same letters
// everywhere and only the last step, `toPage`, depends on the screen.
import { fieldOf, type Field, type Ink } from './field';
import type { Geo, Letter } from './physics';

const SIZE = 80;
const RES = 2;
const PAD = 14;
const DOTLESS = '\u0131';

/** The ink of one letter at 80px, with room around it. `above` keeps only the ink higher than that. */
export function inkOf(ch: string, font: string, above = Infinity): Ink | null {
  const c = document.createElement('canvas');
  const probe = c.getContext('2d')!;
  probe.font = font;
  const side = 24, up = 84, down = 32;
  c.width = (Math.ceil(probe.measureText(ch).width) + side * 2) * RES; c.height = (up + down) * RES;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.scale(RES, RES); ctx.font = font; ctx.fillStyle = '#000'; ctx.fillText(ch, side, up);
  const d = ctx.getImageData(0, 0, c.width, c.height).data;
  const lim = above === Infinity ? c.height : Math.floor((above + up) * RES) - 2;
  let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
  for (let y = 0; y < lim; y++) for (let x = 0; x < c.width; x++) {
    if (d[(y * c.width + x) * 4 + 3] > 127) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  if (x1 < 0) return null;
  const p = PAD * RES, w = x1 - x0 + 1 + 2 * p, h = y1 - y0 + 1 + 2 * p, bits = new Uint8Array(w * h);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (d[(y * c.width + x) * 4 + 3] > 127) bits[(y - y0 + p) * w + x - x0 + p] = 1;
  return { w, h, res: RES, ox: (x0 - p) / RES - side, oy: (y0 - p) / RES - up, bits };
}

/** The middle of the ink and its size, without the padding. */
const middle = (k: Ink) => ({ x: k.ox + k.w / 2 / k.res, y: k.oy + k.h / 2 / k.res, d: ((k.w + k.h) / 2 / k.res) - 2 * PAD });

const fields = new Map<string, Field | null>();

/** The heading as the physics sees it. `dotless` is the index of an i whose dot is the ball. */
export function readHeading(text: string[], h1: HTMLElement, dotless = -1): Geo {
  const cs = getComputedStyle(h1);
  const font = `${cs.fontStyle} ${cs.fontWeight} ${SIZE}px ${cs.fontFamily}`;
  const spacing = ((parseFloat(cs.letterSpacing) || 0) / parseFloat(cs.fontSize)) * SIZE;
  const probe = document.createElement('canvas').getContext('2d')!;
  probe.font = font;
  let x = 0;
  const letters: Letter[] = text.map((ch, i) => {
    const l = x, shown = i === dotless ? DOTLESS : ch;
    x += probe.measureText(shown).width + spacing;
    const key = shown + font;
    if (!fields.has(key)) { const ink = shown.trim() ? inkOf(shown, font) : null; fields.set(key, ink && fieldOf(ink)); }
    return { ch, l, r: x, field: fields.get(key)! };
  });
  const dot = middle(inkOf('.', font)!);
  const geo: Geo = { letters, r: dot.d / 2, tx: x + dot.x, ty: dot.y };
  if (dotless >= 0) {
    const stem = inkOf(DOTLESS, font), t = stem && inkOf('i', font, stem.oy + PAD);
    if (t) { const m = middle(t); geo.tittle = { x: letters[dotless].l + m.x, y: m.y, d: m.d }; }
  }
  return geo;
}

export interface Place {
  /** Screen px per unit. */
  s: number;
  x: (u: number) => number;
  y: (u: number) => number;
  /** The edges of what the visitor can see, in units. */
  page: { left: number; right: number; top: number; bottom: number };
}

/** Where the heading is on this screen: units to px inside `box`. `mark` is an empty box on the baseline. */
export function toPage(box: HTMLElement, h1: HTMLElement, first: HTMLElement, mark: HTMLElement): Place {
  const b = box.getBoundingClientRect(), s = parseFloat(getComputedStyle(h1).fontSize) / SIZE;
  const ox = first.getBoundingClientRect().left - b.left, oy = mark.getBoundingClientRect().top - b.top;
  return {
    s, x: (u) => ox + u * s, y: (u) => oy + u * s,
    page: { left: -(b.left + ox) / s, right: (document.documentElement.clientWidth - b.left - ox) / s, top: -(b.top + oy) / s, bottom: (innerHeight - b.top - oy) / s },
  };
}
