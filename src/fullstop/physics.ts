// The full stop on the home page arrives by itself, and it moves the way a
// tiny beach ball would. This file is the engine: a light ball with spin,
// against letters that are solid in their real shapes and stand on springs.
// Gravity, drag, bounce, friction and recoil do the work. The only thing that
// ever aims the ball is a letter throwing it, and there is no ground outside
// the heading for it to bounce on.
//
// Everything is in units of a px at 80px type: x from the heading's left edge,
// y down from the baseline (so letters are at negative y). It can be tested
// without a browser; `measure.ts` reads the letters, `arrivals.ts` throws.
import { distance, type Field } from './field';

export interface Letter {
  ch: string;
  /** Left and right edge. */
  l: number;
  r: number;
  /** Its shape, or null for a space. */
  field: Field | null;
}

/** Everything the physics needs to know about the heading. */
export interface Geo {
  letters: Letter[];
  /** Radius of the full stop, and where its centre rests. */
  r: number;
  tx: number;
  ty: number;
  /** The dot of the i, when the heading shows a dotless i in its place. */
  tittle?: { x: number; y: number; d: number };
}

export interface Frame {
  t: number;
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
  /** Speed into the surface. */
  v: number;
  /** Which letter, or -1 for the line the letters stand on. */
  letter: number;
}

/** A letter's own move: it dips under the ball, then throws it. */
export interface Throw {
  letter: number;
  /** Other letters that move with it. */
  with?: number[];
  /** Speed up. */
  up: number;
  /** Where the ball should come down. */
  aim: { x: number; y: number };
  /** Backspin, as a share of rolling: the ball checks where it lands. 1 by default. */
  back?: number;
  /** Let the ball come to rest first, and wait this long. */
  wait?: number;
}

export interface Thread {
  L: number;
  /** Height of the hand holding it. */
  y: number;
  /** The hand moves from a to b in T seconds, easing out. */
  a: number;
  b: number;
  T: number;
  /** It snaps on the way up past this angle, once `after` seconds have gone. */
  snap: number;
  after: number;
}

export interface Launch {
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin?: number;
  throws?: Throw[];
  thread?: Thread;
  /** The dot crouches this long before it leaps, starting at this size. */
  crouch?: { time: number; size: number; letter: number };
}

/** How far a letter has sunk (y) and leaned (tilt, degrees), at one moment. */
export interface Lean { y: number; tilt: number }

export interface Run {
  /** One frame every 1/60 s, and one at the moment of every bounce. */
  frames: Frame[];
  hits: Hit[];
  /** For each letter that moved: its place at every frame. */
  leans: Map<number, Lean[]>;
  /** For the thread: its angle at each frame, null once it has snapped. */
  thread: (number | null)[];
  /** Whether it came to rest on the line, and where. */
  rest: number | null;
  t: number;
}

export const FPS = 60;
const SUB = 8;
const DT = 1 / (FPS * SUB);

export const G = 1500;
/** Air. A beach ball feels it. */
export const DRAG = 0.22;
const BOUNCE = 0.76;
const BOUNCE_LINE = 0.62;
const GRIP = 0.45;
/** Moment of inertia of a hollow ball, over m r². */
const INERTIA = 2 / 3;
/** The ball's mass over a letter's. */
const LIGHT = 1 / 13;
const SPRING = 34, SPRING_DAMP = 13;
/** A little past its place the ball has run off the page on a phone, so nothing may go there. */
export const ROOM = 62;

/** The velocity across that brings a ball thrown up at `up` from one point down onto another. */
export function across(from: { x: number; y: number }, up: number, to: { x: number; y: number }): number {
  let y = from.y, v = -up, t = 0;
  while (t < 4 && !(v > 0 && y >= to.y)) { v += (G - DRAG * v) * DT; y += v * DT; t += DT; }
  return ((to.x - from.x) * DRAG) / (1 - Math.exp(-DRAG * t));
}

/** Where the ball's centre is when it rests on top of the ink at x. */
export function onTop(geo: Geo, x: number): { x: number; y: number } {
  for (let y = -100; y < geo.ty; y += 0.25) {
    for (const c of geo.letters) if (c.field && distance(c.field, x - c.l, y) <= geo.r) return { x, y };
  }
  return { x, y: geo.ty };
}

