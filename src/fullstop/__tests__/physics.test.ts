import { describe, expect, it } from 'vitest';
import { ARRIVALS, arrivalFor, landed, plan, RECIPES, touched } from '../arrivals';
import { distance, fieldOf } from '../field';
import { before, simulate, type Geo, type Launch } from '../physics';
import { heading } from './heading';

const plain = heading(), dotless = heading(true);
const geoFor = (name: string) => (name === 'tittle' ? dotless : plain);
/** How far the ball's centre is from the nearest ink, with the letters standing still. */
const clear = (geo: Geo, x: number, y: number) => Math.min(...geo.letters.map((c) => (c.field ? distance(c.field, x - c.l, y) : Infinity)));

describe('the shape of a letter', () => {
  it('is measured from the edge of its ink, in every direction', () => {
    const w = 40, h = 40, bits = new Uint8Array(w * h);
    for (let y = 16; y < 24; y++) for (let x = 16; x < 24; x++) bits[y * w + x] = 1;
    const f = fieldOf({ w, h, res: 2, ox: 0, oy: 0, bits });
    expect(distance(f, 5, 10)).toBeCloseTo(3, 1);
    expect(distance(f, 10, 5)).toBeCloseTo(3, 1);
    expect(distance(f, 15, 15)).toBeCloseTo(Math.hypot(3, 3), 0);
    expect(distance(f, 10, 10)).toBe(0);
    expect(distance(f, -50, 10)).toBe(Infinity);
  });
});

describe('the ball', () => {
  const drop = (x: number, more: Partial<Launch> = {}) => simulate(plain, { x, y: -300, vx: 0, vy: 0, ...more });

  it('never bounces where there is nothing: beside the heading it just falls', () => {
    for (const x of [-60, -20, plain.tx + 120]) {
      const run = drop(x);
      expect(run.hits).toEqual([]);
      expect(run.rest).toBeNull();
      expect(run.frames.at(-1)!.y).toBeGreaterThan(40);
    }
  });

  it('bounces off a letter, lower each time, and the letter gives', () => {
    const run = drop(140);
    expect(plain.letters[run.hits[0].letter].ch).toBe('I');
    expect(run.leans.has(run.hits[0].letter)).toBe(true);
    const after = run.frames.filter((f) => f.t > run.hits[0].t);
    expect(Math.min(...after.map((f) => f.y))).toBeGreaterThan(-300);
    expect(Math.min(...after.map((f) => f.y))).toBeLessThan(run.hits[0].y - 40);
  });

  it('bounces off the side of a letter too', () => {
    const b = plain.letters.findIndex((c) => c.ch === 'b');
    const run = simulate(plain, { x: 430, y: -52, vx: -500, vy: -60 });
    expect(run.hits[0].letter).toBe(b);
    const next = run.frames.find((f) => f.t > run.hits[0].t + 0.05)!;
    expect(next.x).toBeGreaterThan(run.hits[0].x);
  });

  it('flies in from off the page, joining the throw without a jump', () => {
    const launch = { x: 0, y: -80, vx: 400, vy: 100 };
    const page = { left: -340, right: 900, top: -290, bottom: 500 };
    const flight = before(launch, page, plain.r);
    expect(flight[0].x < page.left || flight[0].y > page.bottom || flight[0].y < page.top).toBe(true);
    const last = flight.at(-1)!;
    expect(last.t).toBeCloseTo(-1 / 60);
    expect(Math.hypot(last.x - launch.x, last.y - launch.y)).toBeLessThan(8);
  });
});

describe('the ten arrivals', () => {
  it('take turns: a different one each visit, around and around', () => {
    expect(ARRIVALS).toHaveLength(10);
    expect(new Set(ARRIVALS.map((_, i) => arrivalFor(i))).size).toBe(10);
    expect(arrivalFor(10)).toBe(ARRIVALS[0]);
    expect(arrivalFor(-1)).toBe(ARRIVALS[9]);
  });

  for (const name of ARRIVALS) {
    describe(name, () => {
      const geo = geoFor(name), run = plan(name, geo);

      it('lands on the first throw, in good time', () => {
        expect(run.tries).toBe(1);
        expect(run.t).toBeLessThan(7);
      });

      it('meets a letter before anything else', () => {
        expect(run.hits[0].letter).toBeGreaterThanOrEqual(0);
        expect(touched(run).length).toBeGreaterThan(0);
      });

      it('ends exactly in its place, without a jump', () => {
        expect(run.frames.at(-1)).toMatchObject({ x: geo.tx, y: geo.ty, sa: 1, sb: 1 });
        const prev = run.frames.at(-2)!;
        expect(Math.hypot(prev.x - geo.tx, prev.y - geo.ty)).toBeLessThan(0.6);
      });

      it('moves smoothly and never through a letter', () => {
        run.frames.forEach((f, i) => {
          expect([f.t, f.x, f.y, f.a, f.sa, f.sb].every(Number.isFinite)).toBe(true);
          if (i) {
            const p = run.frames[i - 1];
            expect(f.t).toBeGreaterThan(p.t);
            expect(Math.hypot(f.x - p.x, f.y - p.y)).toBeLessThan(32);
          }
          // A letter that dips takes the ball down with it, so look only where none has moved.
          const moving = [...run.leans.values()].some((l) => Math.abs(l[i]?.y ?? 0) > 0.5);
          if (!moving && !(run.launch.crouch && f.t < run.launch.crouch.time + 0.1)) expect(clear(geo, f.x, f.y), `at ${f.t}`).toBeGreaterThan(geo.r - 2.2);
        });
      });

      it('has a clear way in, on a desktop and on a phone', () => {
        if (run.launch.thread || run.launch.crouch) return;
        for (const page of [{ left: -348, right: 932, top: -294, bottom: 506 }, { left: -108, right: 692, top: -308, bottom: 1334 }]) {
          for (const f of before(run.launch, page, geo.r)) expect(clear(geo, f.x, f.y)).toBeGreaterThan(geo.r);
        }
      });

      it('still lands when the letters are a hair different, as in another browser', () => {
        for (const d of [-0.15, 0.1, 0.2]) {
          const other: Geo = { ...geo, r: geo.r + d / 4, letters: geo.letters.map((c, i) => ({ ...c, l: c.l + d * Math.sin(i * 2.4), r: c.r + d * Math.sin(i * 2.4) })) };
          expect(plan(name, other).tries).toBeGreaterThan(0);
        }
      });
    });
  }

  it('play the same way for the same letters', () => {
    expect(plan('lob', plain).frames).toEqual(plan('lob', heading()).frames);
  });

  it('without an i to take the dot from, the tittle becomes the drop', () => {
    expect(plan('tittle', plain).launch.crouch).toBeUndefined();
  });

  it('a throw that misses does not count, and with none left the dot simply drops into place', () => {
    const miss = simulate(plain, { x: -100, y: -300, vx: 0, vy: 0 });
    expect(landed(plain, 'drop', miss)).toBe(false);
    const run = plan('drop', plain, 0);
    expect(run.tries).toBe(0);
    expect(run.frames.at(-1)).toMatchObject({ x: plain.tx, y: plain.ty });
    expect(RECIPES.drop.known).toHaveLength(RECIPES.drop.range.length);
  });
});
