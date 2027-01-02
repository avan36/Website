// The ten ways the full stop can arrive. Each one is only a throw: where the
// ball starts, how fast, and which letters play along. The engine does the
// rest. Like a trick shot, a throw is tried until it lands: `plan` starts from
// numbers known to work and changes them a little until the ball comes to rest
// where the full stop goes.
import { across, DRAG, G, onTop, simulate, type Geo, type Launch, type Letter, type Run, type Throw } from './physics';

export const ARRIVALS = ['drop', 'skip', 'tittle', 'volley', 'pendulum', 'backboard', 'trampoline', 'lob', 'stuck', 'juggle'] as const;
export type Arrival = (typeof ARRIVALS)[number];

/** Which arrival a visit gets: the next one in turn. */
export const arrivalFor = (visit: number): Arrival => ARRIVALS[((visit % ARRIVALS.length) + ARRIVALS.length) % ARRIVALS.length];

interface Recipe {
  /** The numbers that can change, each between two limits. */
  range: [number, number][];
  /** Numbers that land it, found by trying many (80px Fullstop). */
  known: number[];
  launch: (geo: Geo, p: number[]) => Launch;
  /** How much of its speed a letter may give back: more than 1 only where the letters are playing. */
  give?: number;
  /** Which run to accept, beyond coming to rest in the right place. */
  good: (geo: Geo, run: Run) => boolean;
}

/** The nth letter `ch`. */
const find = (geo: Geo, ch: string, nth = 0) => {
  const all = geo.letters.map((c, i) => (c.ch === ch ? i : -1)).filter((i) => i >= 0);
  return all[Math.min(nth, all.length - 1)] ?? geo.letters.length - 1;
};
const at = (c: Letter, k: number) => c.l + (c.r - c.l) * k;
/** Which letters it touched, in order, without repeats in a row. */
export const touched = (run: Run) => run.hits.map((h) => h.letter).filter((l, i, a) => l >= 0 && l !== a[i - 1]);
const different = (run: Run) => new Set(touched(run)).size;
/** Where it sat still for a good while on the way, if it did. */
const paused = (run: Run) => {
  for (let i = 30; i < run.frames.length; i++) {
    const a = run.frames[i - 30], b = run.frames[i];
    if (b.y < -20 && Math.hypot(b.x - a.x, b.y - a.y) < 0.5) return b.x;
  }
  return NaN;
};
/** Where to land on the letters whose tops are thin: the right stem of the H, and the tall stem of the b. */
const STEM_H = 0.84, STEM_B = 0.22;
/** Above the top of the page on every screen. */
const HIGH = -345;

/** A chain of letters heading the ball on, from one to the next, then home. */
function chain(geo: Geo, steps: { letter: number; k: number; give: number }[], last: number, back: number): Throw[] {
  return steps.map(({ letter, give }, i) => {
    const next = steps[i + 1];
    return { letter, give, back, aim: next ? onTop(geo, at(geo.letters[next.letter], next.k)) : { x: geo.tx + last, y: geo.ty } };
  });
}

/** The last letter to touch it sends it home, with the backspin that makes a ball stop where it lands. */
const home = (geo: Geo, letter: number, give: number, last: number, back: number): Throw => ({ letter, give, back, aim: { x: geo.tx + last, y: geo.ty } });

/** Thrown in over the top of the page, so that it comes down on `to`. Never from below: things fall. */
function tossed(to: { x: number; y: number }, vx: number, vy: number): Launch {
  let y = HIGH, v = vy, t = 0;
  while (y < to.y) { v += (G - DRAG * v) / 480; y += v / 480; t += 1 / 480; }
  return { x: to.x - (vx * (1 - Math.exp(-DRAG * t))) / DRAG, y: HIGH, vx, vy };
}

