// Every main page loads without errors, on a desktop and on a phone.
import { expect, test } from '@playwright/test';
import { expectNoHorizontalScroll, islandReady, phone, watchErrors } from './helpers';

const PAGES = [
  '/',
  '/island',
  '/island?view=map',
  '/island?view=text',
  '/island?view=list',
  '/about',
  '/colophon',
  '/blueprint',
  '/blog',
  '/contact',
  '/adventure',
  '/work/middle-place',
  '/work/busy-beer',
  '/work/map-of-evolution',
  '/work/privacy-research',
  '/work/quizmate',
  '/work/eqoscan',
  '/work/etymon',
];
const MISSING = '/this-page-does-not-exist';

for (const [name, device] of [
  ['desktop', { viewport: { width: 1280, height: 800 } }],
  ['phone', phone(390, 844)],
] as const) {
  test.describe(name, () => {
    test.use(device);

    test(`pages load with no errors (${name})`, async ({ context, page }) => {
      // The first blog post, whatever it is today.
      const blog = await page.request.get('/blog');
      const post = (await blog.text()).match(/href="(\/blog\/[^"#?]+)"/)?.[1];
      expect(post, 'a post linked from /blog').toBeTruthy();

      for (const path of [...PAGES, post!]) {
        await test.step(path, async () => {
          // A fresh tab each time: the island remembers its view per tab.
          const page = await context.newPage();
          const errors = watchErrors(page);
          const res = await page.goto(path, { waitUntil: 'load' });
          expect(res?.status(), `${path} status`).toBe(200);
          if (path.startsWith('/island')) {
            await islandReady(page, path.match(/view=(\w+)/)?.[1]);
            // A moment for the first frames and any late errors.
            await page.waitForTimeout(1000);
          } else {
            await expect(page.locator('h1').first()).toBeVisible();
          }
          await expectNoHorizontalScroll(page);
          expect(errors, `errors on ${path}`).toEqual([]);
          await page.close();
        });
      }

      await test.step('404', async () => {
        const errors = watchErrors(page, { allow404: true });
        const res = await page.goto(MISSING);
        expect(res?.status()).toBe(404);
        await expect(page.locator('h1').first()).toBeVisible();
        await expectNoHorizontalScroll(page);
        expect(errors).toEqual([]);
      });
    });
  });
}

test.describe('the home page', () => {
  test('reads as a letter, with nothing heavy loaded', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: "Hi, I'm Ambrose." })).toBeVisible();
    await expect(page.locator('.post').first()).toBeVisible();
    await expect(page.getByRole('link', { name: 'All writing' })).toHaveAttribute('href', '/blog');
    await expect(page.locator('canvas')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('the full stop arrives, comes to rest, and comes again when pressed', async ({ page }) => {
    const errors = watchErrors(page);
    await page.addInitScript(() => localStorage.setItem('fullStopArrival', '0'));
    await page.goto('/');
    const stop = page.locator('[data-stop]');
    const ball = page.locator('[data-ball]');
    const resting = () =>
      page.waitForFunction(
        () =>
          !document.documentElement.classList.contains('fs-wait') &&
          (document.querySelector('[data-stop]') as HTMLElement).style.color === '' &&
          document.querySelector('[data-ball]')!.getAnimations().length === 0,
        null,
        { timeout: 15_000 },
      );
    // On its way, the full stop is the moving dot, not the glyph.
    await expect.poll(() => ball.evaluate((el) => el.getAnimations().length)).toBeGreaterThan(0);
    await expect(stop).toHaveCSS('color', 'rgba(0, 0, 0, 0)');
    await resting();
    await expect(stop).not.toHaveCSS('color', 'rgba(0, 0, 0, 0)');
    expect(await page.evaluate(() => localStorage.getItem('fullStopArrival'))).toBe('1');

    await page.getByRole('button', { name: 'Bring the full stop in again' }).click();
    await expect.poll(() => ball.evaluate((el) => el.getAnimations().length)).toBeGreaterThan(0);
    await resting();
    expect(await page.evaluate(() => localStorage.getItem('fullStopArrival'))).toBe('2');
    expect(errors).toEqual([]);
  });

  test('all ten arrivals end exactly where the full stop goes', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/');
    const ball = page.locator('[data-ball]');
    for (let i = 0; i < 10; i++) {
      await page.evaluate((n) => localStorage.setItem('fullStopArrival', String(n)), i);
      const old = await ball.evaluate((el) => { const a = el.getAnimations()[0]; (window as any).was = a; return !!a; });
      await page.keyboard.press('.');
      await page.waitForFunction(() => { const a = document.querySelector('[data-ball]')!.getAnimations()[0]; return a && a !== (window as any).was; });
      const off = await ball.evaluate((el) => {
        const a = el.getAnimations()[0], t = a.effect!.getComputedTiming();
        a.pause();
        a.currentTime = Number(t.delay) + Number(t.duration) - 0.01;
        const b = el.getBoundingClientRect(), again = document.querySelector('[data-again]')!.getBoundingClientRect();
        a.currentTime = Number(t.delay);
        const start = el.getBoundingClientRect();
        return { x: b.x + b.width / 2 - again.x - 22, y: b.y + b.height / 2 - again.y - 22, moved: Math.hypot(start.x - b.x, start.y - b.y) };
      });
      expect(Math.abs(off.x), `arrival ${i}, ${old}`).toBeLessThan(0.6);
      expect(Math.abs(off.y), `arrival ${i}`).toBeLessThan(0.6);
      expect(off.moved, `arrival ${i}`).toBeGreaterThan(100);
    }
    expect(errors).toEqual([]);
  });

  test('every letter page is set in Fullstop, and its title ends in a full stop in color', async ({ page }) => {
    const ink = async (path: string) => {
      await page.goto(path);
      const stop = page.locator('.letter-title__stop');
      await expect(stop).toHaveText(/^[.?!]$/);
      expect(await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('300 40px Fullstop'); }), `${path} font`).toBe(true);
      await expect(page.locator('.letter-title')).toHaveCSS('font-family', /^Fullstop/);
      // Once it has dropped in, the stop is beside the last word, never on a line of its own.
      expect(await page.evaluate(() => {
        for (const el of document.querySelectorAll('.letter-title, .letter-title__stop')) el.getAnimations().forEach((m) => m.finish());
        const at = document.querySelector('.letter-title__stop')!, word = at.parentElement!.firstChild!, r = document.createRange();
        r.selectNodeContents(word);
        return Math.abs(r.getBoundingClientRect().bottom - at.getBoundingClientRect().bottom) < at.getBoundingClientRect().height / 2;
      }), `${path} stop beside its word`).toBe(true);
      return stop.evaluate((el) => getComputedStyle(el).color);
    };
    const blue = await ink('/about');
    for (const path of ['/blog', '/contact', '/adventure', '/colophon', '/blueprint']) expect(await ink(path), path).toBe(blue);
    // A project's page ends in the project's own color, the color of the band under it.
    for (const slug of ['middle-place', 'etymon', 'quizmate']) {
      const own = await ink(`/work/${slug}`);
      expect(own, slug).not.toBe(blue);
      await expect(page.locator('.band')).toHaveCSS('background-color', own);
    }
  });

  test('every word you can tap in the intro does its thing, and the words stay the same', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/');
    const intro = page.locator('[data-word-toys]');
    const before = await intro.innerText();
    const words = await intro.locator('[data-toy]').evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.toy));
    expect(words).toEqual(['software', 'developer', 'product', 'manager', 'tools', 'apps', 'care']);
    for (const word of words) await intro.locator(`[data-toy="${word}"]`).click();
    await expect.poll(() => intro.locator('.toy__bit').count()).toBeGreaterThan(0);
    // Everything they add goes away again, and the sentence reads as it did.
    await expect.poll(() => intro.locator('.toy__bit').count(), { timeout: 5_000 }).toBe(0);
    expect(await intro.innerText()).toBe(before);
    expect(errors).toEqual([]);
  });

  test('the signature writes itself in when it comes into view', async ({ page }) => {
    await page.goto('/blog/personal-accounts-beat-brand-accounts');
    const sig = page.locator('[data-signature]');
    await expect(sig).toHaveAttribute('aria-label', 'Ambrose');
    await sig.scrollIntoViewIfNeeded();
    await expect(sig).toHaveClass(/is-writing/);
  });

  test('with reduced motion the full stop is simply there', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.locator('[data-stop]')).not.toHaveCSS('color', 'rgba(0, 0, 0, 0)');
    await expect.poll(() => page.locator('[data-ball]').evaluate((el) => el.getAnimations().length)).toBe(0);
  });

  test('the foot of the page opens the island, and the island comes back home', async ({ page }) => {
    await page.goto('/');
    await page.locator('.letter-foot').getByRole('link', { name: 'The island' }).click();
    await page.waitForURL('**/island');
    await islandReady(page);
    await page.locator('.isl-brand').click();
    await page.waitForURL((url) => url.pathname === '/');
    await expect(page.getByRole('heading', { level: 1, name: "Hi, I'm Ambrose." })).toBeVisible();
  });

  test('old links still land: views on the island, work on the home page', async ({ page }) => {
    await page.goto('/?view=text');
    await page.waitForURL('**/island?view=text');
    await islandReady(page, 'text');
    await page.goto('/#work');
    await expect(page.locator('#work')).toBeInViewport();
    await expect(page.locator('#work').getByRole('link', { name: 'middle place' })).toHaveAttribute('href', 'https://middleplace.app');
    await expect(page.locator('#work').getByRole('link', { name: 'busy beer' })).toHaveAttribute('href', 'https://busybeer.app/');
  });

  test('the footer leaves out the adventure and how it works, which keep their addresses', async ({ page }) => {
  for (const path of ['/', '/about', '/blog']) {
    await page.goto(path);
    await expect(page.locator('.letter-foot a[href="/rss.xml"]')).toBeAttached();
    await expect(page.locator('.letter-foot a[href="/adventure"]')).toHaveCount(0);
    await expect(page.locator('.letter-foot a[href="/colophon"]')).toHaveCount(0);
  }
  expect((await page.goto('/colophon'))?.status()).toBe(200);
  expect((await page.goto('/adventure'))?.status()).toBe(200);
});

