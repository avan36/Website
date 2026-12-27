// The island page's host. It reads the world, keeps the store, wires the HUD,
// and mounts whichever renderer the visitor picked: the 3D island, the 2D map
// or the text adventure (the list is server-rendered and always there).
// Renderers are loaded with import() only when chosen, so a visitor who only
// reads the list never downloads three.js.

import { readGeo, readWorld } from '../world/client';
import { pageClock, timeLine } from '../world/clock';
import { createStore } from '../world/store';
import { Sound } from './audio';
import { PORTAL_COLOR, portalExit, portalOf } from './portal';
import { createUI } from './ui';
import { probeGL } from './glcontext';
import { isMobile, startGround } from './island/world/terrainJob';
import type { Renderer, RendererContext, RendererHandle, ViewId } from './types';

const LOADERS: Record<Exclude<ViewId, 'list'>, () => Promise<Renderer>> = {
  island: () => import('./island'),
  map: () => import('./map'),
  text: () => import('./text'),
};
const VIEWS: ViewId[] = ['island', 'map', 'text', 'list'];
const NAMES: Record<ViewId, string> = { island: 'Island', map: 'Map', text: 'Text adventure', list: 'List' };

const html = document.documentElement;
// Start fetching the chosen view's code now, while the page reads the world and
// builds its HUD below; mount() picks up the same import when it's ready for it.
{
  const first = html.dataset.view;
  if (first === 'map' || first === 'text' || (first === 'island' && html.classList.contains('isl-gl'))) {
    LOADERS[first]().catch(() => { /* mount() reports it */ });
  }
}
const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel);
const stage = $<HTMLElement>('#isl-stage')!;
const wipe = $<HTMLElement>('#isl-wipe')!;
const card = $<HTMLElement>('#isl-card');
const live = $<HTMLElement>('#isl-live');

