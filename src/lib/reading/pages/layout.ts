// Words into lines and lines into pages, without the browser's own layout. Every word is measured once for a font, at one size. Another size
// of text, more space or another page is only counting again, so it takes milliseconds for a whole book.
import { wordsOf, type Chapter, type Place, type Words } from './book';

/** The page, and what stands on it, in px of a page that is not scaled. */
export type Box = { width: number; height: number; top: number; bottom: number; inner: number; outer: number };
export type Look = { font: string; size: number; /** The height of a line, in sizes of the text. */ line: number };
export type Line = {
  /** The first word on it, and the first of the next line. */
  from: number; to: number;
  /** How far in it starts, how high it stands on its page, and how much wider than usual its spaces are. */
  x: number; y: number; more: number;
};
export type Sheet = { chapter: number; /** The first letter on it. */ at: number; lines: Line[]; opens: boolean };
export type Measure = (word: string) => number;

/** How much of the page the name of a chapter takes, before its first line. */
// by hand: a third, as printed books do
const OPENS = 0.3;
/** Spaces wider than this many times their own look like holes, so such a line stays ragged. by hand */
const LOOSE = 5;
/** Under this many letters in a line, both edges straight costs more than it gives. by hand */
const NARROW = 42;

/** The widths of all words of a font, each as a share of the size of the text. */
export class Font {
  #known = new Map<string, number>();
  #chapters = new WeakMap<Chapter, Float32Array>();
  readonly space: number;
  constructor(private measure: Measure) { this.space = this.width(' '); }
  width(word: string) {
    let width = this.#known.get(word);
    if (width === undefined) this.#known.set(word, (width = this.measure(word)));
    return width;
  }
  of(chapter: Chapter, words: Words) {
    let widths = this.#chapters.get(chapter);
    if (!widths) {
      widths = new Float32Array(words.from.length);
      for (let i = 0; i < widths.length; i++) widths[i] = this.width(chapter.text.slice(words.from[i], words.to[i]));
      this.#chapters.set(chapter, widths);
    }
    return widths;
  }
}

const cut = new WeakMap<Chapter, Words>();
export const words = (chapter: Chapter): Words => { let all = cut.get(chapter); if (!all) cut.set(chapter, (all = wordsOf(chapter.text))); return all; };

export function lay(chapter: Chapter, index: number, font: Font, box: Box, look: Look): Sheet[] {
  const { from, gap, starts } = words(chapter), widths = font.of(chapter, words(chapter));
  const wide = box.width - box.inner - box.outer, high = look.size * look.line, space = font.space * look.size;
  const foot = box.height - box.bottom, straight = wide / (look.size * 0.46) >= NARROW, indent = look.size * 1.4;
  const sheets: Sheet[] = [];
  // Every page holds the same number of lines, so those of two pages side by side stand level.
  const rows = Math.max(1, Math.floor((foot - box.top) / high));
  let row = Math.min(rows - 1, Math.ceil((box.height * OPENS) / high)), sheet: Sheet = { chapter: index, at: 0, lines: [], opens: true };
  sheets.push(sheet);
  const next = (first: number) => { sheet = { chapter: index, at: from[first] ?? 0, lines: [], opens: false }; sheets.push(sheet); row = 0; };
  for (let p = 0; p < starts.length; p++) {
    const end = starts[p + 1] ?? from.length;
    let i = starts[p]!, x = p ? indent : 0;
    // The first line of a paragraph does not stand alone at the foot.
    let first = true;
    while (i < end) {
      const start = i;
      let used = x, gaps = 0;
      while (i < end) {
        const between = i > start && gap[i] ? space : 0, width = widths[i]! * look.size;
        if (i > start && used + between + width > wide) break;
        used += between + width; if (between) gaps++; i++;
      }
      if (row >= rows || (first && i < end && row === rows - 1 && row > 0)) next(start);
      const more = straight && i < end && gaps && (wide - used) / gaps < LOOSE * space ? (wide - used) / gaps : 0;
      sheet.lines.push({ from: start, to: i, x, y: box.top + row * high, more });
      row++; x = 0; first = false;
    }
  }
  return sheets;
}

/** The sheet a place is on: the last one that starts before it. */
export function sheetAt(sheets: { chapter: number; at: number }[], { chapter, at }: Place): number {
  let low = 0, high = sheets.length - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1, one = sheets[middle]!;
    if (one.chapter < chapter || (one.chapter === chapter && one.at <= at)) low = middle; else high = middle - 1;
  }
  return low;
}