test('a shared link shows the letter, and the island shows the island', async ({ page }) => {
  const picture = async (path: string) => {
    const html = await (await page.request.get(path)).text();
    return new URL(html.match(/property="og:image" content="([^"]+)"/)![1]).pathname;
  };
  for (const path of ['/', '/blog', '/about', '/contact', '/work/etymon']) expect(await picture(path), path).toBe('/media/og-letter.png');
  expect(await picture('/island')).toBe('/media/og-default.png');
  for (const src of ['/media/og-letter.png', '/media/og-default.png']) {
    const png = await (await page.request.get(src)).body();
    // A PNG keeps its width and height in bytes 16 to 23.
    expect([png.readUInt32BE(16), png.readUInt32BE(20)], src).toEqual([1200, 630]);
  }
});

test('every letter page has the letterhead home and the island at its foot', async ({ page }) => {
    for (const path of ['/about', '/contact', '/adventure', '/blueprint', '/colophon', '/blog']) {
      await page.goto(path);
      await expect(page.locator('.letter-head a[href="/"]'), path).toBeVisible();
      await expect(page.locator('.letter-foot a[href="/island"]'), path).toBeVisible();
      await expect(page.locator('.letter-foot a[href="/contact"]'), path).toBeVisible();
    }
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the home page and the list can still be read', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: "Hi, I'm Ambrose." })).toBeVisible();
    await expect(page.locator('[data-stop]')).toHaveText('.');
    await expect(page.locator('[data-stop]')).not.toHaveCSS('color', 'rgba(0, 0, 0, 0)');
    await page.goto('/island');
    await expect(page.locator('#work-title')).toBeVisible();
  });
});

test('with reduced motion the island opens on the list', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/island');
  await islandReady(page, 'list');
});

test('world.json is valid JSON with places and lost words', async ({ request }) => {
  const res = await request.get('/world.json');
  expect(res.ok()).toBe(true);
  const world = await res.json();
  expect(Array.isArray(world.places) && world.places.length).toBeTruthy();
  expect(Array.isArray(world.lostWords) && world.lostWords.length).toBeTruthy();
  expect(world.activities.some((a: { kind: string }) => a.kind === 'portal')).toBe(true);
});

test('pack.json is the portable half: content with every link absolute', async ({ request }) => {
  const res = await request.get('/pack.json');
  expect(res.ok()).toBe(true);
  const pack = await res.json();
  expect(pack.projects.length).toBeGreaterThan(0);
  expect(pack.projects.every((p: { page: string }) => p.page.startsWith('https://'))).toBe(true);
  expect(pack.play.lostWords.length).toBeGreaterThan(0);
  expect(pack).not.toHaveProperty('places');
  const schema = await request.get('/pack.schema.json');
  expect(schema.ok()).toBe(true);
  expect((await schema.json()).title).toBe('Content pack');
});
