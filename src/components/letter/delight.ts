// The small things on every letter page: an ink ring where you press, parts
// of the page that drift in as you reach them, and link names that wave. All of
// it stays still with reduced motion.

const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A soft ring of ink where a link or button is pressed. */
function inkRings() {
  document.addEventListener('pointerdown', (e) => {
    const hit = (e.target as Element).closest('a, button, [data-toy], [data-signature]');
    if (!hit || reduce()) return;
    const ring = document.createElement('span');
    ring.className = 'ink-ring';
    ring.setAttribute('aria-hidden', 'true');
    ring.style.left = `${e.clientX}px`;
    ring.style.top = `${e.clientY}px`;
    document.body.append(ring);
    ring.animate(
      [{ transform: 'translate(-50%, -50%) scale(0)', opacity: 0.4 }, { transform: 'translate(-50%, -50%) scale(1)', opacity: 0 }],
      { duration: 620, easing: 'cubic-bezier(.2,.7,.3,1)' },
    ).onfinish = () => ring.remove();
  }, { passive: true });
}

/** Rows, labels and paragraphs drift up as they come into view; lists one after another. */
const REVEAL = [
  '.letter-row', '.part:not(.part--near) > .part__label', '.big', '.part__body > p', '.name__note', '.care',
  '.stage', '.project__toy', '.shots', '.credits', '.desk',
].join(', ');
function reveals() {
  const els = [...document.querySelectorAll<HTMLElement>(REVEAL)].filter((el) => !el.closest('.part--near'));
  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); seen.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px' });
  for (const el of els) {
    const list = el.closest('.letter-list');
    const i = list ? [...list.querySelectorAll('.letter-row')].indexOf(el) : 0;
    el.style.setProperty('--rd', `${Math.max(0, i) * 70}ms`);
    el.classList.add('reveal');
    seen.observe(el);
  }
}

/** A link's letters lift one after another, like a wave passing under them. */
function waves() {
  for (const a of document.querySelectorAll<HTMLElement>('.letter-foot a, .letter-head a')) {
    const text = a.textContent ?? '';
    a.setAttribute('aria-label', a.getAttribute('aria-label') ?? text);
    a.textContent = '';
    const spans = [...text].map((ch) => {
      const s = document.createElement('span');
      s.className = 'wave';
      s.setAttribute('aria-hidden', 'true');
      s.textContent = ch;
      a.append(s);
      return s;
    });
    let busy = false;
    a.addEventListener('pointerenter', () => {
      if (busy || reduce()) return;
      busy = true;
      spans.forEach((s, i) => s.animate(
        [{ transform: 'translateY(0)' }, { transform: 'translateY(-3px)', offset: 0.35 }, { transform: 'translateY(0)' }],
        { duration: 420, delay: i * 28, easing: 'cubic-bezier(.3,.7,.4,1)' },
      ));
      setTimeout(() => { busy = false; }, spans.length * 28 + 420);
    });
  }
}

export function mountDelight() {
  inkRings();
  if (reduce()) return;
  reveals();
  waves();
}
