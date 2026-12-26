// One book being read: where someone is in it, how it is set, and the 3D book that shows it. The takes only differ in where they put the ways to change this.
import { tick } from 'svelte';
import type { Attachment } from 'svelte/attachments';
import { createRenderer } from '../../src/lib/reading/reader/physical/renderer';
import type { PhysicalState, Room } from '../../src/lib/reading/reader/physical/model';
import { screen } from '../../coastal';
import file from './book/moby-dick.txt?raw';
import cover from './book/cover.jpg?url';
import literata from './fonts/literata-latin-wght-normal.woff2?url';
import source from './fonts/source-serif-4-latin-wght-normal.woff2?url';
import atkinson from './fonts/atkinson-hyperlegible-latin-400-normal.woff2?url';
import atkinsonBold from './fonts/atkinson-hyperlegible-latin-700-normal.woff2?url';
import { find, parse, type Found, type Place } from '../../src/lib/reading/pages/book';
import { backing, draw, faces, fontOf, papers, type Entry, type Print, type Setting } from '../../src/lib/reading/pages/draw';
import { Font, lay, sheetAt, words, type Box, type Sheet } from '../../src/lib/reading/pages/layout';
import type { Way } from './ways';

type Book = Awaited<ReturnType<typeof createRenderer>>;
export const book = { id: 'moby-dick', title: 'Moby-Dick', by: 'Herman Melville', cover, chapters: parse(file) };
export const nameOf = (chapter: number) => { const { number, title } = book.chapters[chapter]!; return number === title ? title : `${number}  ${title}`; };

const fonts = new Map<string, Font>();
const loaded = (async () => {
  const all = [new FontFace('Literata', `url(${literata})`, { weight: '200 900' }), new FontFace('Source Serif 4', `url(${source})`, { weight: '200 900' }), new FontFace('Atkinson Hyperlegible', `url(${atkinson})`, { weight: '400' }), new FontFace('Atkinson Hyperlegible', `url(${atkinsonBold})`, { weight: '700' })];
  for (const one of all) document.fonts.add(one);
  await Promise.all([...all.map((one) => one.load()), document.fonts.load('430 20px Inter'), document.fonts.load('700 20px Inter')]);
})();
const ruler = document.createElement('canvas').getContext('2d')!;
/** Measured at a size where nothing is rounded. */
const BIG = 100;
function fontFor(id: string) {
  const face = faces.find((one) => one.id === id)!;
  let font = fonts.get(id);
  if (!font) fonts.set(id, (font = new Font((word) => { const wanted = fontOf(face, BIG); if (ruler.font !== wanted) ruler.font = wanted; return ruler.measureText(word).width / BIG; })));
  return font;
}
/** Every word of the book once, a few chapters at a time, so nothing that moves meanwhile has to wait. */
async function measured(id: string) {
  await loaded;
  const font = fontFor(id);
  let since = performance.now();
  for (const chapter of book.chapters) { font.of(chapter, words(chapter)); if (performance.now() - since > 6) { await new Promise((done) => setTimeout(done)); since = performance.now(); } }
  return font;
}
const coverArt = (async () => { const image = new Image(); image.src = cover; await image.decode(); return image; })();

export type Lead = 'alone' | 'you' | 'june';

