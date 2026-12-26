// A book as chapters of plain letters, with what is said about stretches of them beside it. A place in it is a chapter and a letter in that, so it means the same at any size of text.
export type Place = { chapter: number; at: number };
export type Found = Place & { length: number; before: string; words: string; after: string };

/** How a few letters are set, where that differs from the rest. */
export type Style = { strong?: boolean; slant?: boolean; mono?: boolean; /** Small capitals. */ caps?: boolean; line?: 'under' | 'through'; /** Above or below the line, like the number of a footnote. */ raise?: 1 | -1; /** Sizes of the text round it. */ scale?: number; /** Where a press on it leads, as an index in `links`. */ link?: number; /** A small picture in the line, as an index in `pictures`. */ picture?: number };
export type Span = { from: number; to: number; style: Style };
export type Picture = { href: string; width: number; height: number; name?: string };
/** A paragraph, a heading, a picture or a line across. Space and indents are in sizes of the text. */
export type Block = {
  from: number; to: number;
  kind: 'text' | 'head' | 'picture' | 'rule';
  scale?: number;
  /** Without it both edges are straight. */
  align?: 'left' | 'center' | 'right';
  indent?: number; left?: number; right?: number; above?: number;
  /** Stands before its first line, like the number in a list. */
  marker?: string;
  picture?: number;
  /** How much of the width a picture takes, when the book says so. */
  share?: number;
  /** Lines break where the book has them. */
  kept?: boolean;
  /** Starts a new page. */
  fresh?: boolean;
};
export type Chapter = { id: string; text: string; blocks: Block[]; spans: Span[]; links: string[]; pictures: Picture[]; /** Read from right to left. */ back?: boolean };

/** One paragraph after another, each a run of words. */
export type Words = {
  /** Where each word starts and ends in the text. */
  from: Int32Array; to: Int32Array;
  /** What stands before it: nothing, but a line may break there; a space; nothing, and it belongs to the one before; or a space where no line breaks. */
  gap: Uint8Array;
  /** How it is set, as an index in `styles`. */
  style: Uint16Array;
  styles: Style[];
  /** The first word of each block, and one more for the end. */
  starts: Int32Array;
};
export const BREAKS = 0, SPACE = 1, JOINED = 2, GLUED = 3;

/** A chapter out of nothing but words: a heading, and a paragraph for every line. */
export function plain(id: string, title: string, body: string): Chapter {
  const blocks: Block[] = [{ from: 0, to: title.length, kind: 'head', scale: 1.7, align: 'center' }], lines = body.split(/\n+/).map((line) => line.trim()).filter(Boolean);
  let text = title;
  lines.forEach((line, i) => { blocks.push({ from: text.length + 1, to: text.length + 1 + line.length, kind: 'text', indent: i ? 1.4 : 0 }); text += `\n${line}`; });
  return { id, text, blocks, spans: [], links: [], pictures: [] };
}

/** A line may break after a dash, and between the letters of Chinese and Japanese, but not before what closes a sentence. */
const pieces = /[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff\uff66-\uff9f][\u3001\u3002\uff0c\uff0e\uff01\uff1f\u300d\u300f\uff09]*|[^\s\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff\uff66-\uff9f—–-]*[—–-]+|[^\s\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff\uff66-\uff9f—–-]+/g;
/** Longer than this it is an address or the like, which may break anywhere. by hand: letters, no word anyone reads is as long */
const LONG = 28;

export function wordsOf({ text, blocks, spans }: Pick<Chapter, 'text' | 'blocks' | 'spans'>): Words {
  const from: number[] = [], to: number[] = [], gap: number[] = [], style: number[] = [], starts: number[] = [], styles: Style[] = [{}], known = new Map<Style, number>();
  let next = 0;
  const add = (start: number, end: number, before: number) => {
    // Where the way it is set changes inside a word, that word is in pieces that stay together.
    let at = start;
    while (at < end) {
      while (next < spans.length && spans[next]!.to <= at) next++;
      const span = spans[next], inside = span && span.from <= at, stop = Math.min(end, span ? (inside ? span.to : span.from) : end);
      let id = 0;
      if (inside) { id = known.get(span.style) ?? -1; if (id < 0) { known.set(span.style, (id = styles.length)); styles.push(span.style); } }
      from.push(at); to.push(stop); gap.push(at === start ? before : JOINED); style.push(id);
      at = stop;
    }
  };
  for (const block of blocks) {
    starts.push(from.length);
    if (block.kind === 'picture' || block.kind === 'rule') continue;
    let last = -1;
    for (const piece of text.slice(block.from, block.to).matchAll(pieces)) {
      const at = block.from + piece.index, end = at + piece[0].length, before = last < 0 || at === last ? BREAKS : /[\u00a0\u202f]/.test(text.slice(last, at)) ? GLUED : SPACE;
      if (piece[0].length > LONG) for (let some = at; some < end; some += 8) add(some, Math.min(end, some + 8), some === at ? before : BREAKS);
      else add(at, end, before);
      last = end;
    }
  }
  starts.push(from.length);
  return { from: Int32Array.from(from), to: Int32Array.from(to), gap: Uint8Array.from(gap), style: Uint16Array.from(style), styles, starts: Int32Array.from(starts) };
}

export const before = (a: Place, b: Place) => a.chapter < b.chapter || (a.chapter === b.chapter && a.at < b.at);

const plainer = (text: string) => text.toLowerCase().replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\n/g, ' ');
/** Every place these words stand, up to `most`. */
export function find(chapters: Pick<Chapter, 'text'>[], query: string, most = 200): Found[] {
  const wanted = plainer(query.trim()), found: Found[] = [];
  if (wanted.length < 2) return found;
  for (let chapter = 0; chapter < chapters.length; chapter++) {
    const { text } = chapters[chapter]!, low = plainer(text);
    // by hand: a few letters whose small form is longer would shift every place after them
    const same = low.length === text.length ? low : [...text].map((one) => (one.toLowerCase().length === one.length ? plainer(one) : one)).join('');
    for (let at = same.indexOf(wanted); at >= 0; at = same.indexOf(wanted, at + wanted.length)) {
      const end = at + wanted.length, start = text.lastIndexOf(' ', Math.max(0, at - 24)) + 1, stop = text.indexOf(' ', end + 48);
      found.push({ chapter, at, length: wanted.length, before: text.slice(Math.min(start, at), at).replace(/\s+/g, ' '), words: text.slice(at, end), after: text.slice(end, stop < 0 ? undefined : stop).replace(/\s+/g, ' ') });
      if (found.length >= most) return found;
    }
  }
  return found;
}
