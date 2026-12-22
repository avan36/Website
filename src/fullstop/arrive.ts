// Plays the full stop's arrival on the home page's heading. The page renders
// the full stop in place, so without JavaScript, or with reduced motion, it
// is simply there. A head script hides it until this runs (`html.fs-wait`).
import { ARRIVALS, arrivalFor, FPS, plan, type Arrival } from './physics';
import { measure } from './measure';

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
    const geo = measure({ box, chars, stop, mark, dotless: arrival === 'tittle' && iIndex >= 0 ? iIndex : undefined });
    const res = plan(arrival, geo);
    const { r } = geo;
    const dur = ((res.frames.length - 1) * 1000) / FPS;

    ball.style.width = ball.style.height = `${2 * r}px`;
    again.style.left = px(geo.tx - 22);
    again.style.top = px(geo.ty - 22);

    const a = ball.animate(
      res.frames.map((f) => ({
        opacity: 1,
        transform: `translate(${px(f.x - r)},${px(f.y - r)}) rotate(${f.a.toFixed(3)}rad) scale(${f.sa.toFixed(3)},${f.sb.toFixed(3)}) rotate(${(-f.a).toFixed(3)}rad)`,
      })),
      { duration: dur, delay, easing: 'linear', fill: 'both' },
    );
    anims.push(a);

    // Each letter the dot lands on gives a little, like a key under a finger.
    const last: Record<number, number> = {};
    for (const h of res.hits) {
      if (h.floor || h.v < 150) continue;
      let best = -1, bd = 1e9;
      geo.chars.forEach((c, i) => {
        if (!c.ch.trim()) return;
        const d = h.x < c.l ? c.l - h.x : h.x > c.r ? h.x - c.r : 0;
        if (d < bd) { bd = d; best = i; }
      });
      if (best < 0 || (last[best] !== undefined && h.t - last[best] < 0.14)) continue;
      last[best] = h.t;
      const c = geo.chars[best], dip = Math.min(3.2, h.v / 350) * geo.s, mid = (c.l + c.r) / 2;
      const tilt = Math.max(-1, Math.min(1, (h.x - mid) / ((c.r - c.l) / 2))) * dip * 0.7;
      anims.push(chars[best].animate([
        { transform: 'translateY(0) rotate(0deg)' },
        { transform: `translateY(${px(dip)}) rotate(${tilt.toFixed(2)}deg)`, offset: 0.16 },
        { transform: `translateY(${px(-dip * 0.3)}) rotate(${(-tilt * 0.3).toFixed(2)}deg)`, offset: 0.48 },
        { transform: 'translateY(0) rotate(0deg)' },
      ], { duration: 560, delay: delay + h.t * 1000, easing: 'cubic-bezier(.3,.7,.4,1)' }));
    }

    if (arrival === 'tittle' && geo.tittle) {
      // A new dot grows back on the i once the first has gone.
      const tt = geo.tittle;
      tittle.style.width = tittle.style.height = px(tt.d);
      tittle.style.left = px(tt.x - tt.d / 2);
      tittle.style.top = px(tt.y - tt.d / 2);
      anims.push(tittle.animate([
        { opacity: 1, transform: 'scale(0)' },
        { opacity: 1, transform: 'scale(1.3)', offset: 0.55 },
        { opacity: 1, transform: 'scale(0.92)', offset: 0.8 },
        { opacity: 1, transform: 'scale(1)' },
      ], { duration: 700, delay: delay + ((res.cfg.hold ?? 0) + 0.9) * 1000, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'both' }));
    }

    if (arrival === 'pendulum' && res.thread.some(Boolean)) {
      // The thread hangs from above the page; when it snaps it springs up and away.
      const H = thread.offsetHeight;
      let lastT = res.thread.find(Boolean)!, snapI = -1;
      const tk = res.frames.map((_, i) => {
        const t = res.thread[i];
        if (t) { lastT = t; return { opacity: 1, transform: `translate(${px(t.x - 0.5)},${px(t.y - H)}) rotate(${(-t.th).toFixed(4)}rad)` }; }
        if (snapI < 0) snapI = i;
        const u = (i - snapI) / FPS, lift = 1400 * u * u + 260 * u;
        return { opacity: Math.max(0, 1 - u / 0.4), transform: `translate(${px(lastT.x - 0.5)},${px(lastT.y - H - lift)}) rotate(${(-lastT.th).toFixed(4)}rad)` };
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