export function simulate(geo: Geo, launch: Launch, maxT = 9): Run {
  const { r, letters } = geo;
  const line = geo.ty + r;
  const inked = letters.map((c, i) => ({ c, i })).filter((q) => q.c.field);
  const lineFrom = inked[0].c.l, lineTo = geo.tx + ROOM;
  let { x, y, vx, vy } = launch, spin = launch.spin ?? 0;
  // Letters: how far down, how fast, and the same for their lean.
  const n = letters.length;
  const ly = new Float64Array(n), lv = new Float64Array(n), lt = new Float64Array(n), lw = new Float64Array(n);
  const moved = new Set<number>(), leanLog: Lean[][] = letters.map(() => []);
  const frames: Frame[] = [], hits: Hit[] = [], thread: Run['thread'] = [];
  let sq = 0, sqv = 0, sqA = 0, calm = 0, rest: number | null = null;

  const th = launch.thread;
  let ang = 0, om = 0, hanging = !!th;
  const throws = [...(launch.throws ?? [])];
  let ride: { m: Throw; t: number; T: number; vin: number; dx: number; dy: number; vx: number; lean: number } | null = null;
  let ghost = -1, ghostT = 0;
  const crouch = launch.crouch;
  let leapt = !crouch;

  const nudge = (i: number, down: number, turn: number) => { lv[i] += down; lw[i] += turn; moved.add(i); };
  const snap = (t: number) => {
    const sp = Math.hypot(vx, vy);
    const stretch = ride || hanging || !leapt ? 0 : Math.min(0.14, sp / 7000);
    let a: number, sa: number, sb: number;
    if (Math.abs(sq) > stretch * 0.8) { a = sqA; sa = 1 - sq; sb = 1 + sq * 0.6; } else { a = Math.atan2(vy, vx); sa = 1 + stretch; sb = 1 - stretch * 0.5; }
    if (crouch) {
      let k = crouch.size;
      if (!leapt) {
        const c = Math.sin(Math.pow(Math.max(0, (t / crouch.time - 0.35) / 0.65), 1.6) * Math.PI) * 0.34;
        a = -Math.PI / 2; sa = 1 - c; sb = 1 + c * 0.7;
      } else k += (1 - k) * (1 - Math.pow(1 - Math.min(1, (t - crouch.time) / 0.5), 3));
      sa *= k; sb *= k;
    }
    // Two things at the same moment make one frame: the later one.
    if (frames.length && frames[frames.length - 1].t >= t) { frames.pop(); thread.pop(); for (const l of leanLog) l.pop(); }
    frames.push({ t, x, y, a, sa, sb });
    thread.push(hanging ? ang : null);
    for (let i = 0; i < n; i++) leanLog[i].push({ y: ly[i], tilt: lt[i] });
  };

  let t = 0;
  for (let step = 0; t < maxT; step++, t = step * DT) {
    if (step % SUB === 0) snap(t);
    // The letters settle on their springs.
    for (const { i } of inked) {
      if (ride && (ride.m.letter === i || ride.m.with?.includes(i))) continue;
      if (!moved.has(i)) continue;
      lv[i] += (-SPRING * SPRING * ly[i] - SPRING_DAMP * lv[i]) * DT; ly[i] += lv[i] * DT;
      lw[i] += (-SPRING * SPRING * lt[i] - SPRING_DAMP * lw[i]) * DT; lt[i] += lw[i] * DT;
    }
    sqv += (-3400 * sq - 42 * sqv) * DT; sq += sqv * DT;

    if (!leapt && crouch) {
      if (t >= crouch.time) { leapt = true; nudge(crouch.letter, 110, vx * 0.08); } else continue;
    }

    if (hanging && th) {
      const u = Math.min(1, t / th.T), reach = th.b - th.a;
      const hx = th.a + reach * (1 - (1 - u) ** 3), hv = u < 1 ? (3 * (1 - u) ** 2 * reach) / th.T : 0, ha = u < 1 ? (-6 * (1 - u) * reach) / (th.T * th.T) : 0;
      om += (-(G / th.L) * Math.sin(ang) - (ha / th.L) * Math.cos(ang) - 0.1 * om) * DT; ang += om * DT;
      x = hx + th.L * Math.sin(ang); y = th.y + th.L * Math.cos(ang);
      vx = hv + th.L * Math.cos(ang) * om; vy = -th.L * Math.sin(ang) * om;
      if (t > th.after && om > 0 && ang > th.snap) hanging = false;
      continue;
    }

    if (ride) {
      // The letter has the ball: down with it, then up, and away it goes.
      ride.t += DT;
      const m = ride.m, u = Math.min(1, ride.t / ride.T), T = ride.T;
      const yy = (u ** 3 - 2 * u * u + u) * ride.vin * T + (u ** 3 - u * u) * -m.up * T;
      for (const i of [m.letter, ...(m.with ?? [])]) { ly[i] = yy; lt[i] = ride.lean * u * u; moved.add(i); }
      x = ride.dx; y = ride.dy + yy;
      if (u >= 1) {
        vx = ride.vx; vy = -m.up; spin = (-vx / r) * (ride.m.back ?? 1);
        for (const i of [m.letter, ...(m.with ?? [])]) { lv[i] = -m.up * 0.55; lw[i] = 0; }
        sq = -0.16; sqv = 0; sqA = Math.atan2(vy, vx);
        ghost = m.letter; ghostT = t + 0.09;
        ride = null;
      }
      continue;
    }

    vx -= DRAG * vx * DT; vy += (G - DRAG * vy) * DT;
    x += vx * DT; y += vy * DT;

    let touching = -2;
    for (let pass = 0; pass < 3; pass++) {
      let pen = 0, nx = 0, ny = 0, who = -2;
      if (y + r > line && y < line && x > lineFrom && x < lineTo) { pen = y + r - line; ny = -1; nx = 0; who = -1; }
      for (const { c, i } of inked) {
        if (x < c.l - 16 || x > c.r + 16 || (t < ghostT && (i === ghost))) continue;
        const f = c.field!, px = x - c.l, py = y - ly[i], d = distance(f, px, py);
        if (r - d <= pen) continue;
        const h = 0.6;
        const gx = distance(f, px + h, py) - distance(f, px - h, py), gy = distance(f, px, py + h) - distance(f, px, py - h), gl = Math.hypot(gx, gy);
        if (!(gl > 1e-6) || !Number.isFinite(gl)) continue;
        pen = r - d; nx = gx / gl; ny = gy / gl; who = i;
      }
      if (who === -2) break;
      touching = who;
      x += nx * pen; y += ny * pen;
      const sv = who >= 0 ? lv[who] : 0;
      const vn = vx * nx + (vy - sv) * ny;
      if (vn >= 0) continue;
      const into = -vn;

      const m = throws[0];
      if (m && who === m.letter && m.wait === undefined && ny < -0.35) {
        throws.shift();
        hits.push({ t, x, y, v: into, letter: who });
        // Never sink further than a letter comfortably can.
        const T = Math.min(0.12, 112 / (into + m.up));
        const tx = across({ x, y }, m.up, m.aim);
        ride = { m, t: 0, T, vin: into, dx: x, dy: y - ly[who], vx: tx, lean: Math.max(-7, Math.min(7, tx / 45)) };
        ly[who] = 0;
        sq = Math.min(0.3, into / 2600); sqv = 0; sqA = -Math.PI / 2;
        if (step % SUB) snap(t);
        break;
      }

      const e = into < 45 ? 0 : who === -1 ? BOUNCE_LINE : BOUNCE;
      const jn = (1 + e) * into / (who >= 0 ? 1 + LIGHT : 1);
      const px = -ny, py = nx;
      const slip = vx * px + (vy - sv) * py - spin * r;
      const jt = Math.max(-GRIP * jn, Math.min(GRIP * jn, -slip / (1 + 1 / INERTIA)));
      vx += jn * nx + jt * px; vy += jn * ny + jt * py; spin -= jt / (INERTIA * r);
      if (who >= 0 && into > 45) {
        const c = letters[who], mid = (c.l + c.r) / 2, half = (c.r - c.l) / 2;
        nudge(who, -jn * ny * LIGHT * 1.3, (((x - mid) / half) * -ny - nx * 1.4) * jn * LIGHT * 0.9);
      }
      if (into > 90) {
        const amp = Math.min(0.34, into / 2400);
        if (amp > Math.abs(sq)) { sq = amp; sqv = 0; sqA = Math.atan2(ny, nx); }
        hits.push({ t, x, y, v: into, letter: who });
        if (step % SUB) snap(t);
      }
    }
    if (touching > -2 && !ride) {
      // Rolling costs a little: a soft ball on paper.
      const sp = Math.hypot(vx, vy), k = Math.max(0, 1 - (3 + 130 / Math.max(sp, 1)) * DT);
      vx *= k; vy *= k; spin *= k;
    }

    if (y > line + 60 || x > lineTo + 200 || x < -900) break;
    if (Math.hypot(vx, vy) < 9 && touching > -2) calm += DT; else calm = 0;
    const m = throws[0];
    if (m?.wait !== undefined && calm > m.wait && (touching === m.letter || m.with?.includes(touching))) {
      throws.shift(); calm = 0;
      ride = { m, t: 0, T: 0.15, vin: 0, dx: x, dy: y, vx: across({ x, y }, m.up, m.aim), lean: 0 };
      for (const i of [m.letter, ...(m.with ?? [])]) { ly[i] = 0; lv[i] = 0; }
      continue;
    }
    if (calm > (m?.wait ?? 0) + 0.1) { if (touching === -1) rest = x; break; }
  }
  if (rest !== null) snap(t);
  return { frames, hits, thread, rest, t, leans: new Map([...moved].map((i) => [i, leanLog[i]])) };
}

/** The flight before a launch, worked out backwards until the ball is off the page. */
export function before(launch: Launch, page: { left: number; right: number; top: number; bottom: number }, r: number): Frame[] {
  let { x, y, vx, vy } = launch;
  const out: Frame[] = [];
  for (let step = 1; step < 2 * FPS * SUB; step++) {
    x -= vx * DT; y -= vy * DT;
    vx += DRAG * vx * DT; vy -= (G - DRAG * vy) * DT;
    if (step % SUB) continue;
    const st = Math.min(0.14, Math.hypot(vx, vy) / 7000);
    out.push({ t: -step * DT, x, y, a: Math.atan2(vy, vx), sa: 1 + st, sb: 1 - st * 0.5 });
    if (x < page.left - 2 * r || x > page.right + 2 * r || y < page.top - 2 * r || y > page.bottom + 2 * r) break;
  }
  return out.reverse();
}