const kv = (area: 'local' | 'session') => ({
  get(k: string) {
    try {
      return (area === 'local' ? localStorage : sessionStorage).getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string | null) {
    try {
      const s = area === 'local' ? localStorage : sessionStorage;
      if (v === null) s.removeItem(k);
      else s.setItem(k, v);
    } catch {
      /* storage unavailable */
    }
  },
});
const local = kv('local');
const session = kv('session');

const world = readWorld();
// The 3D island's ground takes a while to work out: a worker starts on it now.
if (html.dataset.view === 'island' && html.classList.contains('isl-gl')) {
  startGround(world, isMobile(matchMedia('(hover: none) and (pointer: coarse)').matches));
}
const geo = readGeo();
const store = createStore(world);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
if (touch) html.classList.add('isl-touch');
const sound = new Sound();

const announce = (msg: string) => {
  if (live) live.textContent = msg;
};
const ui = createUI(world, store, announce);

// When the 3D island comes first, the check opens the context it will draw with.
const gl = probeGL(html.dataset.view === 'island');
if (gl) html.classList.add('isl-gl');

// ---------- Mounting ----------

let view: ViewId = (html.dataset.view as ViewId) || 'list';
let handle: RendererHandle | null = null;
let host: HTMLElement | null = null;
let token = 0;
let returnTo = session.get('island:return');
/** Set while the next view mounts after a trip through the portal. */
let viaPortal = false;

/** What to show instead when a view can't run here. */
const fallback = (v: ViewId): ViewId => (v === 'island' && !gl ? (reducedMotion ? 'list' : 'map') : v);

function unmount() {
  token++;
  handle?.destroy();
  handle = null;
  host?.remove();
  host = null;
  ui.close();
  store.flush();
}

async function mount(v: Exclude<ViewId, 'list'>) {
  const my = ++token;
  html.classList.remove('isl-ready');
  host = document.createElement('div');
  host.className = 'view-host';
  host.dataset.view = v;
  stage.prepend(host);
  const ctx: RendererContext = {
    world,
    geo,
    store,
    host,
    reducedMotion,
    touch,
    sound,
    returnTo,
    viaPortal,
    go,
    portal,
    ui,
    ready: (reveal) => {
      if (my !== token) return;
      html.classList.add('isl-ready', 'isl-hud-on');
      if (reveal !== 'self') revealFrom(reveal);
      session.set('island:return', null);
      returnTo = null;
      viaPortal = false;
      if (!local.get('island:hinted')) window.setTimeout(() => my === token && html.classList.add('isl-hinting'), 3200);
      window.setTimeout(() => html.classList.add('isl-played'), 3200);
    },
    fail: (reason) => {
      if (my !== token) return;
      console.warn(`The ${v} view stopped; switching views.`, reason);
      if (v === 'island') gl3dLost = true;
      void setView(v === 'island' && !reducedMotion ? 'map' : 'list', { persist: false });
    },
    firstMove: () => {
      html.classList.remove('isl-hinting');
      local.set('island:hinted', '1');
      if (touch || window.innerWidth < 640) collapseCard(true);
    },
  };
  try {
    const mod = await LOADERS[v]();
    if (my !== token) return;
    const h = await mod.mount(ctx);
    if (my !== token) return h.destroy();
    handle = h;
    if (document.hidden) h.pause();
  } catch (err) {
    if (my !== token) return;
    ctx.fail(err);
  }
}

let gl3dLost = false;

type ViewOpts = { persist?: boolean; focus?: boolean; url?: boolean };

/** The view we'll really show for a wish: no 3D without WebGL. */
const resolve = (v: ViewId): ViewId => {
  v = fallback(v);
  return v === 'island' && gl3dLost ? (reducedMotion ? 'list' : 'map') : v;
};

async function setView(next: ViewId, { persist = true, focus = false, url }: ViewOpts = {}) {
  url ??= persist;
  next = resolve(next);
  const changed = next !== view || (next !== 'list' && !handle && !host);
  view = next;
  html.dataset.view = next;
  html.classList.toggle('isl-mode-play', next !== 'list');
  html.classList.toggle('isl-mode-list', next === 'list');
  document.querySelectorAll<HTMLButtonElement>('[data-view-set]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.viewSet === next)));
  if (persist) session.set('island:view', next);
  if (url) {
    // Shareable: /island?view=text opens the text adventure.
    const u = new URL(location.href);
    u.searchParams.set('view', next);
    u.hash = '';
    history.replaceState(history.state, '', u);
  }
  if (!changed) return;
  unmount();
  if (next === 'list') {
    html.classList.remove('isl-returning');
    announce('List view.');
    if (focus) $<HTMLElement>('#list-top')?.focus({ preventScroll: true });
    return;
  }
  window.scrollTo(0, 0);
  announce(`${NAMES[next]} view.`);
  await mount(next);
  if (focus) $<HTMLElement>('[data-views-toggle]')?.focus({ preventScroll: true });
}

// ---------- Going into a place ----------

/** Set while the wipe is up and we're waiting for the next page. */
let leaving = 0;

function go(placeId: string, from?: { x: number; y: number }, href?: string) {
  const place = world.places.find((p) => p.id === placeId);
  const to = href?.startsWith('/') ? href : place?.href;
  if (!place || !to || leaving) return;
  store.dispatch({ type: 'move', at: placeId, pos: store.state.presence.pos });
  store.flush();
  session.set('island:wipe', JSON.stringify({ slug: placeId, color: place.color }));
  session.set('island:return', placeId);
  const w = window.innerWidth;
  const h = window.innerHeight;
  const x = from?.x ?? w / 2;
  const y = from?.y ?? h / 2;
  const R = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) + 20;
  wipe.style.background = place.color;
  wipe.hidden = false;
  const anim = wipe.animate([{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${R}px at ${x}px ${y}px)` }], {
    duration: reducedMotion ? 10 : 620,
    easing: 'cubic-bezier(.7,0,.25,1)',
    fill: 'forwards',
  });
  anim.onfinish = () => {
    window.location.assign(to);
    // If we're still here a little later, the navigation never happened: a
    // back swipe while the page loaded, Escape, a dropped connection. Don't
    // leave the visitor under a sheet of color; come back out of the place.
    leaving = window.setTimeout(() => comeBack(placeId), 2500);
  };
  leaving = -1;
}

// ---------- Through the portal ----------

/**
 * Step through the portal into another view: the portal's color swirls out
 * from it to fill the screen, the next view mounts behind that cover with the
 * visitor standing in front of its own portal, and the cover shrinks back into
 * it there (the renderer passes ready() the portal's place on screen).
 */
function portal(next: ViewId, from?: { x: number; y: number }) {
  const p = portalOf(world);
  if (!p || leaving || resolve(next) === view) return;
  const w = window.innerWidth;
  const h = window.innerHeight;
  const x = from?.x ?? w / 2;
  const y = from?.y ?? h / 2;
  const R = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) + 20;
  const swirl = `radial-gradient(circle at ${x}px ${y}px, #f5d0fe 0, #c084fc ${R * 0.12}px, ${PORTAL_COLOR} ${R * 0.45}px, #4c1d95 ${R}px)`;
  wipe.style.background = swirl;
  wipe.hidden = false;
  leaving = -1;
  const anim = wipe.animate([{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${R}px at ${x}px ${y}px)` }], {
    duration: reducedMotion ? 10 : 560,
    easing: 'cubic-bezier(.7,0,.25,1)',
    fill: 'forwards',
  });
  anim.onfinish = () => {
    // Hand over to the cover (under the HUD), which the next view takes down.
    html.style.setProperty('--isl-return', PORTAL_COLOR);
    html.classList.add('isl-returning');
    wipe.hidden = true;
    anim.cancel();
    leaving = 0;
    store.dispatch({ type: 'move', at: p.place, pos: portalExit(p) });
    returnTo = null;
    viaPortal = resolve(next) !== 'list';
    void setView(next);
    window.setTimeout(() => html.classList.remove('isl-returning'), 9000);
  };
}

/**
 * Back on this page after going into a place, whether the browser restored
 * it from the back/forward cache or the trip was cancelled: take the wipe
 * down and play the same return as a fresh visit, under that place's color.
 */
function comeBack(placeId: string | null) {
  window.clearTimeout(leaving);
  leaving = 0;
  wipe.getAnimations().forEach((a) => a.cancel());
  wipe.hidden = true;
  session.set('island:wipe', null);
  const place = placeId ? world.places.find((p) => p.id === placeId) : null;
  returnTo = place ? place.id : null;
  if (view === 'list') return html.classList.remove('isl-returning');
  if (place) {
    html.style.setProperty('--isl-return', place.color);
    html.classList.add('isl-returning');
  }
  unmount();
  void mount(view as Exclude<ViewId, 'list'>);
  // Whatever happens, never leave the cover up.
  window.setTimeout(() => html.classList.remove('isl-returning'), 9000);
}

/** Coming back out of a place: shrink the cover away, centred on (x, y). */
function revealFrom(at?: { x: number; y: number }) {
  const cover = $<HTMLElement>('#isl-cover');
  if (!cover || !html.classList.contains('isl-returning')) return;
  const w = window.innerWidth;
  const h = window.innerHeight;
  const x = at?.x ?? w / 2;
  const y = at?.y ?? h / 2;
  const R = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) + 20;
  const anim = cover.animate([{ clipPath: `circle(${R}px at ${x}px ${y}px)` }, { clipPath: `circle(0px at ${x}px ${y}px)` }], {
    duration: reducedMotion ? 10 : 700,
    easing: 'cubic-bezier(.6,0,.2,1)',
    fill: 'forwards',
  });
  anim.onfinish = () => {
    html.classList.remove('isl-returning');
    anim.cancel();
  };
}

// ---------- HUD ----------

function collapseCard(collapsed: boolean) {
  if (!card) return;
  card.classList.toggle('is-collapsed', collapsed);
  card.querySelector('[data-isl-card-toggle]')?.setAttribute('aria-expanded', String(!collapsed));
  local.set('island:card', collapsed ? 'collapsed' : null);
}
card?.querySelector('[data-isl-card-toggle]')?.addEventListener('click', () => collapseCard(!card.classList.contains('is-collapsed')));
if (local.get('island:card') === 'collapsed') collapseCard(true);

// The island keeps Pacific time, so the card says what time it is there and
// what the sky is doing: that's why it's light, or dark, or golden right now.
const timeEl = card?.querySelector<HTMLElement>('[data-isl-time]');
if (timeEl) {
  const clock = pageClock(location.search);
  const paintTime = () => {
    const now = clock.date();
    const t = timeLine(now, { commute: clock.commute(now), night: store.state.progress.night });
    if (timeEl.textContent !== t.text) timeEl.textContent = t.text;
    timeEl.dataset.part = t.part;
    timeEl.hidden = false;
  };
  paintTime();
  window.setInterval(paintTime, 20_000);
  store.subscribe((_, events) => events.some((e) => e.type === 'night') && paintTime());
}

const soundButtons = document.querySelectorAll<HTMLButtonElement>('[data-isl-sound]');
soundButtons.forEach((b) =>
  b.addEventListener('click', () => {
    sound.setOn(!sound.on);
    soundButtons.forEach((x) => x.setAttribute('aria-pressed', String(sound.on)));
  }),
);

// View switcher: a small disclosure menu.
const viewsToggle = $<HTMLButtonElement>('[data-views-toggle]');
const viewsMenu = $<HTMLElement>('#isl-views-menu');
const setMenu = (open: boolean) => {
  if (!viewsMenu || !viewsToggle) return;
  viewsMenu.hidden = !open;
  viewsToggle.setAttribute('aria-expanded', String(open));
  if (open) viewsMenu.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
};
viewsToggle?.addEventListener('click', () => setMenu(!!viewsMenu?.hidden));
document.addEventListener('pointerdown', (e) => {
  if (viewsMenu && !viewsMenu.hidden && !(e.target as HTMLElement).closest('.isl-views')) setMenu(false);
});
viewsMenu?.addEventListener('keydown', (e) => {
  const items = [...viewsMenu.querySelectorAll<HTMLElement>('.isl-views__item, .isl-views__json a')];
  const i = items.indexOf(document.activeElement as HTMLElement);
  if (e.key === 'Escape') setMenu(false), viewsToggle?.focus();
  if (e.key === 'ArrowDown') e.preventDefault(), items[(i + 1) % items.length]?.focus();
  if (e.key === 'ArrowUp') e.preventDefault(), items[(i - 1 + items.length) % items.length]?.focus();
});
document.querySelectorAll<HTMLButtonElement>('[data-view-set]').forEach((b) =>
  b.addEventListener('click', () => {
    setMenu(false);
    void setView(b.dataset.viewSet as ViewId, { focus: true });
  }),
);

// Word hoard: the count in the HUD, and what happens when a word turns up.
const hoardButtons = document.querySelectorAll<HTMLButtonElement>('[data-hoard-open]');
const paintHoard = (bump = false) => {
  const { found } = store.state.progress;
  const label = `${found.length}/${world.lostWords.length}`;
  document.querySelectorAll('[data-hoard-count]').forEach((el) => (el.textContent = label));
  hoardButtons.forEach((b) => {
    b.setAttribute('aria-label', `Word hoard: ${found.length} of ${world.lostWords.length} lost words found`);
    if (bump) b.classList.remove('is-bump'), void b.offsetWidth, b.classList.add('is-bump');
  });
  html.classList.toggle('isl-hoard-full', found.length === world.lostWords.length);
  html.classList.toggle('is-night', store.state.progress.night);
};
hoardButtons.forEach((b) => b.addEventListener('click', () => ui.openHoard()));
/** Run `fn` once nothing is in the way: a moment from now, or a moment after the open card closes. */
const afterCards = (fn: () => void) =>
  window.setTimeout(() => {
    const dialog = document.getElementById('w-dialog') as HTMLDialogElement | null;
    if (dialog?.open) dialog.addEventListener('close', () => window.setTimeout(fn, 700), { once: true });
    else fn();
  }, 1200);
store.subscribe((_, events) => {
  for (const e of events) {
    if (e.type === 'found') paintHoard(true);
    // Said once the last word's card is closed, as night starts to fall.
    if (e.type === 'hoard-complete')
      afterCards(() =>
        ui.toast({
          title: 'The word hoard is full',
          body: 'Night falls on the island.',
          color: '#ffd56b',
          action: { label: 'See it', run: () => ui.openHoard() },
        }),
      );
    if (e.type === 'night') paintHoard();
  }
  if (!events.some((e) => e.type === 'found')) paintHoard();
});
paintHoard();

// Wardrobe: the count in the HUD, and a toast when a house gives you something to wear.
const wardrobeButtons = document.querySelectorAll<HTMLButtonElement>('[data-wardrobe-open]');
const paintWardrobe = (bump = false) => {
  const n = store.state.progress.wardrobe.length;
  const total = world.outfits.length;
  document.querySelectorAll('[data-wardrobe-count]').forEach((el) => (el.textContent = `${n}/${total}`));
  wardrobeButtons.forEach((b) => {
    b.setAttribute('aria-label', `Wardrobe: ${n} of ${total} outfit pieces unlocked`);
    if (bump) b.classList.remove('is-bump'), void b.offsetWidth, b.classList.add('is-bump');
  });
};
wardrobeButtons.forEach((b) => b.addEventListener('click', () => ui.openWardrobe()));
store.subscribe((state, events) => {
  for (const e of events) {
    if (e.type === 'unlocked') {
      const o = world.outfits.find((x) => x.id === e.id);
      const place = world.places.find((p) => p.id === o?.place);
      if (!o) continue;
      paintWardrobe(true);
      sound.play('pop');
      ui.toast({
        title: `New for your wardrobe: ${o.name}`,
        body: `Found at ${place ? place.title[0].toLowerCase() + place.title.slice(1) : 'the island'}. ${e.count} of ${e.total} pieces.`,
        color: o.color,
        action: state.progress.worn[o.slot] === o.id ? undefined : { label: 'Wear it', run: () => store.dispatch({ type: 'wear', id: o.id }) },
      });
    }
    if (e.type === 'wardrobe-complete')
      afterCards(() =>
        ui.toast({ title: 'The wardrobe is full', body: 'You found something to wear at every house.', color: '#c41e3a', action: { label: 'Dress up', run: () => ui.openWardrobe() } }),
      );
  }
});
paintWardrobe();

// ---------- Page lifecycle ----------

window.addEventListener('hashchange', () => {
  if (location.hash === '#work' && view !== 'list') {
    void setView('list');
    document.getElementById('work')?.scrollIntoView();
  }
});
document.addEventListener('visibilitychange', () => (document.hidden ? handle?.pause() : handle?.resume()));

// bfcache: free the GPU when leaving, rebuild when coming back.
window.addEventListener('pagehide', () => {
  window.clearTimeout(leaving); // we really are leaving
  store.flush();
  unmount();
  sound.dispose();
});
window.addEventListener('pageshow', (e) => {
  if (e.persisted) comeBack(session.get('island:return'));
});

// ---------- Go ----------

{
  // The head script already picked a view before first paint; respect it,
  // but correct it if this device can't run it.
  const first = VIEWS.includes(view) ? view : 'list';
  const fixed = fallback(first);
  if (fixed === 'list') session.set('island:return', null);
  view = '' as ViewId; // so setView mounts it
  void setView(fixed, { persist: fixed !== first, url: false });
}

// Test and debug handle: dev builds, or production with ?debug.
if (import.meta.env.DEV || new URLSearchParams(location.search).has('debug')) {
  (window as unknown as { __world?: unknown }).__world = { world, store, geo, go, portal, setView: (v: ViewId) => setView(v) };
}
