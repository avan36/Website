// Little things that happen when you tap a word in "I'm a software developer
// and product manager. I make tools ... and apps that treat people's lives
// with care." Each word has its own: software types itself again, developer
// gets its braces, product bursts into the colors of everything I've made,
// manager puts its letters in order, tools tighten, apps get a notification,
// and care sends up a heart. Nothing here changes the words themselves.

const EASE = 'cubic-bezier(.3,.7,.4,1)';
const SPRING = 'cubic-bezier(.34,1.56,.64,1)';

type Toy = (word: HTMLElement, colors: string[]) => void;

/** Each letter of the word in its own span, once. */
function letters(word: HTMLElement): HTMLElement[] {
  if (!word.dataset.split) {
    const text = word.textContent ?? '';
    word.textContent = '';
    for (const ch of text) {
      const s = document.createElement('span');
      s.className = 'toy__ch';
      s.textContent = ch;
      word.append(s);
    }
    word.dataset.split = '1';
  }
  return [...word.querySelectorAll<HTMLElement>('.toy__ch')];
}

/** A decoration that lives inside the word for a moment, then goes. */
function bit(word: HTMLElement, cls: string, text = ''): HTMLElement {
  const b = document.createElement('span');
  b.className = `toy__bit ${cls}`;
  b.setAttribute('aria-hidden', 'true');
  b.textContent = text;
  word.append(b);
  return b;
}
const gone = (a: Animation, el: Element) => { a.onfinish = () => el.remove(); };

const busy = new WeakSet<HTMLElement>();
const once = (word: HTMLElement, ms: number) => {
  if (busy.has(word)) return false;
  busy.add(word);
  setTimeout(() => busy.delete(word), ms);
  return true;
};

