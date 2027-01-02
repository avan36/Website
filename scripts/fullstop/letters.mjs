// Reads "Hi, I’m Ambrose" from the real font in Chromium, with the same code the
// page uses (src/fullstop/measure.ts), and writes it where the tests find it.
//   node scripts/fullstop/letters.mjs
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from '@playwright/test';

const root = fileURLToPath(new URL('../../', import.meta.url));
const TEXT = 'Hi, I’m Ambrose';
const { outputFiles } = await build({
  stdin: { contents: `export * from './src/fullstop/measure';`, resolveDir: root, loader: 'ts' },
  bundle: true, write: false, format: 'iife', globalName: 'measure',
});
const font = readFileSync(`${root}src/fonts/fullstop-300.woff2`).toString('base64');

// The same browser the e2e tests use (playwright.config.ts).
const here = '/opt/pw-browsers/chromium';
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || (existsSync(here) ? here : undefined) });
const page = await browser.newPage();
await page.setContent(`<style>@font-face{font-family:Fullstop;font-weight:300;src:url(data:font/woff2;base64,${font})}
  h1{font:300 80px/1 Fullstop;letter-spacing:-0.02em}</style><h1>${TEXT}</h1>`);
await page.addScriptTag({ content: outputFiles[0].text });
const data = await page.evaluate(async (text) => {
  await document.fonts.load('300 80px Fullstop', text);
  const h1 = document.querySelector('h1'), chars = [...text], i = chars.indexOf('i');
  const geo = measure.readHeading(chars, h1), { tittle } = measure.readHeading(chars, h1, i);
  const glyphs = {};
  for (const ch of new Set([...chars.filter((c) => c.trim()), '\u0131'])) {
    const k = measure.inkOf(ch, '300 80px Fullstop'), rows = [];
    for (let y = 0; y < k.h; y++) {
      const runs = [];
      for (let x = 0; x < k.w; x++) if (k.bits[y * k.w + x]) { let n = 1; while (k.bits[y * k.w + x + n]) n++; runs.push(x, n); x += n; }
      rows.push(runs.join(' '));
    }
    const first = rows.findIndex(Boolean);
    while (!rows.at(-1)) rows.pop();
    glyphs[ch] = { w: k.w, h: k.h, ox: k.ox, oy: k.oy, first, rows: rows.slice(first).join(',') };
  }
  return { r: geo.r, tx: geo.tx, ty: geo.ty, tittle, letters: geo.letters.map((c) => [c.ch, c.l, c.r]), glyphs };
}, TEXT);
await browser.close();
writeFileSync(`${root}src/fullstop/__tests__/letters.json`, JSON.stringify(data));
console.log(data.r, data.tx, data.ty, data.tittle, data.letters);
