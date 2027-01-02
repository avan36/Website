// Plays the full stop's arrival on the home page's heading. The page renders
// the full stop in place, so without JavaScript, or with reduced motion, it
// is simply there. A head script hides it until this runs (`html.fs-wait`).
import { ARRIVALS, arrivalFor, plan, type Arrival } from './arrivals';
import { readHeading, toPage } from './measure';

const KEY = 'fullStopArrival';
const DOTLESS = '\u0131';

/** The next arrival in turn, remembered across visits. */
function nextArrival(): Arrival {
  let i = 0;
  try { i = parseInt(localStorage.getItem(KEY) ?? '0', 10) || 0; } catch { /* private mode */ }
  try { localStorage.setItem(KEY, String((i + 1) % ARRIVALS.length)); } catch { /* private mode */ }
  return arrivalFor(i);
}

const px = (n: number) => `${n.toFixed(2)}px`;

export function mountFullStop(box: HTMLElement) {
  const q = <T extends HTMLElement>(sel: string) => box.querySelector<T>(sel)!;
  const h1 = q('h1'), stop = q('[data-stop]'), mark = q('[data-mark]'), ball = q('[data-ball]');
  const tittle = q('[data-tittle]'), thread = q('[data-thread]'), again = q<HTMLButtonElement>('[data-again]');
  const chars = [...box.querySelectorAll<HTMLElement>('[data-ch]')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let anims: Animation[] = [];
  let run = 0;

  const done = () => {
    stop.style.color = '';
    const i = chars.findIndex((c) => c.dataset.ch === DOTLESS);
    if (i >= 0) { chars[i].textContent = 'i'; chars[i].dataset.ch = 'i'; }
  };
  const halt = () => { for (const a of anims) a.cancel(); anims = []; done(); };

  async function play(delay: number) {
    const me = ++run;
    halt();
    document.documentElement.classList.remove('fs-wait');
    if (reduce.matches) return;
    const arrival = nextArrival();
    stop.style.color = 'transparent';
    try { await document.fonts.load(`300 80px ${getComputedStyle(h1).fontFamily}`); } catch { /* measure what is there */ }
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    if (me !== run) return;

    // Only on one line: a wrapped heading keeps its full stop where it is.
    const t0 = chars[0].getBoundingClientRect().top;
    if (chars.some((c) => Math.abs(c.getBoundingClientRect().top - t0) > 2)) return done();

    const iIndex = chars.findIndex((c) => c.dataset.ch === 'i');
    if (arrival === 'tittle' && iIndex >= 0) { chars[iIndex].textContent = DOTLESS; chars[iIndex].dataset.ch = DOTLESS; }
    const geo = readHeading(chars.map((c) => (c.dataset.ch === DOTLESS ? 'i' : c.dataset.ch!)), h1, arrival === 'tittle' ? iIndex : -1);
    const res = plan(arrival, geo);
    const at = toPage(box, h1, chars[0], mark), { s } = at, r = geo.r * s;
    const { frames } = res;
    const t0s = frames[0].t, span = frames[frames.length - 1].t - t0s, dur = span * 1000;
    const when = (t: number) => Math.min(1, Math.max(0, (t - t0s) / span));

    ball.style.width = ball.style.height = px(2 * r);
    again.style.left = px(at.x(geo.tx) - 22);
    again.style.top = px(at.y(geo.ty) - 22);

    const a = ball.animate(
      frames.map((f) => ({
        offset: when(f.t),
        opacity: 1,
        transform: `translate(${px(at.x(f.x) - r)},${px(at.y(f.y) - r)}) rotate(${f.a.toFixed(3)}rad) scale(${f.sa.toFixed(3)},${f.sb.toFixed(3)}) rotate(${(-f.a).toFixed(3)}rad)`,
      })),
      { duration: dur, delay, easing: 'linear', fill: 'both' },
    );
    anims.push(a);

    // The letters it hits give and spring back, exactly as the engine moved them.
    for (const [i, leans] of res.leans) {
      const still = (k: number) => Math.abs(leans[k].y) * s < 0.03 && Math.abs(leans[k].tilt) < 0.03;
      let first = 0, last = leans.length - 1;
      while (first < last && still(first)) first++;
      while (last > first && still(last)) last--;
      if (first === last) continue;
      const rest = { transform: 'none' };
      anims.push(chars[i].animate([
        rest,
        { ...rest, offset: when(res.frames[Math.max(0, first - 1)].t) },
        ...leans.slice(first, last + 1).map((l, k) => ({ offset: when(res.frames[first + k].t), transform: `translateY(${px(l.y * s)}) rotate(${l.tilt.toFixed(2)}deg)` })),
        { ...rest, offset: when(res.frames[Math.min(leans.length - 1, last + 1)].t) },
        rest,
      ], { duration: dur, delay, easing: 'linear' }));
    }

    if (res.launch.crouch && geo.tittle) {
      // It leaves as the dot of the i, in ink, and turns the full stop's color on the way.
      const from = getComputedStyle(tittle).backgroundColor, to = getComputedStyle(ball).backgroundColor;
      anims.push(ball.animate([{ backgroundColor: from }, { backgroundColor: to }], { duration: 500, delay: delay + res.launch.crouch.time * 1000, easing: 'ease-in', fill: 'both' }));
      // A new dot grows back on the i once the first has gone.
      const tt = geo.tittle, d = tt.d * s;
      tittle.style.width = tittle.style.height = px(d);
      tittle.style.left = px(at.x(tt.x) - d / 2);
      tittle.style.top = px(at.y(tt.y) - d / 2);
      anims.push(tittle.animate([
        { opacity: 1, transform: 'scale(0)' },
        { opacity: 1, transform: 'scale(1.3)', offset: 0.55 },
        { opacity: 1, transform: 'scale(0.92)', offset: 0.8 },
        { opacity: 1, transform: 'scale(1)' },
      ], { duration: 700, delay: delay + (res.launch.crouch.time + 0.9) * 1000, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'both' }));
    }

    if (res.launch.thread) {
      // The thread hangs from above the page; when it snaps it springs up and away.
      const H = thread.offsetHeight;
      let k = 0;
      const tk = res.frames.map((f, i) => {
        if (res.thread[i] !== null) k = i;
        const u = f.t - res.frames[k].t, hung = res.frames[k];
        return {
          offset: when(f.t),
          opacity: Math.max(0, 1 - u / 0.4),
          transform: `translate(${px(at.x(hung.x) - 0.5)},${px(at.y(hung.y) - H - 1400 * u * u - 260 * u)}) rotate(${(-res.thread[k]!).toFixed(4)}rad)`,
        };
      });
      anims.push(thread.animate(tk, { duration: dur, delay, easing: 'linear', fill: 'both' }));
    }

    a.onfinish = () => { if (me === run) halt(); };
  }

  again.addEventListener('click', () => play(150));

  // The letters give a little under the pointer or a finger, like keys.
  for (const c of chars) {
    c.addEventListener('pointerenter', () => {
      if (reduce.matches || anims.length || !c.textContent?.trim()) return;
      c.animate([
        { transform: 'translateY(0)' },
        { transform: 'translateY(0.04em) rotate(-1.5deg)', offset: 0.2 },
        { transform: 'translateY(-0.015em)', offset: 0.55 },
        { transform: 'translateY(0)' },
      ], { duration: 480, easing: 'cubic-bezier(.3,.7,.4,1)' });
    });
  }

  // Press "." anywhere and the full stop comes in again.
  addEventListener('keydown', (e) => {
    if (e.key !== '.' || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if ((e.target as Element).closest?.('input, textarea, select, [contenteditable]')) return;
    play(150);
  });

  // Sit still for a while and it gives a small hop, to say it can be pressed. Twice at most.
  let hops = 0, idle = 0;
  const wait = () => {
    clearTimeout(idle);
    if (hops < 2) idle = window.setTimeout(hop, 16000);
  };
  const hop = () => {
    if (reduce.matches || anims.length || document.hidden || stop.style.color) return wait();
    hops++;
    stop.animate([
      { transform: 'translateY(0) scale(1, 1)' },
      { transform: 'translateY(0) scale(1.3, 0.7)', offset: 0.14 },
      { transform: 'translateY(-0.2em) scale(0.85, 1.15)', offset: 0.42 },
      { transform: 'translateY(0) scale(1.25, 0.75)', offset: 0.68 },
      { transform: 'translateY(-0.04em) scale(0.95, 1.05)', offset: 0.84 },
      { transform: 'translateY(0) scale(1, 1)' },
    ], { duration: 760, easing: 'ease-out' });
    wait();
  };
  for (const ev of ['pointermove', 'scroll', 'keydown', 'touchstart']) addEventListener(ev, wait, { passive: true });
  wait();

  play(650);
}
