// The ten ways the full stop can arrive. Each one is only a throw: where the
// ball starts, how fast, and which letters play along. The engine does the
// rest. Like a trick shot, a throw is tried until it lands: `plan` starts from
// numbers known to work and changes them a little until the ball comes to rest
// where the full stop goes.
import { across, G, onTop, simulate, type Geo, type Launch, type Letter, type Run, type Throw } from './physics';

export const ARRIVALS = ['drop', 'skip', 'tittle', 'volley', 'pendulum', 'backboard', 'trampoline', 'lob', 'stuck', 'juggle'] as const;
export type Arrival = (typeof ARRIVALS)[number];

/** Which arrival a visit gets: the next one in turn. */
export const arrivalFor = (visit: number): Arrival => ARRIVALS[((visit % ARRIVALS.length) + ARRIVALS.length) % ARRIVALS.length];

interface Recipe {
  /** The numbers that can change, each between two limits. */
  range: [number, number][];
  /** Numbers that land it, found by trying many (80px Spectral). */
  known: number[];
  launch: (geo: Geo, p: number[]) => Launch;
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
/** Above the top of the page on every screen. */
const HIGH = -345;

/** A chain of letters heading the ball on, from one to the next, then home. */
function chain(geo: Geo, steps: { letter: number; k: number; up: number }[], last: number, back: number): Throw[] {
  return steps.map(({ letter, up }, i) => {
    const next = steps[i + 1];
    return { letter, up, back, aim: next ? onTop(geo, at(geo.letters[next.letter], next.k)) : { x: geo.tx + last, y: geo.ty } };
  });
}

/** The last letter to touch it sends it home, with the backspin that makes a ball stop where it lands. */
const home = (geo: Geo, letter: number, up: number, last: number, back: number): Throw => ({ letter, up, back, aim: { x: geo.tx + last, y: geo.ty } });

/** Start somewhere so that it comes down at `to` with this velocity, `t` seconds later. */
function comingDown(to: { x: number; y: number }, vx: number, vy: number, t: number): Launch {
  return { x: to.x - vx * t, y: to.y - vy * t + (G * t * t) / 2, vx, vy: vy - G * t };
}

export const RECIPES: Record<Arrival, Recipe> = {
  // Straight down onto the b, then down the rest of the word like stairs.
  drop: {
    range: [[380, 420], [-60, 60], [0, 300], [300, 520], [-6, 12], [1, 2]],
    known: [395.829, 25.622, 288.192, 362.855, 5.678, 1.445],
    launch: (geo, [x, vx, vy, up, last, back]) => ({ x, y: HIGH, vx, vy, throws: [home(geo, find(geo, 's'), up, last, back)] }),
    good: (geo, run) => run.hits[0].letter === find(geo, 'b') && different(run) >= 3,
  },
  // Thrown low and flat from the left: it skims the tops like a stone on water.
  skip: {
    range: [[0.7, 0.9], [330, 520], [180, 340], [170, 300], [170, 300], [170, 320], [170, 420], [-120, 20], [200, 400], [-6, 12], [1, 2]],
    known: [0.891, 465.215, 244.454, 287.697, 205.637, 241.255, 256.541, -89.872, 203.269, -4.167, 1.014],
    launch: (geo, [k, vx, vy, a, b, c, d, past, e, last, back]) => ({
      ...comingDown(onTop(geo, at(geo.letters[0], k)), vx, vy, 0.12),
      throws: [...chain(geo, [
        { letter: 0, k, up: a }, { letter: find(geo, 'I'), k: 0.5, up: b }, { letter: find(geo, 'm'), k: 0.5, up: c }, { letter: find(geo, 'A'), k: 0.48, up: d },
      ], past, 0), home(geo, find(geo, 'e'), e, last, back)],
    }),
    good: (geo, run) => run.hits[0].letter === 0 && different(run) >= 6,
  },
  // The dot of the i crouches and leaps off. A new one grows back.
  tittle: {
    range: [[500, 760], [380, 640], [380, 640], [-160, 10], [280, 480], [-6, 12], [1, 2]],
    known: [674.701, 490.428, 527.246, -148.826, 328.136, 6.931, 1.448],
    launch: (geo, [up, a, b, past, c, last, back]) => {
      const from = geo.tittle!, i = find(geo, 'i'), m = find(geo, 'm'), A = find(geo, 'A');
      return {
        x: from.x, y: from.y, vx: across(from, up, onTop(geo, at(geo.letters[m], 0.5))), vy: -up,
        crouch: { time: 1, size: from.d / (2 * geo.r), letter: i },
        throws: [...chain(geo, [{ letter: m, k: 0.5, up: a }, { letter: A, k: 0.48, up: b }], past, 0), home(geo, find(geo, 's'), c, last, back)],
      };
    },
    good: (_, run) => different(run) >= 5,
  },
  // Every other letter heads it on to the next.
  volley: {
    range: [[380, 560], [380, 560], [380, 560], [380, 560], [380, 620], [-6, 12], [0.3, 0.7], [1, 2]],
    known: [428.906, 409.661, 446.862, 489.948, 383.058, 2.695, 0.429, 1.641],
    launch: (geo, p) => {
      const steps = [
        { letter: find(geo, 'H'), k: 0.78, up: p[0] }, { letter: find(geo, 'I'), k: 0.5, up: p[1] },
        { letter: find(geo, 'A'), k: 0.48, up: p[2] }, { letter: find(geo, 'b'), k: 0.2, up: p[3] }, { letter: find(geo, 'o'), k: p[6], up: p[4] },
      ];
      return { ...comingDown(onTop(geo, at(geo.letters[0], 0.78)), 300, 520, 0.2), throws: chain(geo, steps, p[5], p[7]) };
    },
    good: (_, run) => different(run) >= 5,
  },
  // In on a thread, which snaps on the upswing.
  pendulum: {
    range: [[250, 420], [0.25, 0.6], [150, 220], [2.1, 3.2], [280, 480], [-6, 12], [1, 2]],
    known: [251.118, 0.432, 169.797, 2.293, 315.734, 11.387, 1.608],
    launch: (geo, [b, snap, L, after, up, last, back]) => ({
      x: -600, y: -98, vx: 0, vy: 0, thread: { L, y: -98 - L, a: -600, b, T: 2, snap, after }, throws: [home(geo, find(geo, 's'), up, last, back)],
    }),
    good: (_, run) => different(run) >= 3,
  },
  // From the right, off the tall stem of the b like a backboard, and back again.
  backboard: {
    range: [[-54, -44], [-620, -300], [-60, 420], [240, 480], [-6, 12], [1, 2]],
    known: [-52.302, -470.204, 287.377, 272.328, 4.073, 1.411],
    launch: (geo, [y, vx, vy, up, last, back]) => ({
      ...comingDown({ x: at(geo.letters[find(geo, 'b')], 0.3) + geo.r, y }, vx, vy, 0.5),
      throws: [home(geo, find(geo, 'o'), up, last, back)],
    }),
    good: (geo, run) => run.hits[0].letter === find(geo, 'b') && run.frames.some((f) => f.t > run.hits[0].t && f.x > run.hits[0].x + 30) && different(run) >= 2,
  },
  // The A gives way like a trampoline, and up it goes, right off the top.
  trampoline: {
    range: [[279, 289], [880, 1010], [-6, 12], [-12, 12], [1, 2]],
    known: [288.157, 889.635, 9.704, 4.294, 1.212],
    launch: (geo, [x, up, last, vx, back]) => ({ x, y: HIGH, vx, vy: 150, throws: chain(geo, [{ letter: find(geo, 'A'), k: 0.5, up }], last, back) }),
    good: (geo, run) => run.hits[0].letter === find(geo, 'A') && run.hits[0].v > 500,
  },
  // A high, lazy lob from the left that bounds over the whole line.
  lob: {
    range: [[0.7, 0.9], [200, 330], [780, 900], [560, 700], [480, 640], [-160, 10], [280, 480], [-6, 12], [1, 2]],
    known: [0.831, 280.849, 797.8, 686.611, 599.982, -151.244, 332.386, 2.207, 1.307],
    launch: (geo, [k, vx, vy, a, b, past, c, last, back]) => ({
      ...comingDown(onTop(geo, at(geo.letters[0], k)), vx, vy, 0.3),
      throws: [...chain(geo, [{ letter: 0, k, up: a }, { letter: find(geo, 'm'), k: 0.5, up: b }], past, 0), home(geo, find(geo, 'e'), c, last, back)],
    }),
    good: (geo, run) => run.hits[0].letter === 0 && different(run) >= 4,
  },
  // It gets stuck between two letters. A moment passes. They shrug it out.
  stuck: {
    range: [[440, 510], [-120, 120], [0, 300], [480, 700], [-6, 12], [1, 2]],
    known: [445.061, -33.7, 118.108, 600.923, 11.758, 1.398],
    launch: (geo, [x, vx, vy, up, last, back]) => {
      const o = find(geo, 'o');
      return { x, y: HIGH, vx, vy, throws: [{ ...home(geo, o, up, last, back), with: [o + 1], wait: 0.55 }] };
    },
    good: (_, run) => different(run) >= 2 && run.hits.length >= 5,
  },
  // The e keeps it up: once, twice, three times, each a little lower.
  juggle: {
    range: [[543, 550], [560, 700], [420, 540], [300, 420], [-6, 12], [-25, 25], [1, 2]],
    known: [545.598, 577.866, 458.995, 301.796, -4.049, 12.796, 1.11],
    launch: (geo, [x, a, b, c, last, vx, back]) => {
      const e = geo.letters.length - 1, k = 0.45;
      return { x, y: HIGH, vx, vy: 100, throws: chain(geo, [{ letter: e, k, up: a }, { letter: e, k, up: b }, { letter: e, k, up: c }], last, back) };
    },
    good: (_, run) => run.hits.filter((h) => h.letter >= 0).length === 3 && run.hits[0].v > 600,
  },
};

/** How far from its place a ball may stop and still count. Less than its own width. */
export const NEAR = 4;

/** Whether a throw landed: it rests in its place, having met a letter first and never having wandered. */
export function landed(geo: Geo, name: Arrival, run: Run): boolean {
  if (run.rest === null || Math.abs(run.rest - geo.tx) > NEAR || !run.hits.length) return false;
  return run.hits[0].letter >= 0 && run.t < 8.5 && RECIPES[name].good(geo, run);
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