export const RECIPES: Record<Arrival, Recipe> = {
  // Straight down onto the b, then down the rest of the word like stairs.
  drop: {
    range: [[360, 392], [-60, 60], [0, 300], [0.5, 0.87], [-6, 12], [1, 2]],
    known: [365.642, 29.24, 11.741, 0.589, 2.385, 1.825],
    launch: (geo, [x, vx, vy, up, last, back]) => ({ x, y: HIGH, vx, vy, throws: [home(geo, find(geo, 's'), up, last, back)] }),
    good: (geo, run) => run.hits[0].letter === find(geo, 'b') && different(run) >= 3,
  },
  // In at a slant, then along the tops in quick hops, each lower than the last.
  skip: {
    range: [[0.78, 0.9], [120, 420], [0, 100], [0.55, 0.75], [0.78, 0.88], [0.78, 0.88], [0.78, 0.88], [0.78, 0.88], [0.14, 0.3], [0.7, 0.88], [0.3, 0.7], [0.6, 0.88], [-6, 12], [1, 2]],
    known: [0.82, 364.133, 13.723, 0.721, 0.848, 0.874, 0.87, 0.821, 0.145, 0.778, 0.57, 0.634, 8.015, 1.708],
    launch: (geo, [k, vx, vy, a, b, c, d, e, kb, f, ko, h, last, back]) => ({
      ...tossed(onTop(geo, at(geo.letters[0], k)), vx, vy),
      throws: chain(geo, [
        { letter: 0, k, give: a }, { letter: find(geo, 'I'), k: 0.5, give: b }, { letter: find(geo, 'm'), k: 0.5, give: c },
        { letter: find(geo, 'A'), k: 0.5, give: d }, { letter: find(geo, 'b'), k: kb, give: e }, { letter: find(geo, 'o'), k: ko, give: f }, { letter: find(geo, 'e'), k: 0.5, give: h },
      ], last, back),
    }),
    good: (geo, run) => run.hits[0].letter === 0 && different(run) >= 6,
  },
  // The dot of the i crouches and leaps off. A new one grows back.
  tittle: {
    range: [[560, 780], [0.7, 0.88], [0.7, 0.88], [0.14, 0.3], [0.7, 0.88], [0.3, 0.7], [0.6, 0.88], [-6, 12], [1, 2]],
    known: [765.109, 0.73, 0.782, 0.237, 0.859, 0.399, 0.787, 8.736, 1.476],
    launch: (geo, [up, a, b, kb, c, ko, d, last, back]) => {
      const from = geo.tittle!, i = find(geo, 'i'), m = find(geo, 'm');
      return {
        x: from.x, y: from.y, vx: across(from, up, onTop(geo, at(geo.letters[m], 0.5))), vy: -up,
        crouch: { time: 1, size: from.d / (2 * geo.r), letter: i },
        throws: chain(geo, [
          { letter: m, k: 0.5, give: a }, { letter: find(geo, 'A'), k: 0.5, give: b },
          { letter: find(geo, 'b'), k: kb, give: c }, { letter: find(geo, 'o'), k: ko, give: d },
        ], last, back),
      };
    },
    good: (_, run) => different(run) >= 3,
  },
  // Every other letter heads it on to the next.
  volley: {
    range: [[0.5, 0.75], [0.8, 1.08], [0.8, 1.08], [0.8, 1.08], [0.8, 1.08], [-6, 12], [0.3, 0.7], [1, 2]],
    known: [0.543, 0.933, 0.923, 0.947, 1.014, -2.67, 0.478, 1.261],
    launch: (geo, p) => {
      const steps = [
        { letter: find(geo, 'H'), k: STEM_H, give: p[0] }, { letter: find(geo, 'I'), k: 0.5, give: p[1] },
        { letter: find(geo, 'A'), k: 0.5, give: p[2] }, { letter: find(geo, 'b'), k: STEM_B, give: p[3] }, { letter: find(geo, 'o'), k: p[6], give: p[4] },
      ];
      return { ...tossed(onTop(geo, at(geo.letters[0], STEM_H)), 260, 0), throws: chain(geo, steps, p[5], p[7]) };
    },
    give: 1.1,
    good: (_, run) => different(run) >= 5,
  },
  // In on a thread, which snaps on the upswing.
  pendulum: {
    range: [[250, 420], [0.25, 0.6], [150, 220], [2.1, 3.2], [0.5, 0.87], [-6, 12], [1, 2]],
    known: [252.126, 0.266, 155.427, 2.551, 0.87, 3.234, 1.831],
    launch: (geo, [b, snap, L, after, up, last, back]) => ({
      x: -600, y: -98, vx: 0, vy: 0, thread: { L, y: -98 - L, a: -600, b, T: 2, snap, after }, throws: [home(geo, find(geo, 's'), up, last, back)],
    }),
    good: (_, run) => different(run) >= 3,
  },
  // From the right, off the tall stem of the b like a backboard, and back again.
  backboard: {
    range: [[-56, -44], [-620, -200], [0, 250], [0.5, 0.87], [-6, 12], [1, 2]],
    known: [-53.22, -282.973, 71.348, 0.796, 6.083, 1.418],
    launch: (geo, [y, vx, vy, up, last, back]) => ({
      ...tossed({ x: at(geo.letters[find(geo, 'b')], STEM_B + 0.07) + geo.r, y }, vx, vy),
      throws: [home(geo, find(geo, 'o'), up, last, back)],
    }),
    good: (geo, run) => run.hits[0].letter === find(geo, 'b') && run.frames.some((f) => f.t > run.hits[0].t && f.x > run.hits[0].x + 30) && different(run) >= 2,
  },
  // The A gives way like a trampoline, and up it goes, right off the top.
  trampoline: {
    range: [[266, 276], [0.8, 1], [-6, 12], [-12, 12], [1, 2]],
    known: [270.209, 0.806, 2.686, 0.997, 1.224],
    launch: (geo, [x, give, last, vx, back]) => ({ x, y: HIGH, vx, vy: 150, throws: chain(geo, [{ letter: find(geo, 'A'), k: 0.5, give }], last, back).map((m) => ({ ...m, sink: 14 })) }),
    give: 1,
    good: (geo, run) => run.hits[0].letter === find(geo, 'A') && run.hits[0].v > 500,
  },
  // A lazy toss from the left that bounds over the whole line.
  lob: {
    range: [[0.78, 0.9], [120, 330], [0, 200], [0.5, 0.87], [0.5, 0.87], [-160, 10], [0.5, 0.87], [-6, 12], [1, 2]],
    known: [0.853, 311.218, 24.271, 0.737, 0.846, -132.121, 0.701, 9.365, 1.863],
    launch: (geo, [k, vx, vy, a, b, past, c, last, back]) => ({
      ...tossed(onTop(geo, at(geo.letters[0], k)), vx, vy),
      throws: [...chain(geo, [{ letter: 0, k, give: a }, { letter: find(geo, 'm'), k: 0.5, give: b }], past, 0), home(geo, find(geo, 'o'), c, last, back)],
    }),
    good: (geo, run) => run.hits[0].letter === 0 && different(run) >= 3,
  },
  // It gets stuck between two letters. A moment passes. They shrug it out.
  stuck: {
    range: [[425, 492], [-120, 120], [0, 300], [380, 520], [-6, 12], [1, 2]],
    known: [487.638, -8.829, 282.958, 444.566, 8.487, 1.51],
    launch: (geo, [x, vx, vy, up, last, back]) => {
      const o = find(geo, 'o');
      return { x, y: HIGH, vx, vy, throws: [{ ...home(geo, o, 0, last, back), with: [o + 1], after: { wait: 0.55, up } }] };
    },
    good: (geo, run) => {
      const o = find(geo, 'o'), x = paused(run);
      return x > at(geo.letters[o], 0.6) && x < at(geo.letters[o + 1], 0.4) && run.hits.length >= 4;
    },
  },
  // The e keeps it up: once, twice, three times, each a little lower.
  juggle: {
    range: [[508, 518], [0.6, 0.8], [0.7, 0.87], [0.6, 0.87], [-6, 12], [-25, 25], [1, 2]],
    known: [515.972, 0.623, 0.8, 0.736, -3.022, -18.591, 1.166],
    launch: (geo, [x, a, b, c, last, vx, back]) => {
      const e = geo.letters.length - 1, k = 0.5;
      return { x, y: HIGH, vx, vy: 100, throws: chain(geo, [{ letter: e, k, give: a }, { letter: e, k, give: b }, { letter: e, k, give: c }], last, back) };
    },
    good: (_, run) => run.hits.filter((h) => h.letter >= 0).length === 3 && run.hits[0].v > 600,
  },
};

