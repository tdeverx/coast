import { describe, expect, test } from 'bun:test';
import { find, plain, wordsOf } from '../src/lib/reading/pages/book';
import { Font, lay, sheetAt, words, type Box } from '../src/lib/reading/pages/layout';

const text = Array.from({ length: 60 }, (_, i) => `Paragraph ${i} says that the whale—white as wool—went down, and that nobody aboard the ship had seen it well-rested since the morning.`).join('\n\n');
const chapter = plain('one', 'One', text), box: Box = { width: 400, height: 600, top: 40, bottom: 40, inner: 30, outer: 30 };
const font = new Font((word) => word.length * 0.5);

describe('words', () => {
  test('a line may break after a dash, without a space there', () => {
    const { from, to, gap } = wordsOf({ text: 'whale—white as', blocks: [{ from: 0, to: 14, kind: 'text' }], spans: [] });
    expect([...from].map((at, i) => 'whale—white as'.slice(at, to[i]))).toEqual(['whale—', 'white', 'as']);
    expect([...gap]).toEqual([0, 0, 1]);
  });
  test('finds words in any case, with what stands round them', () => {
    const found = find([chapter], 'THE WHALE');
    expect(found).toHaveLength(60);
    expect(found[0]!.words).toBe('the whale');
  });
});

describe('pages', () => {
  for (const size of [12, 18, 31]) test(`every word stands on one page and inside it, at ${size}`, () => {
    const sheets = lay(chapter, 0, font, box, { size, line: 1.5 }), all = sheets.flatMap(({ lines }) => lines);
    expect(all[0]!.from).toBe(0);
    for (let i = 1; i < all.length; i++) expect(all[i]!.from).toBe(all[i - 1]!.to);
    expect(all.at(-1)!.to).toBe(words(chapter).from.length);
    for (const { lines } of sheets) { expect(lines.length).toBeGreaterThan(0); expect(lines.at(-1)!.y + size * 1.5).toBeLessThanOrEqual(box.height - box.bottom + 0.01); }
  });
  test('a place is on the page that shows it, whatever the size', () => {
    const at = chapter.text.indexOf('Paragraph 40');
    for (const size of [12, 24]) {
      const sheets = lay(chapter, 0, font, box, { size, line: 1.5 }), one = sheetAt(sheets, { chapter: 0, at }), { from } = words(chapter);
      expect(from[sheets[one]!.lines[0]!.from]!).toBeLessThanOrEqual(at);
      expect(sheets[one + 1] ? sheets[one + 1]!.at : Infinity).toBeGreaterThan(at);
    }
  });
});
