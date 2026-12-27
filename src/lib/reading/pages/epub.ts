// An EPUB, opened: its chapters in order, their pictures, its contents and the places in it.
import type { Chapter, Place } from './book';
import { readChapter, type Marks } from './chapter';
import { cfiOf, placeOf, type Spine } from './cfi';
import { applied, readStyles, type Sheet } from './styles';

export type Files = { has(path: string): boolean; /** How large it is, before it is taken out. */ size?(path: string): number; read(path: string): Promise<Blob> };
/** What only a browser can do, so the rest works without one. */
export type Helps = {
  parse(text: string, type: 'application/xml' | 'application/xhtml+xml' | 'text/html'): Document;
  /** Keeps a picture and says how large it is. */
  picture(href: string, file: Blob): Promise<{ width: number; height: number } | undefined>;
  /** Lets go of the page for a moment. */
  rest?(): Promise<void>;
};
export type Entry = Place & { title: string; level: number };
export type Epub = { chapters: Chapter[]; /** The first document is only the cover, which the book has on its outside. */ covered: boolean; contents: Entry[]; cfiOf(place: Place): string; placeOf(cfi: string): Place | undefined; /** Where a link in it leads. */ follow(link: string): Place | undefined; /** How far in a place is, from 0 to 1. */ share(place: Place): number };

/** What is on the outside is there at once. What is inside is read when it is asked for. */
export type Outside = { title: string; by?: string; cover?: string; /** About how many letters are in it. */ letters: number; open(): Promise<Epub> };

