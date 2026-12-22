// The small things on every letter page: an ink ring where you press, parts
// of the page that drift in as you reach them, link names that wave, the sun
// on a project page that leans toward you, and the bookmark that grows as you
// read a post. All of it stays still with reduced motion.

const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A soft ring of ink where a link or button is pressed. */
function inkRings() {
  document.addEventListener('pointerdown', (e) => {
    const hit = (e.target as Element).closest('a, button, [data-toy], [data-signature], .sun');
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

/** Rows, rules and paragraphs drift up as they come into view; lists one after another. */
const REVEAL = [
  '.letter-row', '.letter-label', '.ornament:not(.hero__rule)', '.making', '.closing > p',
  '.about__copy > p', '.about__links', '.index-feed', '.year__label', '.post-signoff', '.post-pager',
  '.project__toy', '.shots', '.credits', '.next',
].join(', ');
function reveals() {
  const els = [...document.querySelectorAll<HTMLElement>(REVEAL)].filter((el) => !el.closest('.hello, .post-head, .index-head'));
  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); seen.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px' });
  for (const el of els) {
    const list = el.closest('.letter-list, .facts');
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

/** A project's sun leans toward the pointer, and a tap sends out a ripple. */
function suns() {
  for (const sun of document.querySelectorAll<HTMLElement>('.hero .sun')) {
    const stage = sun.parentElement!;
    stage.addEventListener('pointermove', (e) => {
      if (reduce() || e.pointerType !== 'mouse') return;
      const r = sun.getBoundingClientRect();
      const x = (e.clientX - (r.left + r.width / 2)) / r.width, y = (e.clientY - (r.top + r.height / 2)) / r.height;
      sun.style.transform = `perspective(600px) rotateY(${(x * 14).toFixed(1)}deg) rotateX(${(-y * 14).toFixed(1)}deg)`;
    });
    stage.addEventListener('pointerleave', () => { sun.style.transform = ''; });
    sun.addEventListener('click', () => {
      if (reduce()) return;
      const ring = document.createElement('span');
      ring.className = 'sun__burst';
      ring.setAttribute('aria-hidden', 'true');
      sun.append(ring);
      ring.animate([{ transform: 'scale(1)', opacity: 0.8 }, { transform: 'scale(1.9)', opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => ring.remove();
      sun.querySelector('.sun__icon, .sun__landmark')?.animate(
        [{ rotate: '0deg', scale: '1' }, { rotate: '200deg', scale: '1.12', offset: 0.6 }, { rotate: '360deg', scale: '1' }],
        { duration: 900, easing: 'cubic-bezier(.3,.7,.4,1)', composite: 'add' },
      );
    });
  }
}

/** On a post, a bookmark ribbon at the right grows as you read, and settles at the end. */
function readingRibbon() {
  const ribbon = document.querySelector<HTMLElement>('[data-reading-ribbon]');
  const body = document.querySelector<HTMLElement>('.post .prose');
  if (!ribbon || !body) return;
  let done = false;
  const update = () => {
    const r = body.getBoundingClientRect();
    const read = Math.min(1, Math.max(0, (innerHeight * 0.6 - r.top) / r.height));
    ribbon.style.setProperty('--read', read.toFixed(3));
    if (read >= 1 && !done) {
      done = true;
      if (!reduce()) ribbon.animate([{ rotate: '0deg' }, { rotate: '6deg' }, { rotate: '-4deg' }, { rotate: '2deg' }, { rotate: '0deg' }], { duration: 1200, easing: 'ease-out' });
    }
    if (read < 1) done = false;
  };
  let queued = false;
  addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; update(); });
  }, { passive: true });
  addEventListener('resize', update);
  update();
}

export function mountDelight() {
  inkRings();
  readingRibbon();
  if (reduce()) return;
  reveals();
  waves();
  suns();
}
