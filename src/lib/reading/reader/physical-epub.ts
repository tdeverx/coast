// An EPUB as faces for the 3D book. Coast sets the words itself, so a page is worked out here and not found in the file.
import type { ReadingLocation } from '../model';
import type { ReadingLook } from '../look';
import { savedLook } from '../look';
import { readyFont } from '../fonts/fonts';
import { find, type Found, type Place } from '../pages/book';
import { blank, draw, faceOf, fontOf, jacket, linkAt, paperOf, picturesOn, type Setting } from '../pages/draw';
import { openEpub, type Epub, type Outside } from '../pages/epub';
import { Font, lay, sheetAt, words, type Box, type Sheet } from '../pages/layout';
import { readComicSource } from './comic-source';
import { openEpubArchive } from './epub-archive';
import type { ReaderOptions } from './engine';
import { readerLoad } from './load';
import type { PhysicalPages, TextPages } from './physical-pages';

/** Words are measured at a size where nothing is rounded. */
const BIG = 100;
/** by hand: ms of work at a time, so what moves meanwhile keeps its frames */
const SLICE = 6;
const pause = () => new Promise<void>((done) => setTimeout(done));

export async function physicalEpubPages(options: ReaderOptions): Promise<PhysicalPages & { text: TextPages }> {
  const { host, signal, room, single = false } = options;
  const archive = await openEpubArchive(await readComicSource(options.source, signal, options.progress), signal);
  options.progress?.({ phase: 'prepare' });
  const files = new Map<string, Blob>(), pictures = new Map<string, Promise<HTMLImageElement | undefined>>();
  /** A picture of the book, or nothing if it cannot be shown. */
  function pictureOf(href: string) {
    let picture = pictures.get(href);
    if (picture) pictures.delete(href);
    else picture = (async () => {
      const file = files.get(href);
      if (!file) return;
      const url = URL.createObjectURL(file), image = new Image();
      try { image.src = url; await image.decode(); return image; }
      catch { return; }
      finally { URL.revokeObjectURL(url); }
    })();
    pictures.set(href, picture);
    // by hand: more than the pages in sight and the next ones have
    while (pictures.size > 32) pictures.delete(pictures.keys().next().value!);
    return picture;
  }
  let since = performance.now();
  const rest = async () => { if (performance.now() - since > SLICE) { await pause(); since = performance.now(); } };
  let outside: Outside;
  try {
    outside = await readerLoad(openEpub(archive, {
      parse: (text, type) => new DOMParser().parseFromString(text, type),
      async picture(href, file) {
        files.set(href, file);
        // Its size is at the start of it, so nothing is decoded before it is seen.
        const url = URL.createObjectURL(file), image = new Image();
        try { await new Promise((done, failed) => { image.onload = done; image.onerror = failed; image.src = url; }); }
        finally { URL.revokeObjectURL(url); }
        return image.naturalWidth && image.naturalHeight ? { width: image.naturalWidth, height: image.naturalHeight } : undefined;
      },
      rest,
    }, signal), signal);
  } catch (cause) { await archive.close().catch(() => {}); throw cause; }

  let look: ReadingLook = options.look ?? savedLook(single);
  // by hand: on one page at a time the page is as large as what is left of the screen, else it is as large as a printed novel
  const box: Box = single && room
    ? { width: host.clientWidth - room.left - room.right, height: host.clientHeight - room.top - room.bottom, top: 40, bottom: 48, inner: 24, outer: 24 }
    : { width: 560, height: 820, top: 60, bottom: 68, inner: 66, outer: 54 };
  /** As sharp as the screen, at the size it is seen. */
  const sharp = () => Math.min(single ? 2.5 : 2, window.devicePixelRatio * (single ? 1 : Math.max(0.75, Math.min(1.5, host.clientHeight / 860))));
  const each = single ? 2 : 1, first = 2;

  const ruler = document.createElement('canvas').getContext('2d')!, fonts = new Map<string, Font>();
  let epub: Epub | undefined, sheets: Sheet[] = [], set: Setting | undefined, found: Found | undefined, letters = '';
  let count = 2 * Math.max(4, Math.round((outside.letters / ((box.width * box.height) / (look.size * look.size * look.line * 0.85))) * (single ? 1 : 0.5))) + 4;
  let titles: { place: Place; title: string; level: number }[] = [], chapters: PhysicalPages['chapters'] = [];

  async function fontFor(id: string) {
    const face = faceOf(id);
    await readyFont([{}, { slant: true }, { strong: true }, { strong: true, slant: true }].map((style) => fontOf(face, 20, style)), letters);
    let font = fonts.get(id);
    if (!font) fonts.set(id, (font = new Font((word, style) => { const wanted = fontOf(face, BIG, style); if (ruler.font !== wanted) ruler.font = wanted; return ruler.measureText(word).width / BIG; })));
    // Every word of the book once.
    for (const chapter of epub!.chapters) { font.of(chapter, words(chapter)); await rest(); signal.throwIfAborted(); }
    return font;
  }
  /** Lays the whole book out for how it is set now. */
  async function layOut(next: ReadingLook) {
    const font = await fontFor(next.face);
    look = next;
    set = { box, look, face: faceOf(look.face), font, paper: paperOf(look.paper), chapters: epub!.chapters };
    sheets = epub!.chapters.flatMap((chapter, i) => (epub!.covered && i === 0 ? [] : lay(chapter, i, font, box, look).filter(({ lines }) => lines.length)));
    // Cover and the paper behind it, the pages, and the same at the back. On one page at a time only the right side of a leaf is printed.
    count = first + sheets.length * each + (single ? 0 : sheets.length % 2) + 2;
    chapters = titles.map(({ place, title, level }) => ({ at: sheetAt(sheets, place) + 1, title, level }));
  }
  const inBounds = (number: number) => Math.min(sheets.length, Math.max(1, Math.round(number)));
  const numberOf = (face: number) => inBounds(Math.ceil((face - first) / each) + 1);
  const faceFor = (number: number) => first + (inBounds(number) - 1) * each;
  const sheetOf = (face: number) => ((face - first) % each === 0 ? sheets[(face - first) / each] : undefined);
  const placeFor = (location: ReadingLocation | null): Place => (location?.format === 'epub' && epub!.placeOf(location.cfi)) || { chapter: 0, at: 0 };
  const locationOf = (place: Place, last = false): ReadingLocation => ({ format: 'epub', cfi: epub!.cfiOf(place), fraction: last ? 1 : epub!.share(place) });
  const titleOf = (place: Place) => titles.findLast((one) => one.place.chapter < place.chapter || (one.place.chapter === place.chapter && one.place.at <= place.at))?.title ?? '';

  async function printed(canvas: HTMLCanvasElement, sheet: Sheet, how: { scale: number; left?: boolean; found?: Found }) {
    const now = set!, some = new Map<string, HTMLImageElement>();
    await Promise.all(picturesOn(sheet, now.chapters[sheet.chapter]!).map(async (href) => { const picture = await pictureOf(href); if (picture) some.set(href, picture); }));
    draw(canvas, sheet, sheets.indexOf(sheet) + 1, now, { ...how, picture: (href) => some.get(href) });
    return canvas;
  }

  const opening = (async () => {
    epub = await outside.open();
    letters = [...new Set(epub.chapters.flatMap(({ text }) => [...new Set(text)]))].join('') || 'a';
    titles = epub.contents.map(({ chapter, at, title, level }) => ({ place: { chapter, at }, title, level }));
    await layOut(look);
  })();
  // Whoever waits for it hears of it.
  void opening.catch(() => {});

  return {
    get count() { return count; },
    get total() { return sheets.length; },
    get chapters() { return chapters; },
    async page(index, pageSignal) {
      pageSignal.throwIfAborted();
      const canvas = document.createElement('canvas'), face = faceOf(look.face);
      if (index === 0) return jacket(canvas, box, sharp(), { art: outside.cover ? await pictureOf(outside.cover) : undefined, title: outside.title, by: outside.by, face });
      if (index === count - 1) return jacket(canvas, box, 0.5, { art: outside.cover ? await pictureOf(outside.cover) : undefined, face });
      const sheet = sheetOf(index);
      return sheet && set ? printed(canvas, sheet, { scale: sharp(), left: !single && index % 2 === 1, found }) : blank(canvas, { box, paper: paperOf(look.paper) });
    },
    location(face) {
      // At its cover a book keeps its place.
      if (!sheets.length || face < 1) return;
      return locationOf(sheets[numberOf(face) - 1]!, numberOf(single ? face : face + (face % 2)) === sheets.length);
    },
    pageFor: (location) => (sheets.length ? faceFor(sheetAt(sheets, placeFor(location)) + 1) + 1 : 2),
    number: numberOf,
    face: faceFor,
    async still(number, wide) {
      const canvas = document.createElement('canvas');
      return printed(canvas, sheets[inBounds(number) - 1]!, { scale: wide / box.width });
    },
    text: {
      get tone() { return paperOf(look.paper); },
      ready: opening,
      set: layOut,
      find: (query) => (epub ? find(epub.chapters, query).map((one) => ({ ...one, title: titleOf(one) })) : []),
      mark(next) { const was = found; found = next; return [was, next].flatMap((one) => (one ? [faceFor(sheetAt(sheets, one) + 1)] : [])); },
      at: (place) => locationOf(place, sheetAt(sheets, place) === sheets.length - 1),
      link(face, u, v) {
        const sheet = sheetOf(face), link = sheet && set && linkAt(sheet, set, !single && face % 2 === 1, u * box.width, (1 - v) * box.height), place = link ? epub!.follow(link) : undefined;
        return place && locationOf(place);
      },
    },
    async close() { pictures.clear(); files.clear(); await archive.close(); },
  };
}
