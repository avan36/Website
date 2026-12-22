// The full stop on the home page arrives by itself, and it moves the way a
// small ball would: gravity, bounce, a little friction, a squash where it
// lands. This file is the physics alone. It knows the letters only as an
// outline (how high the ink is at each x), so it can be tested without a
// browser; `measure.ts` reads that outline from the real glyphs.

/** The four ways the full stop can arrive. */
export const ARRIVALS = ['b', 'hop', 'tittle', 'pendulum'] as const;
export type Arrival = (typeof ARRIVALS)[number];

export interface Glyph {
  ch: string;
  /** Left and right edge, in px from the heading's left edge. */
  l: number;
  r: number;
}

/** Everything the physics needs to know about the heading, in px from its top left. */
export interface Geo {
  /** Font size over 80px: speeds and distances scale with it. */
  s: number;
  /** Radius of the full stop. */
  r: number;
  /** Where the full stop's centre rests. */
  tx: number;
  ty: number;
  /** Top of the ink at x, or Infinity where there is none. */
  top: (x: number) => number;
  capTop: number;
  firstInk: number;
  lastInk: number;
  chars: Glyph[];
  /** The page's right edge, so a bounce never leaves it. */
  pageRight: number;
  /** The dot of the i, when the heading shows a dotless i in its place. */
  tittle?: { x: number; y: number; d: number };
}

export interface Frame {
  x: number;
  y: number;
  /** The squash: scale sa along angle a, sb across it. */
  a: number;
  sa: number;
  sb: number;
}

export interface Hit {
  t: number;
  x: number;
  y: number;
  /** Impact speed at 80px type. */
  v: number;
  floor: boolean;
}

interface Pendulum {
  L: number;
  ay: number;
  damp: number;
  minT: number;
  snapAt: number;
  ax: (t: number) => number;
  axv: (t: number) => number;
  aacc: (t: number) => number;
}

export interface Config {
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  e: number;
  f: number;
  eFloor: number;
  fFloor: number;
  roll: number;
  rollFloor: number;
  /** The pull home once the dot is past the last letter. */
  k: number;
  c: number;
  maxT: number;
  minGlyph?: number;
  upright?: number;
  hold?: number;
  sizeFrom?: number;
  crouch?: (t: number) => number;
  pendulum?: Pendulum;
}

export interface Run {
  /** One frame every 1/60 s; the last is exactly the resting place. */
  frames: Frame[];
  hits: Hit[];
  /** For the pendulum: the thread at each frame, null once it has snapped. */
  thread: ({ x: number; y: number; th: number } | null)[];
  t: number;
  homing: boolean;
  snapT: number | null;
}

export const FPS = 60;
const DT = 1 / 240;

const base = (): Omit<Config, 'x' | 'y'> => ({
  e: 0.56, f: 0.985, eFloor: 0.46, fFloor: 0.97, roll: 0.25, rollFloor: 3.6, k: 150, c: 3.4, maxT: 12,
});

/** The highest stretch of ink in the last `ch`, e.g. the stem of the b. */
export function stemOf(geo: Geo, ch: string): { x: number; y: number } | null {
  const c = [...geo.chars].reverse().find((q) => q.ch === ch);
  if (!c) return null;
  let best = Infinity;
  let xs: number[] = [];
  for (let x = c.l; x <= c.r; x += 0.5) {
    const t = geo.top(x);
    if (t < best - 0.5) { best = t; xs = [x]; } else if (Math.abs(t - best) <= 0.5) xs.push(x);
  }
  return xs.length ? { x: (xs[0] + xs[xs.length - 1]) / 2, y: best } : null;
}

