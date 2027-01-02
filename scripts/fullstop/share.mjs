// Draws the picture that shows when someone shares a link to a letter page:
// the home page's greeting in Fullstop, 1200 by 630, to public/media/og-letter.png.
//   node scripts/fullstop/share.mjs
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = fileURLToPath(new URL('../../', import.meta.url));
const font = (w) => `@font-face{font-family:Fullstop;font-weight:${w};src:url(data:font/woff2;base64,${readFileSync(`${root}src/fonts/fullstop-${w}.woff2`).toString('base64')})}`;
// The letter's own colors, read from the tokens so they can't drift.
const tokens = readFileSync(`${root}src/styles/tokens.css`, 'utf8');
const color = (name) => {
  const value = tokens.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1];
  if (!value) throw new Error(`No --${name} in src/styles/tokens.css.`);
  return value;
};

const here = '/opt/pw-browsers/chromium';
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || (existsSync(here) ? here : undefined) });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(`<style>
  ${font(300)}${font(400)}
  body { position: relative; box-sizing: border-box; width: 1200px; height: 630px; margin: 0; padding: 0 76px; background: ${color('paper')}; color: ${color('paper-ink')}; font-family: Fullstop; }
  h1 { margin: 0 0 0 -0.08em; padding-top: 150px; font-size: 154px; font-weight: 300; line-height: 1; letter-spacing: -0.02em; white-space: nowrap; }
  h1 span { color: ${color('stop')}; }
  p { margin: 44px 0 0; font-size: 38px; line-height: 1.35; }
  div { position: absolute; left: 76px; right: 76px; bottom: 56px; display: flex; justify-content: space-between; padding-top: 24px; border-top: 1px solid ${color('paper-line')}; color: ${color('paper-ink-2')}; font-size: 30px; }
</style>
<h1>Hi, I’m Ambrose<span>.</span></h1>
<p>I’m a software developer and product manager.</p>
<div><span>Ambrose Vannier</span><span>ambrosevannier.com</span></div>`);
await page.evaluate(() => document.fonts.ready);
const wide = await page.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector('h1')); return r.getBoundingClientRect().right; });
if (wide > 1140) throw new Error(`The greeting is too wide for the picture (${Math.round(wide)}px).`);
await page.screenshot({ path: `${root}public/media/og-letter.png` });
await browser.close();
console.log('public/media/og-letter.png', Math.round(wide));