/** How far from its place a ball may stop and still count. Less than its own width. */
export const NEAR = 4;

/** A letter may only do what a bounce could: no speed from nowhere, and no sharp turn off a flat top. */
export const believable = (run: Run, give = 0.88) =>
  run.thrown.every((b) => b.up <= b.into * give && b.up >= b.into * 0.45 && Math.abs(b.outX - b.vx) < (b.up + b.into) * 0.25);

/** Whether a throw landed: it rests in its place, having met a letter first and never having wandered. */
export function landed(geo: Geo, name: Arrival, run: Run): boolean {
  if (run.rest === null || Math.abs(run.rest - geo.tx) > NEAR || !run.hits.length) return false;
  return run.hits[0].letter >= 0 && run.t < 8.5 && believable(run, RECIPES[name].give) && RECIPES[name].good(geo, run);
}

/** A throw stops within a hair of its place. The last few bounces are stretched by that hair. */
function finish(geo: Geo, run: Run): Run {
  const off = geo.tx - run.rest!, end = run.frames[run.frames.length - 1].t;
  const lastTouch = [...run.hits].reverse().find((h) => h.letter >= 0)?.t ?? 0;
  const from = Math.min(lastTouch, end - 0.4);
  for (const f of run.frames) if (f.t > from) { const u = (f.t - from) / (end - from); f.x += off * u * u * (3 - 2 * u); }
  Object.assign(run.frames[run.frames.length - 1], { x: geo.tx, y: geo.ty, a: 0, sa: 1, sb: 1 });
  return run;
}

export interface Plan extends Run {
  launch: Launch;
  /** How many throws it took. 0 if none landed, and it simply drops into place. */
  tries: number;
}

/** Throw until it lands. Always the same for the same letters. */
export function plan(name: Arrival, geo: Geo, most = 240): Plan {
  const arrival: Arrival = name === 'tittle' && !geo.tittle ? 'drop' : name;
  const { range, known, launch } = RECIPES[arrival];
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647) * 2 - 1; };
  for (let i = 0; i < most; i++) {
    // The known numbers, then their near neighbours, then further out.
    const wide = i === 0 ? 0 : 0.004 * Math.pow(60, i / most);
    const p = known.map((v, k) => Math.min(range[k][1], Math.max(range[k][0], v + rnd() * wide * (range[k][1] - range[k][0]))));
    const l = launch(geo, p), run = simulate(geo, l);
    if (landed(geo, arrival, run)) return { ...finish(geo, run), launch: l, tries: i + 1 };
  }
  // Nothing landed: it drops straight down and bounces where it belongs.
  const l: Launch = { x: geo.tx + 1, y: HIGH, vx: 0, vy: 200 };
  const run = simulate(geo, l);
  if (run.rest === null) run.rest = run.frames[run.frames.length - 1].x;
  return { ...finish(geo, run), launch: l, tries: 0 };
}
