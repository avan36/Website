import { describe, expect, it } from 'vitest';
import { ARRIVALS, arrivalFor, fallbackDrop, judge, plan, simulate, stemOf, variant, type Geo } from '../physics';

/**
 * A stand-in heading at 80px: "Hi, I'm Ambrose" as blocks of ink, with the
 * b taller than its neighbours like a real one, and the full stop's place
 * just past the last letter.
 */
function blocks(size = 80): Geo {
  const s = size / 80;
  const word = "Hi, I'm Ambrose";
  const chars: Geo['chars'] = [];
  const tops: { l: number; r: number; t: number }[] = [];
  let x = 0;
  const baseline = 90 * s;
  for (const ch of word) {
    const w = (ch === ' ' ? 18 : ch === ',' || ch === "'" ? 12 : ch === 'm' ? 62 : 38) * s;
    const h = (ch === ' ' ? 0 : ch === ',' ? 10 : ch === "'" ? 0 : /[HIAb]/.test(ch) || ch === 'i' ? 58 : 38) * s;
    chars.push({ ch, l: x, r: x + w });
    if (h) tops.push({ l: x + 3 * s, r: x + w - 3 * s, t: baseline - h });
    if (ch === "'") tops.push({ l: x + 4 * s, r: x + 8 * s, t: baseline - 58 * s });
    x += w;
  }
  const top = (px: number) => {
    let t = Infinity;
    for (const b of tops) if (px >= b.l && px <= b.r) t = Math.min(t, b.t);
    return t;
  };
  const r = 4.4 * s;
  return {
    s, r, tx: x + 6 * s, ty: baseline - r, top,
    capTop: baseline - 58 * s, firstInk: tops[0].l, lastInk: tops[tops.length - 1].r,
    chars, pageRight: x + 400 * s,
    tittle: { x: chars[1].l + 19 * s, y: baseline - 66 * s, d: 9 * s },
  };
}

describe('the full stop', () => {
  it('takes turns: a different arrival each visit, around and around', () => {
    expect([0, 1, 2, 3, 4, 5].map(arrivalFor)).toEqual(['b', 'hop', 'tittle', 'pendulum', 'b', 'hop']);
    expect(arrivalFor(-1)).toBe('pendulum');
  });

  it('finds the stem of the b as the highest ink in it', () => {
    const geo = blocks();
    const b = geo.chars.find((c) => c.ch === 'b')!;
    const stem = stemOf(geo, 'b')!;
    expect(stem.x).toBeGreaterThan(b.l);
    expect(stem.x).toBeLessThan(b.r);
    expect(stem.y).toBeCloseTo(geo.capTop);
    expect(stemOf(geo, 'z')).toBeNull();
  });

  it('dropped beside its place, it falls, bounces and comes to rest there', () => {
    const geo = blocks();
    const run = fallbackDrop(geo);
    expect(run.homing).toBe(true);
    expect(run.hits.length).toBeGreaterThan(0);
    const end = run.frames[run.frames.length - 1];
    expect(end).toEqual({ x: geo.tx, y: geo.ty, a: 0, sa: 1, sb: 1 });
    // the frame before the last is already there: no jump at the end
    const prev = run.frames[run.frames.length - 2];
    expect(Math.abs(prev.x - geo.tx)).toBeLessThan(0.5);
    expect(Math.abs(prev.y - geo.ty)).toBeLessThan(0.5);
  });

  it('never sinks into a letter', () => {
    const geo = blocks();
    const run = simulate(geo, variant('b', geo));
    for (const f of run.frames.slice(0, -1)) {
      const t = Math.min(geo.top(f.x), geo.ty + geo.r);
      // the centre stays above the ink by about its radius, give or take one step of travel
      expect(f.y).toBeLessThan(t + 1);
    }
  });

  it('a run that never comes home scores as a failure', () => {
    const geo = blocks();
    const run = simulate(geo, { ...variant('b', geo), x: -1000, maxT: 1 });
    expect(judge(geo, run)).toBe(-1e9);
  });

  for (const size of [80, 64, 38]) {
    it(`every arrival ends at rest in its place at ${size}px, in under 12 seconds`, () => {
      const geo = blocks(size);
      for (const name of ARRIVALS) {
        const p = plan(name, geo);
        const end = p.frames[p.frames.length - 1];
        expect(end.x, name).toBe(geo.tx);
        expect(end.y, name).toBe(geo.ty);
        expect(p.t, name).toBeLessThan(12);
        for (const f of p.frames) {
          expect(Number.isFinite(f.x) && Number.isFinite(f.y) && Number.isFinite(f.sa) && Number.isFinite(f.sb), name).toBe(true);
          expect(f.x, name).toBeLessThan(geo.pageRight);
        }
      }
    });
  }

  it('plays the same way for the same letters', () => {
    const a = plan('hop', blocks()), b = plan('hop', blocks());
    expect(a.frames.length).toBe(b.frames.length);
    expect(a.frames[100]).toEqual(b.frames[100]);
  });

  it('the pendulum swings on its thread, then lets go', () => {
    const geo = blocks();
    const p = plan('pendulum', geo);
    expect(p.thread[0]).not.toBeNull();
    expect(p.snapT).not.toBeNull();
    expect(p.thread[p.thread.length - 1]).toBeNull();
  });

  it('without an i to take the dot from, the tittle falls back to the b', () => {
    const geo = { ...blocks(), tittle: undefined };
    expect(plan('tittle', geo).cfg.hold).toBeUndefined();
  });
});
