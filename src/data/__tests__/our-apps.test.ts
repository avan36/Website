import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Our apps' About pages read this file, and quietly show their built-in copy if
// they can't. So a mistake in it would never show: it has to fail here instead.
const folder = new URL('../../../public/our-apps/', import.meta.url);
const text = readFileSync(new URL('list.json', folder), 'utf8');
const list = JSON.parse(text);

describe('the list of our apps', () => {
  it('has a sentence for each of us, and for both', () => {
    for (const who of ['both', 'ambrose', 'jeremy']) expect(list.sentence[who], who).toMatch(/\]\(https:\/\//);
  });

  it('gives every app what the About page needs', () => {
    for (const app of list.apps) {
      expect(Number.isInteger(app.id), app.name).toBe(true);
      expect(app.name).toBeTruthy();
      expect(app.line, app.name).toBeTruthy();
      expect(['ambrose', 'jeremy', 'both'], app.name).toContain(app.by);
      expect(existsSync(new URL(`${app.icon}.png`, folder)), `${app.icon}.png`).toBe(true);
    }
    expect(new Set(list.apps.map((app: { id: number }) => app.id)).size).toBe(list.apps.length);
  });

  it('has no em dashes', () => {
    expect(text).not.toContain('\u2014');
  });
});
