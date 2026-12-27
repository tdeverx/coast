// One chapter of an EPUB, read out of its document into plain letters with what is said about them. Nothing of the document is ever shown, so nothing in it can run or load.
import type { Block, Chapter, Picture, Span, Style } from './book';
import { alignOf, scaled, sizes, styled, type Said } from './styles';

/** Where stretches of the text are in the document, for the places EPUB readers share. In order. */
export type Marks = { at: number; path: string; offset: number }[];
export type Read = { chapter: Chapter; marks: Marks; /** Every id in it, and the letter it stands at. */ ids: Map<string, number>; /** Its first heading. */ title?: string };

const skipped = new Set(['script', 'style', 'head', 'template', 'iframe', 'object', 'embed', 'form', 'audio', 'video', 'rt', 'rp', 'title', 'link', 'meta']);
const boxes = new Set(['p', 'div', 'section', 'article', 'main', 'body', 'header', 'footer', 'aside', 'nav', 'blockquote', 'ul', 'ol', 'li', 'dl', 'dt', 'dd', 'figure', 'figcaption', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'caption', 'address', 'pre', 'center', 'details', 'summary', 'hgroup', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
// by hand: sizes of the text, one step down for every level
const heads: Record<string, number> = { h1: 1.7, h2: 1.5, h3: 1.3, h4: 1.15, h5: 1.05, h6: 1 };
const inline: Record<string, Style> = { b: { strong: true }, strong: { strong: true }, i: { slant: true }, em: { slant: true }, cite: { slant: true }, dfn: { slant: true }, var: { slant: true }, u: { line: 'under' }, ins: { line: 'under' }, s: { line: 'through' }, del: { line: 'through' }, strike: { line: 'through' }, sup: { raise: 1 }, sub: { raise: -1 }, small: { scale: 0.85 }, code: { mono: true }, kbd: { mono: true }, samp: { mono: true }, tt: { mono: true }, th: { strong: true } };
/** How far a list or a quotation stands in, and the first line of a paragraph, in sizes of the text. by hand */
const IN = 1.6, FIRST = 1.4;
/** A picture that is higher than this in a line of words gets a place of its own. by hand: px, two lines */
const OWN = 48;

type Around = { style: Style; align?: Block['align']; indent?: number; left: number; right: number; kept?: boolean; upper?: boolean; list?: { ordered: boolean; next: number }; scale: number };
const NAMES = 'http://www.idpf.org/2007/ops';
const escaped = (id: string) => id.replace(/[\^[\](),;=]/g, '^$&');

export function readChapter(id: string, root: Element, { said = () => ({}), size = () => undefined, resolve = (href) => href, drawing = () => undefined }: {
  /** What the stylesheets of the book say about an element. */
  said?: (element: Element) => Said;
  /** The size of a picture, by where it is in the book. Without one it is left out. */
  size?: (href: string) => { width: number; height: number } | undefined;
  /** Where something is in the book, from what the document says. */
  resolve?: (href: string) => string;
  /** The picture made of a drawing in the document itself. */
  drawing?: (svg: Element) => string | undefined;
} = {}): Read {
  const blocks: Block[] = [], spans: Span[] = [], links: string[] = [], pictures: Picture[] = [], marks: Marks = [], ids = new Map<string, number>(), styles = new Map<string, Style>(), waiting: string[] = [];
  const parts: string[] = [];
  let length = 0, current: Block | undefined, want: Omit<Block, 'from' | 'to'> = { kind: 'text' }, above = 0, fresh = false, space = false, title: string | undefined, marker: string | undefined, base = 0;
  const same = (style: Style) => { const key = JSON.stringify(Object.entries(style).filter(([, value]) => value !== undefined && value !== 1).sort(([a], [b]) => (a < b ? -1 : 1))); let one = styles.get(key); if (!one) styles.set(key, (one = Object.fromEntries(JSON.parse(key)))); return one!; };
  const put = (letters: string) => { parts.push(letters); length += letters.length; };
  const begin = (next: typeof want) => { current = undefined; want = next; space = false; };
  const start = () => {
    if (current) return current;
    if (length) put('\n');
    current = { from: length, to: length, ...want };
    if (above) current.above = above;
    if (fresh) current.fresh = true;
    if (marker) current.marker = marker;
    above = 0; fresh = false; marker = undefined;
    blocks.push(current);
    for (const one of waiting.splice(0)) ids.set(one, length);
    // What goes on after something that stood in between is not a new paragraph.
    want = { ...want, indent: 0 };
    return current;
  };
  const mark = (path: string, inside: number) => { const offset = base + inside, last = marks.at(-1); if (!last || last.path !== path || length - last.at !== offset - last.offset) marks.push({ at: length, path, offset }); };
  const letters = (text: string, style: Style) => {
    const from = length;
    put(text);
    if (Object.keys(style).length) { const last = spans.at(-1); if (last && last.to === from && last.style === style) last.to = length; else spans.push({ from, to: length, style }); }
    current!.to = length;
  };
  function words(value: string, path: string, around: Around) {
    const style = same(around.style);
    if (around.kept) {
      value.split('\n').forEach((line, i, all) => {
        const bare = line.replace(/^[ \t]+/, ''), offset = all.slice(0, i).reduce((sum, one) => sum + one.length + 1, 0) + line.length - bare.length;
        if (i) begin({ ...want, indent: 0 });
        if (!bare.trimEnd()) { if (i && i < all.length - 1) above = Math.max(above, 1); return; }
        if (!current) want.indent = (line.length - bare.length) * 0.5;
        start(); mark(path, offset); letters(bare.trimEnd(), style);
      });
      return;
    }
    for (const part of value.matchAll(/([ \t\r\n\f]*)([^ \t\r\n\f\u00ad]+)|[ \t\r\n\f]+/g)) {
      if (part[1] || !part[2]) space = !!current;
      if (!part[2]) continue;
      const offset = part.index + part[1]!.length;
      start();
      if (space) { mark(path, offset - 1); letters(' ', style); space = false; }
      mark(path, offset);
      const upper = around.upper ? part[2].toUpperCase() : part[2];
      letters(upper.length === part[2].length ? upper : part[2], style);
    }
  }
  function picture(href: string, path: string, around: Around, element: Element, by: Said) {
    const natural = size(href);
    if (!natural || !(natural.width > 1 && natural.height > 1)) return;
    const name = element.getAttribute('alt') || undefined, index = pictures.push({ href, ...natural, name }) - 1;
    const width = by.width ?? element.getAttribute('width') ?? undefined, share = width?.endsWith('%') ? Math.min(1, Math.max(0.1, Number(width.slice(0, -1)) / 100)) : undefined, among = !!element.parentNode && [...ownText(element)].length > 0;
    if (among && natural.height <= OWN) { start(); if (space) { letters(' ', same(around.style)); space = false; } mark(path, 0); letters('\ufffc', same({ ...around.style, picture: index })); return; }
    const before = want;
    begin({ kind: 'picture', picture: index, share: Number.isFinite(share) ? share : undefined, left: around.left, right: around.right, align: around.align === 'left' ? undefined : around.align });
    start(); mark(path, 0); letters('\ufffc', same({}));
    begin(before);
  }
  /** Words in the same paragraph as a picture. */
  function ownText(element: Element) {
    let box: Element | null = element;
    while (box && !boxes.has(box.localName)) box = box.parentNode as Element | null;
    return (box?.textContent ?? '').trim();
  }
  function walk(element: Element, path: string, around: Around, deep: number) {
    const name = element.localName.toLowerCase(), by = said(element), type = element.getAttributeNS?.(NAMES, 'type') ?? '', id = element.getAttribute('id');
    if (id) waiting.push(id);
    if (deep > 300 || skipped.has(name) || by.display === 'none' || by.visibility === 'hidden' || element.hasAttribute('hidden') || /\bpagebreak\b/.test(type)) return;
    if (id && current) for (const one of waiting.splice(0)) ids.set(one, length);
    if (name === 'br') { const align = want.align; if (!current) above = Math.max(above, blocks.length ? 1 : 0); begin({ ...want, align, indent: 0 }); return; }
    if (name === 'hr') { const now = want; above = Math.max(above, 0); begin({ kind: 'rule', left: around.left, right: around.right }); start(); begin(now); above = 0; return; }
    if (name === 'img' || name === 'image') { const from = element.getAttribute('src') ?? element.getAttribute('href') ?? element.getAttributeNS?.('http://www.w3.org/1999/xlink', 'href'); if (from) picture(resolve(from), path, around, element, by); return; }
    if (name === 'svg') {
      const inside = element.getElementsByTagNameNS('*', 'image');
      if (inside.length === 1) { const from = inside[0]!.getAttribute('href') ?? inside[0]!.getAttributeNS('http://www.w3.org/1999/xlink', 'href'); if (from) picture(resolve(from), path, around, element, by); }
      else { const made = drawing(element); if (made) picture(made, path, around, element, by); }
      return;
    }
    const box = boxes.has(name) || /^(block|list-item|table)$/.test(by.display ?? ''), next: Around = { ...around };
    if (inline[name]) next.style = { ...next.style, ...inline[name] };
    if (name === 'a') { const to = element.getAttribute('href'); if (to && !/^\s*(javascript|data|vbscript):/i.test(to)) next.style = { ...next.style, link: links.push(resolve(to)) - 1 }; }
    if (box) {
      // How large a paragraph is counts for all of it, so its lines have the room.
      const { scale, raise, ...style } = styled({ ...next.style, scale: undefined, strong: name in heads || next.style.strong }, { ...by, 'font-size': undefined }), head = heads[name];
      next.style = { ...style, scale: next.style.scale, raise: undefined };
      const larger = scaled(by['font-size']);
      next.scale = head ? Math.min(1.9, Math.max(1, larger ?? head)) : larger ? Math.min(1.9, Math.max(0.7, around.scale * larger)) : around.scale;
    } else next.style = styled(next.style, by);
    if (by['text-transform']) next.upper = by['text-transform'] === 'uppercase';
    if (by['white-space'] || name === 'pre') next.kept = name === 'pre' ? !/^(normal|nowrap)$/.test(by['white-space'] ?? '') : /^pre/.test(by['white-space']!);
    const align = alignOf(by['text-align'] ?? element.getAttribute('align') ?? undefined);
    if (align) next.align = align === 'justify' ? undefined : align; else if (name === 'center') next.align = 'center';
    if (by['text-indent'] !== undefined) next.indent = sizes(by['text-indent']);
    if (box) {
      const top = sizes(by['margin-top']), quote = name === 'blockquote', list = name === 'ul' || name === 'ol', head = name in heads;
      next.left += sizes(by['margin-left']) !== undefined && !list ? Math.min(6, Math.max(0, sizes(by['margin-left'])!)) : quote || list || name === 'dd' ? IN : 0;
      next.right += sizes(by['margin-right']) !== undefined ? Math.min(6, Math.max(0, sizes(by['margin-right'])!)) : quote ? IN : 0;
      if (/^(always|page|left|right|recto|verso)$/.test(by['break-before'] ?? by['page-break-before'] ?? '') && blocks.length) fresh = true;
      if (list) next.list = { ordered: name === 'ol', next: Number(element.getAttribute('start')) || 1 };
      if (name === 'figcaption' || name === 'caption') { next.scale = 0.85; next.align ??= 'center'; }
      if (head) { next.align = align === undefined && (name === 'h1' || name === 'h2') ? 'center' : next.align ?? 'left'; next.indent = 0; }
      const last = blocks.at(-1), first = !last || last.kind !== 'text';
      if (top !== undefined && top >= 0.4) above = Math.max(above, Math.min(3, top)); else if (head || quote || list || name === 'figure' || name === 'table' || name === 'pre') above = Math.max(above, around.list && list ? 0 : 1);
      else if (name === 'p' && top === undefined && next.indent === 0 && !around.list) above = Math.max(above, 1);
      const spaced = above > 0, indent = name === 'li' || name === 'dt' || name === 'dd' || name === 'tr' || next.align ? 0 : next.indent !== undefined ? Math.max(-next.left, Math.min(3, next.indent)) : name === 'p' && !spaced && !first ? FIRST : 0;
      if (name === 'li') { if (around.list?.ordered) { marker = `${Number(element.getAttribute('value')) || around.list.next}.`; around.list.next = (Number(element.getAttribute('value')) || around.list.next) + 1; } else marker = '•'; if (/^none\b/.test(by['list-style-type'] ?? '')) marker = undefined; }
      begin({ kind: head ? 'head' : 'text', scale: next.scale === 1 ? undefined : next.scale, align: next.align, indent: indent || undefined, left: next.left || undefined, right: next.right || undefined, kept: next.kept || undefined });
      const from = blocks.length;
      children(element, path, next, deep);
      if (head && title === undefined && blocks.length > from) title = parts.join('').slice(blocks[from]!.from, length).replace(/\n/g, ' ').trim() || undefined;
      const under = sizes(by['margin-bottom']);
      begin({ kind: 'text', scale: around.scale === 1 ? undefined : around.scale, align: around.align, indent: 0, left: around.left || undefined, right: around.right || undefined, kept: around.kept || undefined });
      if (blocks.length > from) above = Math.max(above, under !== undefined ? (under >= 0.4 ? Math.min(3, under) : 0) : head || quote || (list && !around.list) || name === 'figure' || name === 'table' || name === 'pre' ? 1 : 0);
      return;
    }
    if (name === 'td' || name === 'th') { if (current) { letters(' · ', same({})); space = false; } }
    children(element, path, next, deep);
  }
  function children(element: Element, path: string, around: Around, deep: number) {
    let elements = 0, far = 0;
    for (let node = element.firstChild; node; node = node.nextSibling) {
      if (node.nodeType === 1) { elements++; const one = node as Element, id = one.getAttribute('id'); walk(one, `${path}/${elements * 2}${id ? `[${escaped(id)}]` : ''}`, around, deep + 1); }
      else if (node.nodeType === 3 || node.nodeType === 4) {
        // Text on both sides of a comment is one piece to other readers.
        const value = node.nodeValue ?? '', here = `${path}/${elements * 2 + 1}`, before = node.previousSibling;
        far = before && before.nodeType !== 1 ? far : 0;
        base = far; words(value, here, around); base = 0; far += value.length;
      }
    }
  }
  children(root, '', { style: {}, left: 0, right: 0, scale: 1 }, 0);
  for (const one of waiting) ids.set(one, length);
  const text = parts.join(''), sample = text.slice(0, 4000);
  return { chapter: { id, text, blocks, spans, links, pictures, back: (sample.match(/[\u0590-\u08ff]/g)?.length ?? 0) > sample.length * 0.3 || undefined }, marks, ids, title };
}
