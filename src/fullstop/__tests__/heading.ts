// "Hi, I’m Ambrose" in the real Fullstop, as `measure.ts` reads it in Chromium
// (each letter's ink as runs of pixels, row by row), so tests throw the ball
// at the letters visitors see. `node scripts/fullstop/letters.mjs` writes them.
import { fieldOf, type Field } from '../field';
import type { Geo } from '../physics';
import data from './letters.json';

const glyph = (ch: string): Field => {
  const g = (data.glyphs as Record<string, { w: number; h: number; ox: number; oy: number; first: number; rows: string }>)[ch];
  const bits = new Uint8Array(g.w * g.h);
  g.rows.split(',').forEach((row, j) => {
    const n = row ? row.split(' ').map(Number) : [];
    for (let i = 0; i < n.length; i += 2) bits.fill(1, (g.first + j) * g.w + n[i], (g.first + j) * g.w + n[i] + n[i + 1]);
  });
  return fieldOf({ ...g, res: 2, bits });
};

export function heading(dotless = false): Geo {
  const seen = new Map<string, Field>();
  const get = (ch: string) => { if (!seen.has(ch)) seen.set(ch, glyph(ch)); return seen.get(ch)!; };
  return {
    r: data.r, tx: data.tx, ty: data.ty, tittle: dotless ? data.tittle : undefined,
    letters: (data.letters as [string, number, number][]).map(([ch, l, r]) => ({ ch, l, r, field: ch === ' ' ? null : get(ch === 'i' && dotless ? '\u0131' : ch) })),
  };
}
