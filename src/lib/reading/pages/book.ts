// A book as plain chapters, cut into words once. A place in it is a chapter and a letter in that, so it means the same at any size of text.
export type Place = { chapter: number; at: number };
export type Chapter = { id: string; number: string; title: string; text: string };
export type Found = Place & { length: number; before: string; words: string; after: string };

/** One paragraph after another, each a run of words. */
export type Words = {
  /** Where each word starts and ends in the text. */
  from: Int32Array; to: Int32Array;
  /** Whether a space stands before it. After a dash a line may break without one. */
  gap: Uint8Array;
  /** The first word of each paragraph. */
  starts: Int32Array;
};

export function parse(file: string): Chapter[] {
  return file.split(/^# /m).slice(1).map((part, i) => {
    const line = part.indexOf('\n'), [number = '', title = ''] = part.slice(0, line).split(' | ');
    return { id: String(i), number, title, text: part.slice(line).trim() };
  });
}

export function wordsOf(text: string): Words {
  const from: number[] = [], to: number[] = [], gap: number[] = [], starts: number[] = [];
  const pieces = /[^\s—–-]*[—–-]+|[^\s—–-]+/g;
  for (const paragraph of text.matchAll(/[^\n]+/g)) {
    if (!paragraph[0].trim()) continue;
    starts.push(from.length);
    let last = -1;
    for (const piece of paragraph[0].matchAll(pieces)) {
      const at = paragraph.index + piece.index;
      from.push(at); to.push(at + piece[0].length); gap.push(last >= 0 && at > last ? 1 : 0);
      last = at + piece[0].length;
    }
  }
  return { from: Int32Array.from(from), to: Int32Array.from(to), gap: Uint8Array.from(gap), starts: Int32Array.from(starts) };
}

export const before = (a: Place, b: Place) => a.chapter < b.chapter || (a.chapter === b.chapter && a.at < b.at);

/** Every place these words stand, up to `most`. */
export function find(chapters: Chapter[], query: string, most = 200): Found[] {
  const wanted = query.trim().toLowerCase().replace(/'/g, '’'), found: Found[] = [];
  if (wanted.length < 2) return found;
  for (let chapter = 0; chapter < chapters.length; chapter++) {
    const { text } = chapters[chapter]!, low = text.toLowerCase();
    for (let at = low.indexOf(wanted); at >= 0; at = low.indexOf(wanted, at + wanted.length)) {
      const end = at + wanted.length, start = text.lastIndexOf(' ', Math.max(0, at - 24)) + 1, stop = text.indexOf(' ', end + 48);
      found.push({ chapter, at, length: wanted.length, before: text.slice(start, at).replace(/\s+/g, ' '), words: text.slice(at, end), after: text.slice(end, stop < 0 ? undefined : stop).replace(/\s+/g, ' ') });
      if (found.length >= most) return found;
    }
  }
  return found;
}