export function simulate(geo: Geo, cfg: Config): Run {
  const { r, s } = geo;
  const g = 2600 * s;
  const floorY = geo.ty + r;
  const solid = (px: number) => { const t = geo.top(px); return t < floorY ? t : floorY; };
  let x = cfg.x, y = cfg.y, vx = cfg.vx ?? 0, vy = cfg.vy ?? 0;
  let sq = 0, sqv = 0, sqA = -Math.PI / 2, homing = false, settled = 0;
  const frames: Frame[] = [], hits: Hit[] = [], thread: Run['thread'] = [];
  let t = 0, step = 0;
  const hold = cfg.hold ?? 0;
  const pend = cfg.pendulum;
  let th = 0, om = 0, snapped = !pend, snapT: number | null = null;

  while (t < cfg.maxT) {
    if (t < hold) {
      // the i's dot crouching before it jumps
    } else if (!snapped && pend) {
      const tp = t - hold, ax = pend.ax(tp), L = pend.L;
      const al = -(g / L) * Math.sin(th) - (pend.aacc(tp) / L) * Math.cos(th) - pend.damp * om;
      om += al * DT; th += om * DT;
      x = ax + L * Math.sin(th); y = pend.ay + L * Math.cos(th);
      if (tp > pend.minT && om > 0 && th > pend.snapAt) {
        snapped = true; snapT = t;
        vx = pend.axv(tp) + L * Math.cos(th) * om; vy = -L * Math.sin(th) * om;
      }
    } else {
      vy += g * DT;
      if (homing) {
        const cap = 700 * s;
        const pull = Math.max(-cap, Math.min(cap, -cfg.k * (x - geo.tx)));
        vx += (pull - cfg.c * vx) * DT;
      }
      x += vx * DT; y += vy * DT;
      for (let it = 0; it < 3; it++) {
        // The deepest point of the outline inside the ball. The floor is a plane.
        let best: { pen: number; nx: number; ny: number; floor: boolean } | null = null;
        for (let px = Math.floor((x - r) * 2) / 2; px <= x + r; px += 0.5) {
          const sy = solid(px), isFloor = sy >= floorY - 0.01;
          const qy = y > sy ? y : sy, dx = isFloor ? 0 : x - px, dy = y - qy, dd = Math.hypot(dx, dy);
          if (dd < r) {
            const pen = r - dd;
            if (!best || pen > best.pen) best = { pen, nx: dd > 1e-6 ? dx / dd : 0, ny: dd > 1e-6 ? dy / dd : -1, floor: isFloor };
          }
        }
        if (!best) break;
        if (cfg.upright && !best.floor) {
          // a springy ball: letter tops send it up more than sideways
          const bx = best.nx * (1 - cfg.upright), by = best.ny * (1 - cfg.upright) - cfg.upright, bl = Math.hypot(bx, by);
          best.nx = bx / bl; best.ny = by / bl;
        }
        x += best.nx * best.pen; y += best.ny * best.pen;
        const vn = vx * best.nx + vy * best.ny;
        if (vn < 0) {
          let e = best.floor ? (homing ? Math.min(cfg.eFloor, 0.5) : cfg.eFloor) : cfg.e;
          if (-vn < 50 * s) e = 0;
          const tnx = -best.ny, tny = best.nx, vt = (vx * tnx + vy * tny) * (best.floor ? cfg.fFloor : cfg.f);
          vx = -e * vn * best.nx + vt * tnx; vy = -e * vn * best.ny + vt * tny;
          if (-vn > 140 * s) {
            const amp = Math.min(0.46, -vn / (2600 * s));
            if (amp > Math.abs(sq)) { sq = amp; sqv = 0; sqA = Math.atan2(best.ny, best.nx); }
            hits.push({ t, x, y, v: -vn / s, floor: best.floor });
          }
        }
        vx *= 1 - (best.floor ? cfg.rollFloor : cfg.roll) * DT;
        if (best.floor && x > geo.lastInk - r * 0.5) homing = true;
      }
      const still = Math.abs(x - geo.tx) < 0.25 && Math.abs(vx) < 5 * s && Math.abs(vy) < 5 * s && Math.abs(y - geo.ty) < 0.4;
      if (homing && still) { settled += DT; if (settled > 0.12) break; } else settled = 0;
    }
    sqv += (-3400 * sq - 38 * sqv) * DT; sq += sqv * DT;
    if (step % 4 === 0) {
      const sp = Math.hypot(vx, vy) / s;
      let k = 1;
      if (cfg.sizeFrom && t >= hold && t < hold + 0.5) { const u = (t - hold) / 0.5; k = cfg.sizeFrom + (1 - cfg.sizeFrom) * (1 - Math.pow(1 - u, 3)); }
      else if (cfg.sizeFrom && t < hold) k = cfg.sizeFrom;
      const st = snapped && t >= hold ? Math.min(0.2, sp / 6500) : 0;
      let a: number, sa: number, sb: number;
      if (Math.abs(sq) > st * 0.8) { a = sqA; sa = 1 - sq; sb = 1 + sq * 0.62; } else { a = Math.atan2(vy, vx); sa = 1 + st; sb = 1 - st * 0.5; }
      if (t < hold && cfg.crouch) { const cr = cfg.crouch(t); a = -Math.PI / 2; sa = 1 - cr; sb = 1 + cr * 0.7; }
      frames.push({ x, y, a, sa: sa * k, sb: sb * k });
      if (pend) thread.push(snapped ? null : { x, y, th });
    }
    t += DT; step++;
  }
  frames.push({ x: geo.tx, y: geo.ty, a: 0, sa: 1, sb: 1 });
  return { frames, hits, thread, t, homing: homing && t < cfg.maxT, snapT };
}