const toys: Record<string, Toy> = {
  // Typed again, letter by letter, behind a blinking caret.
  software(word) {
    const ls = letters(word);
    if (!once(word, ls.length * 70 + 900)) return;
    const caret = bit(word, 'toy__caret');
    ls.forEach((l, i) => {
      l.animate([{ opacity: 0 }, { opacity: 0, offset: 0.001 }, { opacity: 1 }], { duration: 10, delay: 120 + i * 70, fill: 'backwards' });
    });
    const end = 120 + ls.length * 70;
    const left = word.getBoundingClientRect().left;
    const total = end + 700;
    const at = (x: number, opacity: number, ms: number) => ({ transform: `translateX(${x.toFixed(1)}px)`, opacity, offset: ms / total, easing: 'steps(1, end)' });
    const xs = ls.map((l) => l.getBoundingClientRect().right - left);
    const last = xs.at(-1)!;
    // The caret steps along behind each letter, then blinks twice and goes.
    gone(caret.animate([
      at(0, 1, 0),
      ...xs.map((x, i) => at(x, 1, 120 + (i + 1) * 70)),
      at(last, 0, end + 175),
      at(last, 1, end + 350),
      at(last, 0, end + 525),
      at(last, 0, total),
    ], { duration: total }), caret);
  },

  // Braces spring out around it, as if it were a block of code.
  developer(word) {
    if (!once(word, 1300)) return;
    for (const [side, ch] of [[-1, '{'], [1, '}']] as const) {
      const b = bit(word, `toy__brace toy__brace--${side < 0 ? 'l' : 'r'}`, ch);
      gone(b.animate([
        { opacity: 0, transform: `translateX(${-side * 10}px) scale(.4)` },
        { opacity: 1, transform: 'translateX(0) scale(1.15)', offset: 0.18 },
        { opacity: 1, transform: 'translateX(0) scale(1)', offset: 0.3 },
        { opacity: 1, transform: 'translateX(0) scale(1)', offset: 0.75 },
        { opacity: 0, transform: `translateX(${-side * 6}px) scale(.8)` },
      ], { duration: 1300, easing: EASE }), b);
    }
    word.animate([{ color: 'var(--paper-blue)' }, { color: 'var(--paper-blue)', offset: 0.75 }, { color: 'inherit' }], { duration: 1300 });
  },

  // A little burst in the colors of the products themselves.
  product(word, colors) {
    const n = 14;
    for (let i = 0; i < n; i++) {
      const dot = bit(word, 'toy__confetti');
      dot.style.background = colors[i % colors.length] ?? 'var(--paper-blue)';
      if (i % 3 === 0) dot.style.borderRadius = '1px';
      const a = -Math.PI / 2 + (i / (n - 1) - 0.5) * 2.4 + (Math.random() - 0.5) * 0.3;
      const v = 60 + Math.random() * 50, vx = Math.cos(a) * v, vy = Math.sin(a) * v;
      const frames = Array.from({ length: 9 }, (_, k) => {
        const t = k / 8;
        return { transform: `translate(${(vx * t).toFixed(1)}px, ${(vy * t + 110 * t * t).toFixed(1)}px) rotate(${(t * 360 * (i % 2 ? 1 : -1)).toFixed(0)}deg)`, opacity: t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3 };
      });
      gone(dot.animate(frames, { duration: 900 + Math.random() * 300, easing: 'cubic-bezier(.2,.6,.4,1)' }), dot);
    }
    word.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.08)', offset: 0.25 }, { transform: 'scale(1)' }], { duration: 420, easing: SPRING });
  },

  // Its letters put themselves in order, then go back to work.
  manager(word) {
    const ls = letters(word);
    if (!once(word, 1700)) return;
    const boxes = ls.map((l) => l.getBoundingClientRect());
    const sorted = ls.map((l, i) => ({ l, i, ch: l.textContent! })).sort((a, b) => a.ch.localeCompare(b.ch) || a.i - b.i);
    let x = boxes[0].left;
    sorted.forEach(({ l, i }, k) => {
      const dx = x - boxes[i].left;
      x += boxes[i].width;
      const lift = (k % 2 ? -1 : 1) * 5;
      l.animate([
        { transform: 'translate(0, 0)' },
        { transform: `translate(${dx * 0.5}px, ${lift}px)`, offset: 0.15 },
        { transform: `translate(${dx}px, 0)`, offset: 0.3 },
        { transform: `translate(${dx}px, 0)`, offset: 0.62 },
        { transform: `translate(${dx * 0.5}px, ${-lift}px)`, offset: 0.78 },
        { transform: 'translate(0, 0)' },
      ], { duration: 1700, easing: 'ease-in-out' });
    });
  },

  // A quarter turn back and forth, as if it were being tightened.
  tools(word) {
    if (!once(word, 800)) return;
    word.animate([
      { transform: 'rotate(0)' }, { transform: 'rotate(-9deg)', offset: 0.2 }, { transform: 'rotate(7deg)', offset: 0.45 },
      { transform: 'rotate(-3deg)', offset: 0.7 }, { transform: 'rotate(0)' },
    ], { duration: 800, easing: 'ease-in-out' });
    const s = bit(word, 'toy__spark', '✦');
    gone(s.animate([{ opacity: 0, transform: 'scale(0) rotate(0)' }, { opacity: 1, transform: 'scale(1) rotate(90deg)', offset: 0.5 }, { opacity: 0, transform: 'scale(.4) rotate(180deg)' }], { duration: 700, delay: 280, easing: EASE, fill: 'backwards' }), s);
  },

  // A notification. Tap again and there are more.
  apps(word) {
    let badge = word.querySelector<HTMLElement>('.toy__badge');
    const fresh = !badge;
    badge ??= bit(word, 'toy__badge');
    const n = Number(badge.dataset.n ?? 0) + 1;
    badge.dataset.n = String(n);
    badge.textContent = n > 9 ? '9+' : String(n);
    badge.getAnimations().forEach((a) => a.cancel());
    const a = badge.animate([
      { transform: fresh ? 'scale(0)' : 'scale(1)', opacity: 1 },
      { transform: 'scale(1.3)', opacity: 1, offset: 0.12 },
      { transform: 'scale(1)', opacity: 1, offset: 0.22 },
      { transform: 'scale(1)', opacity: 1, offset: 0.85 },
      { transform: 'scale(0)', opacity: 0 },
    ], { duration: 2600, easing: SPRING });
    a.onfinish = () => badge!.remove();
    word.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-4deg)', offset: 0.25 }, { transform: 'rotate(4deg)', offset: 0.5 }, { transform: 'rotate(-2deg)', offset: 0.75 }, { transform: 'rotate(0)' }], { duration: 380 });
  },

  // A heart floats up and away.
  care(word) {
    const h = bit(word, 'toy__heart');
    h.innerHTML = '<svg viewBox="0 0 24 22" width="100%" height="100%"><path d="M12 21s-8.5-5.3-10.6-10.4C-.3 6.4 2.3 1.5 6.8 1.5c2.4 0 4 1.3 5.2 3.1 1.2-1.8 2.8-3.1 5.2-3.1 4.5 0 7.1 4.9 5.4 9.1C20.5 15.7 12 21 12 21z" fill="currentColor"/></svg>';
    const sway = (Math.random() - 0.5) * 24;
    gone(h.animate([
      { transform: 'translate(0, 0) scale(.3)', opacity: 0 },
      { transform: 'translate(0, -8px) scale(1.15)', opacity: 1, offset: 0.18 },
      { transform: `translate(${sway * 0.6}px, -26px) scale(1)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${sway}px, -46px) scale(.9)`, opacity: 0 },
    ], { duration: 1500, easing: 'cubic-bezier(.2,.7,.4,1)' }), h);
  },
};

export function mountWordToys(root: HTMLElement) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const colors = (root.dataset.colors ?? '').split(',').filter(Boolean);
  root.addEventListener('click', (e) => {
    const word = (e.target as Element).closest<HTMLElement>('[data-toy]');
    if (!word || reduce.matches) return;
    toys[word.dataset.toy!]?.(word, colors);
  });
}

export const TOY_WORDS = Object.keys(toys);
