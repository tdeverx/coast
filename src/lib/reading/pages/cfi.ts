// The places EPUB readers share: which document of the book, which way through its elements, and which letter. It means the same whatever shows the book, so saved places outlast this reader and the one before it.
import type { Place } from './book';
import type { Marks } from './chapter';

export type Spine = { /** Where the list of documents stands in the package. */ step: number; items: { idref: string; marks: Marks }[] };
const steps = (path: string) => [...path.replace(/\[(?:\^.|[^\]^])*\]/g, '').matchAll(/\/(\d+)/g)].map((one) => Number(one[1]));
const compare = (a: number[], b: number[]) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const by = (a[i] ?? -1) - (b[i] ?? -1); if (by) return by; } return 0; };
const escaped = (id: string) => id.replace(/[\^[\](),;=]/g, '^$&');

export function cfiOf({ step, items }: Spine, { chapter, at }: Place): string {
  const { idref, marks } = items[chapter]!, start = `epubcfi(/${step}/${(chapter + 1) * 2}${idref ? `[${escaped(idref)}]` : ''}!`;
  let low = 0, high = marks.length - 1;
  while (low < high) { const middle = (low + high + 1) >> 1; if (marks[middle]!.at <= at) low = middle; else high = middle - 1; }
  const mark = marks[low], whole = mark && `${start}${mark.path}:${mark.offset + Math.max(0, at - mark.at)})`;
  // Names of elements only help other readers, and what is saved has an end.
  return !whole ? `${start}/4)` : whole.length <= 2000 ? whole : `${start}${mark.path.replace(/\[(?:\^.|[^\]^])*\]/g, '')}:${mark.offset})`;
}

/** Where that is, or as near to it as the book still has. */
export function placeOf({ items }: Spine, cfi: string): Place | undefined {
  const inside = /^epubcfi\((.*)\)$/.exec(cfi)?.[1];
  if (!inside) return;
  const [start = '', rest = ''] = inside.split('!'), document = steps(start).at(-1), named = /\[((?:\^.|[^\]^])*)\][^[]*$/.exec(start)?.[1]?.replace(/\^(.)/g, '$1');
  let chapter = document === undefined ? -1 : document / 2 - 1;
  if (named !== undefined && items[chapter]?.idref !== named) { const other = items.findIndex(({ idref }) => idref === named); if (other >= 0) chapter = other; }
  if (!items[chapter]) return;
  // Of a stretch, its start.
  const [way = '', from] = rest.split(/,(?![^[]*\])/), whole = from === undefined ? way : way + from, offset = Number(/:(\d+)/.exec(whole)?.[1] ?? 0), path = steps(whole.replace(/:.*$/, '')), { marks } = items[chapter]!;
  if (!path.length || !marks.length) return { chapter, at: 0 };
  let best = marks[0]!;
  for (const mark of marks) {
    const by = compare(steps(mark.path), path);
    if (by < 0 || (by === 0 && mark.offset <= offset)) best = mark;
    // An element is where its first letter is.
    else { if (steps(mark.path).slice(0, path.length).join() === path.join() && by > 0) best = mark; break; }
  }
  const next = marks[marks.indexOf(best) + 1], same = compare(steps(best.path), path) === 0, at = best.at + (same ? Math.max(0, offset - best.offset) : 0);
  return { chapter, at: Math.min(at, next ? Math.max(best.at, next.at - 1) : at) };
}
