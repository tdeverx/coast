// Words into lines and lines into pages, without the browser's own layout. Every word is measured once for a font, at one size. Another size
// of text, more space or another page is only counting again, so it takes milliseconds for a whole book.
import { GLUED, JOINED, SPACE, wordsOf, type Block, type Chapter, type Place, type Style, type Words } from './book';

/** The page, and what stands on it, in px of a page that is not scaled. */
export type Box = { width: number; height: number; top: number; bottom: number; inner: number; outer: number };
export type Look = { size: number; /** The height of a line, in sizes of the text. */ line: number };
export type Line = {
  /** Which block it is of. */
  block: number;
  /** The first word on it, and the first of the next line. Both the same for a picture. */
  from: number; to: number;
  /** How far in it starts, how high it stands on its page, how high it is, and how much wider than usual its spaces are. */
  x: number; y: number; high: number; more: number;
  /** How wide a picture is. */
  wide?: number;
  /** The first of its block. */
  first?: boolean;
};
export type Sheet = { chapter: number; /** The first letter on it. */ at: number; lines: Line[] };
export type Measure = (word: string, style: Style) => number;

/** How much of the page is left free over the name of a chapter. by hand: a fifth, as printed books do */
const OPENS = 0.2;
/** Spaces wider than this many times their own look like holes, so such a line stays ragged. by hand */
const LOOSE = 5;
/** Under this many letters in a line, both edges straight costs more than it gives. by hand */
const NARROW = 42;
/** The height of a line of a heading, in its own size. by hand: closer than text, as it is larger */
const HEAD = 1.2;
/** A small picture in a line is as high as this at most, in sizes of the text. by hand */
const INLINE = 1.5;

const keyOf = ({ strong, slant, mono, caps, scale, raise }: Style) => `${Number(!!strong)}${Number(!!slant)}${Number(!!mono)}${Number(!!caps)}${scale ?? 1}${raise ? 'r' : ''}`;
/** How large it is against the text round it. by hand: a number of a footnote is as small as in print */
export const sizeOf = (style: Style) => (style.scale ?? 1) * (style.raise ? 0.66 : 1);
/** The size of a small picture in a line, in sizes of the text. by hand: a size of text is 16 px where nothing says otherwise */
export const inlineOf = ({ width, height }: { width: number; height: number }) => { const high = Math.min(INLINE, height / 16); return { wide: (width / Math.max(1, height)) * high, high }; };

/** The widths of all words of a font, each as a share of the size of the text. */
export class Font {
  #known = new Map<string, Map<string, number>>();
  #chapters = new WeakMap<Chapter, Float32Array>();
  readonly space: number;
  constructor(private measure: Measure) { this.space = this.width(' ', {}); }
  width(word: string, style: Style) {
    const key = keyOf(style);
    let some = this.#known.get(key);
    if (!some) this.#known.set(key, (some = new Map()));
    let width = some.get(word);
    if (width === undefined) some.set(word, (width = this.measure(word, style) * sizeOf(style)));
    return width;
  }
  of(chapter: Chapter, words: Words) {
    let widths = this.#chapters.get(chapter);
    if (!widths) {
      widths = new Float32Array(words.from.length);
      for (let i = 0; i < widths.length; i++) {
        const style = words.styles[words.style[i]!]!, picture = style.picture === undefined ? undefined : chapter.pictures[style.picture];
        widths[i] = picture ? inlineOf(picture).wide : this.width(chapter.text.slice(words.from[i], words.to[i]), style);
      }
      this.#chapters.set(chapter, widths);
    }
    return widths;
  }
}

const cut = new WeakMap<Chapter, Words>();
export const words = (chapter: Chapter): Words => { let all = cut.get(chapter); if (!all) cut.set(chapter, (all = wordsOf(chapter))); return all; };