const wrong = (what: string) => new Error(`This EPUB has ${what}.`);
const all = (from: Document | Element, name: string) => [...Array.from(from.getElementsByTagNameNS('*', name))];
const parented = (path: string) => path.slice(0, path.lastIndexOf('/') + 1);
/** A path in the book, or nothing for one that leads out of it. */
export function inside(base: string, href: string): string | undefined {
  let path: string;
  try { path = decodeURIComponent(href.replace(/[?#].*$/, '')); } catch { return; }
  if (/^([a-z][a-z\d+.-]*:|[\\/])/i.test(path) || path.includes('\\')) return;
  const parts = base.split('/').filter(Boolean);
  for (const part of path.split('/')) { if (part === '..') { if (!parts.length) return; parts.pop(); } else if (part && part !== '.') parts.push(part); }
  return parts.join('/');
}

export async function openEpub(files: Files, { parse, picture, rest = async () => {} }: Helps, signal: AbortSignal): Promise<Outside> {
  const read = async (path: string) => { signal.throwIfAborted(); const file = await files.read(path); if (file.size > 32 * 1024 ** 2) throw wrong('a chapter that is too large'); return file.text(); };
  const xml = async (path: string) => {
    const doc = parse(await read(path), 'application/xml');
    if (!doc.documentElement || doc.getElementsByTagName('parsererror').length) throw wrong('invalid metadata');
    return doc;
  };
  if (files.has('META-INF/encryption.xml')) {
    // Fonts may be scrambled, which are not used. Chapters may not.
    const locked = all(await xml('META-INF/encryption.xml'), 'CipherReference').some((one) => /\.(x?html?|xml)$/i.test(one.getAttribute('URI') ?? ''));
    if (locked) throw new Error('This EPUB is locked by the shop it comes from, so only their apps can open it.');
  }
  const root = all(await xml('META-INF/container.xml'), 'rootfile')[0]?.getAttribute('full-path') ?? '', at = inside('', root);
  if (!at || at !== root) throw wrong('an invalid package location');
  const pack = await xml(at), base = parented(at);
  const items = new Map<string, { href: string; type: string; props: string }>();
  for (const item of all(pack, 'item')) {
    const id = item.getAttribute('id'), href = inside(base, item.getAttribute('href') ?? '');
    if (id && href) items.set(id, { href, type: item.getAttribute('media-type') ?? '', props: ` ${item.getAttribute('properties') ?? ''} ` });
  }
  const spine = all(pack, 'spine')[0], refs = spine ? all(spine, 'itemref') : [];
  if (!spine || !refs.length) throw wrong('no chapters');
  let step = 0;
  for (let node = pack.documentElement.firstChild; node; node = node.nextSibling) if (node.nodeType === 1) { step += 2; if (node === spine) break; }
  const text = (name: string) => all(pack, name).map((one) => one.textContent?.trim()).filter(Boolean);
  const named = all(pack, 'meta').find((one) => one.getAttribute('name') === 'cover')?.getAttribute('content') ?? '';
  const front = [...items.values()].find(({ props }) => props.includes(' cover-image ')) ?? items.get(named) ?? [...items.entries()].find(([id, { type }]) => /cover/i.test(id) && type.startsWith('image/'))?.[1];

  const sizes = new Map<string, { width: number; height: number } | undefined>(), looks = new Map<string, Promise<Sheet>>();
  const see = async (href: string, file: Blob) => { if (!sizes.has(href)) sizes.set(href, await picture(href, file).catch(() => undefined)); };
  /** The kind of a file, which a picture needs to be read as one. */
  const typed = async (href: string) => { const kind = [...items.values()].find((one) => one.href === href)?.type; return (await files.read(href)).slice(0, undefined, kind ?? ''); };
  const cover = front?.type.startsWith('image/') && files.has(front.href) ? front.href : undefined;
  if (cover) await see(cover, await typed(cover));
  const look = (href: string) => { let one = looks.get(href); if (!one) looks.set(href, (one = files.has(href) ? read(href).then(readStyles) : Promise.resolve([]))); return one; };

  // by hand: the share of a chapter that is words and not the document round them
  const about = refs.reduce((sum, ref) => sum + (files.size?.(items.get(ref.getAttribute('idref') ?? '')?.href ?? '') ?? 0), 0) * 0.85;
  return { title: text('title')[0] ?? '', by: text('creator').join(', ') || undefined, cover, letters: about, open };

  async function open(): Promise<Epub> {
    const chapters: Chapter[] = [], marked: { idref: string; marks: Marks }[] = [], docs = new Map<string, number>(), ids: Map<string, number>[] = [], titles: (string | undefined)[] = [];
    for (const ref of refs) {
      const idref = ref.getAttribute('idref') ?? '', item = items.get(idref), index = chapters.length, href = item?.href ?? '';
      await rest(); signal.throwIfAborted();
      let made: ReturnType<typeof readChapter> | undefined;
      if (item && files.has(href)) {
        const source = await read(href);
        let doc = parse(source, 'application/xhtml+xml');
        if (!doc.documentElement || doc.getElementsByTagName('parsererror').length) doc = parse(source, 'text/html');
        const from = parented(href), resolve = (to: string) => { const path = to.startsWith('#') ? href : inside(from, to), hash = to.indexOf('#'); return path === undefined ? '' : path + (hash >= 0 ? to.slice(hash) : ''); };
        const svgs = all(doc, 'svg');
        await Promise.all([...all(doc, 'img'), ...all(doc, 'image')].map(async (one) => { const to = one.getAttribute('src') ?? one.getAttribute('href') ?? one.getAttributeNS('http://www.w3.org/1999/xlink', 'href'), path = to && inside(from, to); if (path && files.has(path)) await see(path, await typed(path)); }));
        // A drawing in the document itself becomes a picture of its own.
        const drawings = new Map<Element, string>();
        if (typeof XMLSerializer !== 'undefined') for (const svg of svgs) if (all(svg, 'image').length !== 1) { const name = `${href}#svg${drawings.size}`; drawings.set(svg, name); await see(name, new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' })); }
        const sheets = typeof CSSStyleSheet === 'undefined' ? [] : await Promise.all([...all(doc, 'link').filter((one) => /stylesheet/i.test(one.getAttribute('rel') ?? '') && !/alternate/i.test(one.getAttribute('rel') ?? '')).map((one) => { const path = inside(from, one.getAttribute('href') ?? ''); return path ? look(path) : []; }), ...all(doc, 'style').map((one) => readStyles(one.textContent ?? ''))]);
        made = readChapter(String(index), doc.documentElement, { said: typeof CSSStyleSheet === 'undefined' ? undefined : applied(doc, sheets), size: (path) => sizes.get(path), drawing: (svg) => drawings.get(svg), resolve });
      }
      if (href && !docs.has(href)) docs.set(href, index);
      chapters.push(made?.chapter ?? { id: String(index), text: '', blocks: [], spans: [], links: [], pictures: [] });
      marked.push({ idref, marks: made?.marks ?? [] }); ids.push(made?.ids ?? new Map()); titles.push(made?.title);
    }
    if (!chapters.some(({ blocks }) => blocks.length)) throw wrong('nothing to read');

    const follow = (link: string): Place | undefined => {
      const hash = link.indexOf('#'), chapter = docs.get(hash < 0 ? link : link.slice(0, hash));
      if (chapter === undefined) return;
      let id = hash < 0 ? '' : link.slice(hash + 1);
      try { id = decodeURIComponent(id); } catch { /* It is taken as it stands. */ }
      return { chapter, at: ids[chapter]!.get(id) ?? 0 };
    };
    const contents: Entry[] = [];
    const add = (title: string | null | undefined, href: string | null | undefined, from: string, level: number) => { const name = title?.replace(/\s+/g, ' ').trim(), path = href && inside(from, href), hash = href?.indexOf('#') ?? -1, place = path ? follow(path + (hash >= 0 ? href!.slice(hash) : '')) : undefined; if (name && place) contents.push({ ...place, title: name, level }); };
    const listed = [...items.values()].find(({ props }) => props.includes(' nav ')), older = items.get(spine.getAttribute('toc') ?? '') ?? [...items.values()].find(({ type }) => type === 'application/x-dtbncx+xml');
    try {
      if (listed && files.has(listed.href)) {
        const doc = await xml(listed.href), navs = all(doc, 'nav'), nav = navs.find((one) => /\btoc\b/.test(one.getAttributeNS('http://www.idpf.org/2007/ops', 'type') ?? one.getAttribute('epub:type') ?? '')) ?? navs[0];
        if (nav) for (const link of all(nav, 'a')) { let level = -1; for (let up = link.parentNode as Element | null; up && up !== nav; up = up.parentNode as Element | null) if (up.localName === 'ol') level++; add(link.textContent, link.getAttribute('href'), parented(listed.href), Math.max(0, level)); }
      }
      if (!contents.length && older && files.has(older.href)) for (const point of all(await xml(older.href), 'navPoint')) {
        let level = 0;
        for (let up = point.parentNode as Element | null; up; up = up.parentNode as Element | null) if (up.localName === 'navPoint') level++;
        add(all(point, 'text')[0]?.textContent, all(point, 'content')[0]?.getAttribute('src'), parented(older.href), level);
      }
    } catch { /* Without its own list, its headings are the contents. */ }
    if (!contents.length) titles.forEach((title, chapter) => { if (title) contents.push({ chapter, at: 0, title, level: 0 }); });
    contents.sort((a, b) => a.chapter - b.chapter || a.at - b.at);

    const starts: number[] = [];
    let letters = 0;
    for (const { text } of chapters) { starts.push(letters); letters += text.length; }
    const [first] = chapters, places: Spine = { step, items: marked };
    return {
      chapters, contents,
      covered: !!cover && !!first && chapters.length > 1 && first.pictures.length === 1 && first.text.replace(/[\ufffc\s]/g, '').length < 40,
      cfiOf: (place) => cfiOf(places, place), placeOf: (cfi) => placeOf(places, cfi), follow,
      share: ({ chapter, at }) => Math.min(1, (starts[chapter]! + at) / Math.max(1, letters)),
    };
  }
}
