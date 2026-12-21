// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { readdirSync, readFileSync } from 'node:fs';

// Posts flagged "Also on middleplace.app" name that copy as canonical, so the
// sitemap leaves their copies here out.
const onMiddleplace = readdirSync('posts')
  .filter((f) => f.endsWith('.md'))
  .filter((f) => /^middleplace:\s*true\s*$/m.test(readFileSync(`posts/${f}`, 'utf8').split(/^---\s*$/m)[1] ?? ''))
  .map((f) => `/blog/${f.slice(0, -3)}`);

export default defineConfig({
  site: 'https://www.ambrosevannier.com',
  // Emit flat `name.html` files. With Vercel's cleanUrls they're served at
  // `/name`, and the old `/blog.html` and `/blog/<slug>.html` links redirect.
  build: { format: 'file' },
  trailingSlash: 'never',
  markdown: {
    // Code blocks follow the reader's light/dark theme (see blog Prose styles).
    shikiConfig: { themes: { light: 'github-light', dark: 'github-dark' }, defaultColor: false },
  },
  vite: {
    // three.js is one deliberately large, lazy-loaded chunk for the island.
    build: { chunkSizeWarningLimit: 700 },
  },
  integrations: [
    sitemap({
      // The app sub-sites keep their own hand-written pages. /contact is kept
      // out because robots.txt keeps every robot off it.
      filter: (page) =>
        !page.includes('/admin') && !page.endsWith('/contact') && !onMiddleplace.some((p) => page.endsWith(p)),
    }),
  ],
});