export function lay(chapter: Chapter, index: number, font: Font, box: Box, look: Look): Sheet[] {
  const { from, gap, starts } = words(chapter), widths = font.of(chapter, words(chapter)), { blocks } = chapter;
  const full = box.width - box.inner - box.outer, high = look.size * look.line, foot = box.height - box.bottom;
  // Every page holds the same number of lines, and what is higher than one takes whole ones, so those of two pages side by side stand level.
  const rows = Math.max(1, Math.floor((foot - box.top) / high)), end = box.top + rows * high, near = high * 0.02;
  const sheets: Sheet[] = [];
  let sheet: Sheet = { chapter: index, at: 0, lines: [] }, y = box.top;
  sheets.push(sheet);
  const next = (at: number) => { if (!sheet.lines.length) { sheet.at = at; y = box.top; return; } sheet = { chapter: index, at, lines: [] }; sheets.push(sheet); y = box.top; };
  /** On to the next whole line. */
  const level = () => { y = box.top + Math.ceil((y - box.top - near) / high) * high; };
  if (blocks[0]?.kind === 'head') y = box.top + Math.floor((box.height * OPENS) / high) * high;
  for (let b = 0; b < blocks.length; b++) {
    const block = blocks[b]!, first = starts[b]!, last = starts[b + 1]!, top = sheet.lines.length > 0;
    if (block.fresh && top) next(block.from);
    if (block.above && sheet.lines.length) y += Math.max(1, Math.round((block.above * look.size) / high)) * high;
    const left = Math.min(full * 0.3, (block.left ?? 0) * look.size), right = Math.min(full * 0.3, (block.right ?? 0) * look.size), wide = full - left - right;
    if (block.kind === 'rule') { if (y + high > end + near) next(block.from); sheet.lines.push({ block: b, from: first, to: first, x: left + wide * 0.35, y, high, more: 0, wide: wide * 0.3, first: true }); y += high; continue; }
    if (block.kind === 'picture') {
      const picture = chapter.pictures[block.picture!]!, room = end - box.top, natural = block.share ? block.share * wide : Math.min(wide, picture.width);
      const size = Math.min(1, room / ((natural * picture.height) / picture.width)), w = natural * size, h = (w * picture.height) / picture.width;
      if (y + h > end + near) next(block.from);
      sheet.lines.push({ block: b, from: first, to: first, x: left + (block.align === 'left' ? 0 : block.align === 'right' ? wide - w : (wide - w) / 2), y, high: h, more: 0, wide: w, first: true });
      y += h; level();
      continue;
    }
    // A paragraph with nothing in it is a pause.
    if (first === last) { if (sheet.lines.length) y += high; continue; }
    const scale = block.scale ?? 1, size = look.size * scale, step = block.kind === 'head' ? size * HEAD : high * Math.max(1, scale), space = font.space * size;
    const straight = !block.align && !block.kept && wide / (size * 0.46) >= NARROW;
    const lines: Line[] = [];
    let i = first, x = Math.max(-left, (block.indent ?? 0) * look.size);
    while (i < last) {
      const start = i;
      let used = x, gaps = 0, fits = i, fitsUsed = x, fitsGaps = 0;
      while (i < last) {
        const between = i > start && (gap[i] === SPACE || gap[i] === GLUED) ? space : 0, width = widths[i]! * size;
        // Pieces of one word go to the next line together, unless they fill this one.
        if (i > start && gap[i] !== JOINED && gap[i] !== GLUED) { fits = i; fitsUsed = used; fitsGaps = gaps; }
        if (i > start && used + between + width > wide) { if (fits > start) { i = fits; used = fitsUsed; gaps = fitsGaps; } break; }
        used += between + width; if (between) gaps++; i++;
      }
      const spare = wide - used, more = straight && i < last && gaps && spare / gaps < LOOSE * space ? spare / gaps : 0;
      lines.push({ block: b, from: start, to: i, x: left + (block.align === 'center' ? spare / 2 : block.align === 'right' ? spare : x), y: 0, high: step, more });
      x = 0;
    }
    lines[0]!.first = true;
    // A heading stays with at least two lines of what it is over, and one line of a paragraph does not stand alone at the foot.
    const head = block.kind === 'head', needs = head ? lines.length * step + (blocks[b + 1] ? 2 * high : 0) : Math.min(lines.length, 2) * step;
    if (y + needs > end + near && needs <= end - box.top) next(block.from);
    if (head && y > box.top) y += (Math.ceil((lines.length * step - near) / high) * high - lines.length * step) / 2;
    for (const line of lines) {
      if (y + step > end + near && sheet.lines.length) next(from[line.from]!);
      line.y = y; y += step;
      sheet.lines.push(line);
    }
    level();
  }
  // A page with nothing but a picture has it in the middle.
  for (const one of sheets) if (one.lines.length === 1 && one.lines[0]!.wide && blocks[one.lines[0]!.block]!.kind === 'picture') one.lines[0]!.y = box.top + (foot - box.top - one.lines[0]!.high) / 2;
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

export const blockOf = (chapter: Chapter, line: Line): Block => chapter.blocks[line.block]!;
