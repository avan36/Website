import { describe, expect, it } from 'vitest';
import { curly, endTitle } from '../type';

describe('curly', () => {
  it('turns apostrophes and quotes the right way', () => {
    expect(curly("I'm glad you're here")).toBe('I’m glad you’re here');
    expect(curly(`She said "hi" and 'bye'`)).toBe('She said “hi” and ‘bye’');
    expect(curly('Already ’curly“')).toBe('Already ’curly“');
  });
});

describe('endTitle', () => {
  it('ends every title in one mark, on the same line as the last word', () => {
    expect(endTitle('The beauty of Brevity')).toEqual({ lead: 'The beauty of ', last: 'Brevity', stop: '.', added: true });
    expect(endTitle('Writing')).toEqual({ lead: '', last: 'Writing', stop: '.', added: true });
  });
  it("keeps a title's own mark instead of adding another", () => {
    expect(endTitle('Is my app vibe-coded?')).toEqual({ lead: 'Is my app ', last: 'vibe-coded', stop: '?', added: false });
    expect(endTitle('Drop me a line.')).toMatchObject({ last: 'line', stop: '.', added: false });
  });
  it('lets a very long word break', () => {
    const t = endTitle('Internationalizationally');
    expect(t.lead + t.last).toBe('Internationalizationally');
    expect(t.last).toHaveLength(16);
  });
});
