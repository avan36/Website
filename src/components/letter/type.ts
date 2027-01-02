// Small typesetting helpers for the letter pages.

/** Straight apostrophes and quotes turned into the curly ones Fullstop draws with a ball and a tail. */
export const curly = (s: string): string =>
  s
    .replace(/(^|[\s([])"/g, '$1“')
    .replace(/"/g, '”')
    .replace(/(^|[\s([“])'/g, '$1‘')
    .replace(/'/g, '’');

/**
 * A title, cut where its full stop goes. The last word and the stop stay on one
 * line. A title that already ends in a mark ("Is my app vibe-coded?") keeps it,
 * and that's the one in color.
 */
export function endTitle(text: string): { lead: string; last: string; stop: string; added: boolean } {
  const t = curly(text.trim());
  const own = /[.?!]$/.test(t);
  const body = own ? t.slice(0, -1) : t;
  // A very long word may break before its last few letters, so it never runs off a phone.
  const cut = Math.max(body.lastIndexOf(' ') + 1, body.length - 16);
  return { lead: body.slice(0, cut), last: body.slice(cut), stop: own ? t.slice(-1) : '.', added: !own };
}