export class Reading {
  way = $state.raw<Way>()!;
  /** The book is on the screen, and still drawn while it goes back to its place on the page. */
  open = $state(false);
  there = $state(false);
  /** The cover is open. */
  opened = $state(false);
  busy = $state(false);
  /** Counts every time the book comes to rest. */
  rests = $state(0);
  size = $state(screen.phone ? 18 : 19);
  line = $state(1.5);
  face = $state('literata');
  paper = $state('paper');
  /** Where someone is. It outlasts the book, which is what a saved place is. */
  at = $state.raw<Place>({ chapter: 41, at: 0 });
  /** The page that is on, from 1, and how many there are. */
  page = $state(1);
  total = $state(1);
  /** Which chapter starts on which page. */
  chapters = $state.raw<{ at: number; title: string }[]>([]);
  query = $state('');
  readonly results = $derived(find(book.chapters, this.query));
  found = $state.raw<Found>();
  lead = $state<Lead>('alone');
  /** The pages lie side by side, and the book waits. */
  spread = $state(false);
  /** What the last laying out took, in ms. */
  took = $state(0);
  onmenu = $state(false);
  #book: Book | undefined;
  #print: Print[] = [];
  #sheets: Sheet[] = [];
  #start = 2;
  #set: Setting | undefined;
  #from: (() => DOMRect | undefined) | undefined;
  #index = 1;
  #room: Room = { top: 0, right: 0, bottom: 0, left: 0 };
  #aside = 0;
  #next: Promise<void> = Promise.resolve();
  #dirty = false;
  #timer: ReturnType<typeof setTimeout> | undefined;

  readonly chapter = $derived(this.at.chapter);
  /** One page on the screen instead of two. */
  get single() { return screen.phone; }
  get host() { return this.lead === 'june' ? 'June' : undefined; }