/** How good a run looks: it must come home; it should touch letters, move forward and not rattle. */
export function judge(geo: Geo, res: Run, minGlyph = 0): number {
  if (!res.homing) return -1e9;
  const fl = res.hits.filter((h) => h.floor && h.x > geo.firstInk);
  const first = fl.length ? fl[0].t : 99;
  const gl = res.hits.filter((h) => !h.floor && h.t < first);
  let back = 0;
  for (let j = 1; j < gl.length; j++) if (gl[j].x < gl[j - 1].x - 4 * geo.s) back++;
  let late = 0;
  for (const h of res.hits) if (h.t > first && h.v > late) late = h.v;
  let maxX = -1e9;
  for (const f of res.frames) if (f.x > maxX) maxX = f.x;
  const over = Math.max(0, maxX - (geo.tx + 140 * geo.s));
  const offRight = maxX > geo.pageRight - geo.r * 2;
  let rattle = 0;
  for (let a = 0; a < res.hits.length; a++) {
    let n = 0;
    for (let b = a + 1; b < res.hits.length && res.hits[b].t - res.hits[a].t < 0.3; b++) if (Math.abs(res.hits[b].x - res.hits[a].x) < 14 * geo.s) n++;
    if (n >= 3) rattle++;
  }
  return -rattle * 8 - Math.max(0, res.t - 7.5) * 4 + gl.length * 3 - back * 6 - Math.max(0, late - 700) / 100
    - over / 30 - (offRight ? 50 : 0) - (gl.length < minGlyph ? 40 : 0);
}

// Tuned at 80px Spectral. On another screen the letters differ a little, so
// `plan` tries small nudges around these until one lands well.
const P = {
  b: { dx: 0.436, h: 600, e: 0.6 },
  hop: { x: 410, y: 71.49, vx: 328.86, vy: -9.14, e: 0.8374, eF: 0.8467, upright: 0.7391 },
  tittle: { vx: 353, vy: -974, e: 0.643 },
  pendulum: { a0: 620, a1: 321, T: 2.11, L: 202, snapAt: 0.304, minT: 2.9, e: 0.561 },
};
const NUDGE: Record<Arrival, Record<string, number>> = {
  b: { dx: 1.4, e: 0.05 },
  hop: { vx: 22, vy: 30, e: 0.03 },
  tittle: { vx: 25, vy: 50, e: 0.03 },
  pendulum: { a1: 25, snapAt: 0.04 },
};