  /** From the picture that was pressed. */
  start = (from: () => DOMRect | undefined) => { this.#from = from; this.found = undefined; this.open = this.there = true; };
  /** Closes the book and puts it back. */
  stop = async () => {
    if (!this.open) return;
    this.open = false; this.spread = false;
    clearTimeout(this.#timer);
    const it = this.#book;
    await it?.leave(this.#from);
    if (it === this.#book) this.there = false;
  };

  #box(): { box: Box; room: Room } {
    const wide = window.innerWidth, high = window.innerHeight, full = this.way.id === 'pages';
    if (this.single) {
      // by hand: under the clock of the phone, and over the pill
      const room = full ? { top: -14, right: -12, bottom: -14, left: -12 } : { top: this.way.id === 'inside' ? 28 : 72, right: 10, bottom: this.way.id === 'inside' ? 28 : 84, left: 10 };
      const width = full ? wide : wide - room.left - room.right, height = full ? high : high - room.top - room.bottom, side = full ? 34 : 24;
      return { room, box: { width, height, top: full ? 76 : 40, bottom: full ? 92 : 48, inner: side, outer: side } };
    }
    if (full) {
      const width = wide / 2, side = Math.max(56, (width - 560) / 2);
      return { room: { top: -6, right: -6, bottom: -6, left: -6 }, box: { width, height: high, top: 96, bottom: 88, inner: side, outer: side } };
    }
    return { room: { top: 28, right: 28, bottom: 28, left: 28 }, box: { width: 560, height: 820, top: 60, bottom: 68, inner: 66, outer: 54 } };
  }

  /** Lays the whole book out for how it is set now. */
  async #lay() {
    const { box, room } = this.#box(), font = await measured(this.face), face = faces.find(({ id }) => id === this.face)!, paper = papers.find(({ id }) => id === this.paper)!;
    const look = { font: this.face, size: this.size, line: this.line }, began = performance.now();
    const sheets = book.chapters.flatMap((chapter, i) => lay(chapter, i, font, box, look));
    const firsts = new Map<number, number>();
    sheets.forEach((sheet, i) => { if (sheet.opens) firsts.set(sheet.chapter, i + 1); });
    this.took = performance.now() - began;
    // The printed contents.
    const contents: Print[] = [], high = this.single ? 30 : 25;
    let entries: Entry[] = [], y = box.top + look.size * 1.7 + 24, first = true;
    book.chapters.forEach(({ number, title }, chapter) => {
      if (y + high > box.height - box.bottom) { contents.push({ kind: 'contents', first, entries }); entries = []; first = false; y = box.top; }
      entries.push({ chapter, number, title, page: firsts.get(chapter)!, y, high }); y += high;
    });
    contents.push({ kind: 'contents', first, entries });
    const front: Print[] = [{ kind: 'half' }, { kind: 'blank' }, ...contents], text = sheets.map((sheet, i): Print => ({ kind: 'text', sheet, number: i + 1 }));
    // Cover and the paper behind it, then what is printed, then the same at the back. On one page at a time only the right side of a leaf is printed.
    const blank: Print = { kind: 'blank' };
    if (this.single) { front.splice(1, 1); this.#start = 2 + 2 * front.length; this.#print = [blank, blank, ...[...front, ...text].flatMap((one) => [one, blank]), blank, blank]; }
    else { if (front.length % 2) front.push(blank); this.#start = 2 + front.length; this.#print = [blank, blank, ...front, ...text, ...(text.length % 2 ? [blank] : []), blank, blank]; }
    this.#sheets = sheets; this.#set = { box, look, face, font, paper, chapters: book.chapters }; this.#room = room;
    this.total = sheets.length;
    this.chapters = [...firsts].map(([chapter, at]) => ({ at, title: nameOf(chapter) }));
    this.page = sheetAt(sheets, this.at) + 1;
  }
  #faceOf(page: number) { return this.#start + (page - 1) * (this.single ? 2 : 1); }
  /** The page number of a face, or of the text that comes first after it. */
  #pageOf(face: number) { return Math.min(this.total, Math.max(1, Math.ceil((face - this.#start) / (this.single ? 2 : 1)) + 1)); }

  /** As sharp as the screen, at the size it is seen. */
  #sharp = () => Math.min(this.single ? 2.5 : 2, window.devicePixelRatio * (this.single ? 1 : Math.max(0.75, Math.min(1.5, window.innerHeight / 860))));
  #cover(box: Box) {
    const canvas = document.createElement('canvas'), scale = this.#sharp();
    canvas.width = box.width * scale; canvas.height = box.height * scale;
    return coverArt.then((art) => {
      const pen = canvas.getContext('2d')!, fill = Math.max(canvas.width / art.width, canvas.height / art.height), wide = art.width * fill, high = art.height * fill;
      // A page as long as a phone would cut the name off, so there it is fitted across and its sky and sea go on.
      const fits = canvas.width / art.width;
      if (wide > canvas.width * 1.08) {
        const tall = art.height * fits, over = canvas.height - tall;
        pen.drawImage(art, 0, 0, art.width, 8, 0, 0, canvas.width, over * 0.35 + 1); pen.drawImage(art, 0, art.height - 8, art.width, 8, 0, over * 0.35 + tall - 1, canvas.width, over * 0.65 + 1);
        pen.drawImage(art, 0, over * 0.35, canvas.width, tall);
      } else pen.drawImage(art, (canvas.width - wide) / 2, (canvas.height - high) / 2, wide, high);
      return canvas;
    });
  }
  #back = (box: Box) => backing(document.createElement('canvas'), box);
  async #face(i: number) {
    const set = this.#set, box = set?.box ?? this.#box().box;
    if (i === 0) return this.#cover(box);
    const canvas = document.createElement('canvas'), print = this.#print[i];
    if (!set) { canvas.width = box.width; canvas.height = box.height; const pen = canvas.getContext('2d')!; pen.fillStyle = papers.find(({ id }) => id === this.paper)!.paper; pen.fillRect(0, 0, box.width, box.height); return canvas; }
    if (i === this.#print.length - 1) return this.#back(box);
    draw(canvas, print ?? { kind: 'blank' }, set, { scale: this.#sharp(), left: !this.single && i % 2 === 1, found: this.found, saved: this.way.id === 'inside' && i === this.#ribbon });
    return canvas;
  }
  /** Where the ribbon lies: at the place that was saved when the book was opened. */
  #ribbon = -1;

  /** Draws the book into an element, for as long as it is there. */
  draw: Attachment<HTMLElement> = (node) => {
    let gone = false;
    const from = this.#from?.();
    void (async () => {
      this.#set = undefined; this.opened = false;
      const { box, room } = this.#box(), tone = papers.find(({ id }) => id === this.paper)!, laid = this.#lay();
      // Until every word is measured, about as many pages as there will be.
      const guess = 2 * Math.round((book.chapters.reduce((sum, { text }) => sum + text.length, 0) / ((box.width * box.height) / (this.size * this.size * this.line * 0.85))) * (this.single ? 1 : 0.5)) + 12;
      const it = await createRenderer(node, { count: guess, getPage: (i) => (i === guess - 1 && !this.#set ? Promise.resolve(this.#back(box)) : this.#face(i)), modelKind: 'book', thickness: 3.4, entrance: true, title: book.title, room: this.#beside(room), tone, single: this.single, controlled: () => !this.host, onDismiss: () => void this.stop(), onTap: this.#tap, onState: this.#state, onError: (error) => console.error(error) });
      if (gone) return it.dispose();
      this.#book = it;
      it.setRoom(this.#beside(room));
      it.setTilt(this.way.id === 'pages' ? 0 : 3); it.setClosedTilt(8); it.setCurl(this.way.id === 'pages' ? 0.35 : 1.1);
      await Promise.all([it.enter(2, from), laid]);
      if (gone) return;
      const face = this.#faceOf(this.page);
      this.#ribbon = this.#home(face);
      await it.relay(this.#print.length, face + 1);
      if (gone || !this.open) return;
      this.#index = this.#spreadOf(face);
      await it.open(face + 1, { reading: this.single });
    })();
    // Another screen is another page, so the book is made again there.
    let wide = window.innerWidth;
    const resized = () => { if (!this.single && this.way.id !== 'pages') return; if (window.innerWidth === wide && this.single) return; wide = window.innerWidth; clearTimeout(this.#timer); this.#timer = setTimeout(() => this.again(), 300); };
    window.addEventListener('resize', resized);
    return () => { gone = true; window.removeEventListener('resize', resized); this.#book?.dispose(); this.#book = undefined; };
  };
  /** Which drawing of the book this is. */
  turn = $state(0);
  again = () => { if (!this.there) return; this.#from = undefined; this.turn++; };

  #spreadOf = (face: number) => Math.max(1, Math.floor((face - 1) / 2) * 2 + 1);
  /** The right-hand page of a pair, where a ribbon shows. */
  #home = (face: number) => (this.single ? face : this.#spreadOf(face) + 1);
  #state = (now: PhysicalState) => {
    if (this.busy && !now.busy) this.rests++;
    this.opened = now.opened; this.busy = now.busy;
    if (!now.opened || now.busy || !this.#set || now.index === this.#index) return;
    this.#index = now.index;
    const page = this.#pageOf(now.index + (this.single ? 1 : 0));
    this.page = page;
    const sheet = this.#sheets[page - 1]!;
    this.at = { chapter: sheet.chapter, at: sheet.at };
    // A book that was closed at its cover opens there again, so the ribbon goes along.
  };
  /** What stands on the page under a finger, before it turns. */
  #tap = ({ page, u, v, x }: { x: number; page: number; u: number; v: number }) => {
    const print = this.#print[page], box = this.#set?.box;
    if (!print || !box) return false;
    if (this.onmenu) return true;
    const y = (1 - v) * box.height;
    if (print.kind === 'contents') { const entry = print.entries.find((one) => y >= one.y && y < one.y + one.high); if (entry && u > 0.04) { this.go({ chapter: entry.chapter, at: 0 }); return true; } }
    // The number at the foot of a page leads to the contents.
    if (this.way.id === 'inside' && print.kind === 'text' && y > box.height - box.bottom) { this.contents(); return true; }
    if (this.way.id === 'pages' && this.single && x > 0.33 && x < 0.67) { /* The click of the same tap would press what comes up under it. */ setTimeout(() => (this.spread = true), 100); return true; }
    return false;
  };

  /** Goes there, as a thumb lets a bunch of pages go. */
  go = (to: Place, found?: Found) => {
    this.found = found; this.at = to;
    const page = sheetAt(this.#sheets, to) + 1;
    this.toPage(page, found ? { ...to } : undefined);
  };
  toPage = (page: number, at?: Place) => {
    const to = Math.min(this.total, Math.max(1, Math.round(page))), sheet = this.#sheets[to - 1];
    if (!sheet) return;
    this.page = to; this.at = at ?? { chapter: sheet.chapter, at: sheet.at };
    const face = this.#faceOf(to), there = this.#spreadOf(face) === this.#index;
    this.#index = this.#spreadOf(face);
    if (there || this.found) this.#fresh(face, there); else void this.#book?.flipTo(face + 1);
  };
  #marked: number[] = [];
  /** A mark is on the page before anyone sees it. */
  #fresh(face: number, there: boolean) {
    this.#next = this.#next.then(async () => { const it = this.#book; if (!it) return; if (there) return it.relay(this.#print.length, face + 1); for (const old of this.#marked) it.forget(old); this.#marked = [face]; it.forget(face); await it.flipTo(face + 1); });
  }
  contents = () => { const face = this.#print.findIndex(({ kind }) => kind === 'contents'); this.#index = this.#spreadOf(face); void this.#book?.flipTo(face + 1); };
  /** One page on or back, as a finger does. */
  step = (by: number) => { if (!this.host) void this.#book?.turn(by); };
  skip = (by: number) => { const to = by < 0 && this.page > this.chapters[this.chapter]!.at ? this.chapter : this.chapter + by; if (to >= 0 && to < book.chapters.length) this.go({ chapter: to, at: 0 }); };
  mark = (query: string) => { this.query = query; if (!query) { this.found = undefined; } };

  /** Something about how it is set changed. The page stays at the same words. */
  set = () => {
    this.#dirty = true;
    this.#next = this.#next.then(async () => {
      if (!this.#dirty || !this.#set) return;
      this.#dirty = false;
      await this.#lay();
      const face = this.#faceOf(this.page);
      this.#ribbon = this.#home(face);
      this.#index = this.#spreadOf(face);
      await this.#book?.relay(this.#print.length, face + 1, this.#set.paper);
      this.rests++;
    });
  };
  /** The side takes a share of the screen, and the book the middle of what is left. */
  aside = (share: number) => {
    // by hand: the width of the side and what its blur takes beside it
    const side = 460 * share;
    if (Math.abs(side - this.#aside) < 0.5) return;
    this.#aside = side;
    if (share === 0 || share === 1) this.rests++;
    this.#book?.setRoom(this.#beside(this.#set ? this.#room : this.#box().room));
  };
  #beside = (room: Room): Room => ({ ...room, right: room.right + this.#aside });
  /** The first page of a chapter, small. */
  #small = new Map<string, string>();
  still = (page: number) => {
    const print = this.#print[this.#faceOf(Math.min(this.total, Math.max(1, Math.round(page))))], set = this.#set;
    if (!print || !set) return;
    const key = `${page}:${this.size}:${this.line}:${this.face}:${this.paper}:${set.box.width}`;
    let art = this.#small.get(key);
    if (!art) { const canvas = document.createElement('canvas'); draw(canvas, print, set, { scale: (this.single ? 240 : 300) / set.box.width }); art = canvas.toDataURL('image/jpeg', 0.8); if (this.#small.size > 400) this.#small.clear(); this.#small.set(key, art); }
    return art;
  };

  /** June reads on, a page every now and then, and everyone goes along by the words on it, whatever size they read at. */
  follow = () => {
    if (this.lead !== 'june' || !this.opened) return;
    const timer = setInterval(() => { if (!document.hidden && !this.busy) this.toPage(this.page + (this.single ? 1 : 2)); }, 9000);
    return () => clearInterval(timer);
  };
  ready = () => tick();
}