export function variant(name: Arrival, geo: Geo, j: Record<string, number> = {}): Config {
  const s = geo.s;
  const J = (key: string) => j[key] ?? 0;
  if (name === 'hop') {
    const p = P.hop;
    return { ...base(), x: geo.firstInk - p.x * s, y: geo.capTop - p.y * s, vx: (p.vx + J('vx')) * s, vy: (p.vy + J('vy')) * s,
      e: p.e + J('e'), eFloor: p.eF, upright: p.upright, f: 0.999, roll: 0.02, minGlyph: 6 };
  }
  if (name === 'tittle' && geo.tittle) {
    const p = P.tittle, tt = geo.tittle;
    return { ...base(), x: tt.x, y: tt.y, vx: (p.vx + J('vx')) * s, vy: (p.vy + J('vy')) * s, e: p.e + J('e'),
      hold: 1, sizeFrom: tt.d / (2 * geo.r), minGlyph: 2,
      crouch: (t) => Math.sin(Math.pow(Math.max(0, (t - 0.35) / 0.65), 1.6) * Math.PI) * 0.34 };
  }
  if (name === 'pendulum') {
    const p = P.pendulum, a0 = geo.firstInk - p.a0 * s, a1 = geo.firstInk + (p.a1 + J('a1')) * s, T = p.T, L = p.L * s;
    const ay = geo.capTop - 40 * s - L;
    return { ...base(), x: a0, y: ay + L, e: p.e, minGlyph: 2, pendulum: {
      L, ay, damp: 0.1, minT: p.minT, snapAt: p.snapAt + J('snapAt'),
      ax: (t) => { const u = Math.min(1, t / T); return a0 + (a1 - a0) * (1 - Math.pow(1 - u, 3)); },
      axv: (t) => (t >= T ? 0 : (3 * Math.pow(1 - t / T, 2) * (a1 - a0)) / T),
      aacc: (t) => (t >= T ? 0 : (-6 * (1 - t / T) * (a1 - a0)) / (T * T)),
    } };
  }
  // the b, and the fallback for the tittle when there is no i to take it from
  const stem = stemOf(geo, 'b') ?? { x: geo.firstInk + (geo.lastInk - geo.firstInk) * 0.6 };
  return { ...base(), x: stem.x + (P.b.dx + J('dx')) * s, y: geo.capTop - P.b.h * s, e: P.b.e + J('e'), minGlyph: 3 };
}

/** The dot simply falls into place: what a screen gets when nothing else lands well. */
export function fallbackDrop(geo: Geo): Run {
  return simulate(geo, { ...base(), x: geo.tx, y: geo.capTop - 260 * geo.s, e: 0.5, eFloor: 0.5, f: 0.98, roll: 0.2, maxT: 6 });
}

export interface Plan extends Run {
  cfg: Config;
  score: number;
}

/** Simulate an arrival, nudging it until it lands well. Deterministic for a given outline. */
export function plan(name: Arrival, geo: Geo, tries = 72): Plan {
  const arrival: Arrival = name === 'tittle' && !geo.tittle ? 'b' : name;
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647) * 2 - 1; };
  let best: Plan | null = null;
  for (let i = 0; i < tries; i++) {
    const j: Record<string, number> = {};
    const wide = 1 + Math.floor(i / 24);
    if (i > 0) for (const k in NUDGE[arrival]) j[k] = rnd() * NUDGE[arrival][k] * wide;
    const cfg = variant(arrival, geo, j);
    const run = simulate(geo, cfg);
    const score = judge(geo, run, cfg.minGlyph);
    if (!best || score > best.score) best = { ...run, cfg, score };
    if (i === 0 && score > 0) break;
  }
  if (!best || best.score < -1e8) {
    const run = fallbackDrop(geo);
    return { ...run, cfg: variant('b', geo), score: -1e9 };
  }
  return best;
}

/** Which arrival a visit gets: the next one in turn. */
export const arrivalFor = (visit: number): Arrival => ARRIVALS[((visit % ARRIVALS.length) + ARRIVALS.length) % ARRIVALS.length];
