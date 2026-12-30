// The book, comic or document someone reads, for the stage and the pill. How it opens, keeps its place and reads along in a party is
// `holdReading`, which the classic reader stands on too. Make it while a component is being made, once.
import { untrack } from 'svelte';
import type { Attachment } from 'svelte/attachments';
import { innerWidth } from 'svelte/reactivity/window';
import { Hands, screen, waits, type Chapter, type Playing } from 'coastal';
import { closeReading, hideReading, reader, retryReadingSave } from '#lib/reading/client.svelte.js';
import { holdReading } from '#lib/reading/hold.svelte.js';
import { keepLook, savedLook, type ReadingLook } from '#lib/reading/look.js';
import type { Found } from '#lib/reading/pages/book.js';
import type { ReaderNow } from '#lib/reading/reader/engine.js';
import type { Room } from '#lib/reading/reader/physical/model.js';
import { isSyncHost, leaveSynced, syncedCommand, syncedPlayer } from '#lib/playback/synced/client.svelte.js';
import { told } from '../notes/told';

/** by hand: the width of the side and what its blur takes beside it */
const SIDE = 460;
/** How many pages the pill shows at once of a book without chapters. by hand: more takes longer to look through than going along the line */
const PAGES = 60;

export class Reading {
  /** What the stage and the pill share. */
  readonly hands = new Hands();
  now = $state.raw<ReaderNow>({ page: 1, opened: false, busy: true });
  /** Counts every time the book comes to rest. */
  rests = $state(0);
  look = $state.raw<ReadingLook>(savedLook(screen.phone));
  query = $state('');
  found = $state.raw<Found>();
  art = $state('');
  #host = $state.raw<HTMLElement>();
  #leaving = $state(false);
  /** Goes up whenever it is laid out anew, and whenever a small page is drawn. */
  #laid = $state(0);
  #drawn = $state(0);
  /** The picture it was opened from, which it goes back into. */
  #pressed: HTMLElement | undefined;
  /** How many pages it had before it was put away, when nothing of it is open. */
  #pages = $state(1);
  #room: Room = { top: 0, right: 0, bottom: 0, left: 0 };
  #aside = 0;
  #small = new Map<string, string>();
  #wanted: { key: string; stop: AbortController } | undefined;
  readonly #held;

  constructor(private side: () => 'right' | 'left' | 'middle') {
    this.#held = holdReading({
      host: () => this.#host,
      looks: () => {
        // by hand: under the clock of a phone, and over the pill where that stands in the middle
        this.#room = screen.phone ? { top: 72, right: 10, bottom: 84, left: 10 } : { top: 28, right: 28, bottom: this.side() === 'middle' ? 84 : 28, left: 28 };
        return { room: this.#beside(), single: screen.phone, look: this.look, from: this.#spot() };
      },
      to: this.#spot,
      now: (now) => { if (this.now.busy && !now.busy) this.rests++; this.now = now; },
      dismiss: () => this.leave(),
      told: (title) => told.say({ icon: 'book', title }),
    });
    $effect(() => {
      const stop = new AbortController();
      window.addEventListener('pointerdown', ({ target }) => {
        const picture = (target as Element | null)?.closest?.('a, button')?.querySelector('img') ?? ((target as Element | null)?.tagName === 'IMG' ? (target as HTMLElement) : undefined);
        // A cover is higher than wide. A press in the menu of a card has no picture, so the card's own stays.
        if (picture && picture.offsetHeight > picture.offsetWidth && !this.there) this.#pressed = picture;
      }, { capture: true, signal: stop.signal });
      return () => stop.abort();
    });
    // Another book starts with nothing of the one before.
    $effect(() => { void this.id; untrack(() => { this.#small.clear(); this.query = this.art = ''; this.#pages = 1; this.found = undefined; this.hands.page = undefined; this.#leaving = false; this.now = { page: 1, opened: false, busy: true }; }); });
    $effect(() => {
      const { engine } = this.#held, { id } = this;
      if (engine?.pages && !untrack(() => this.art)) void engine.pages.cover(480).then((canvas) => { if (this.id === id) this.art = canvas.toDataURL('image/jpeg', 0.85); }).catch(() => { /* Its name says what it is. */ });
    });
    $effect(() => { if (this.#held.engine) { const { total } = this; untrack(() => { this.#pages = total; }); } });
    $effect(() => { this.hands.there = this.open; if (!this.open) this.hands.page = undefined; });
    $effect(() => {
      const { error, unsaved } = reader;
      if (!error) return;
      untrack(() => {
        if (unsaved) return told.failed('Your place', new Error(error), async () => { await retryReadingSave(); if (reader.unsaved) throw new Error(reader.error); });
        reader.error = '';
        // Without its pages there is nothing to look at.
        if (reader.session && !this.#held.engine) {
          told.failed('Opening', new Error(error));
          if (this.party) reader.visible = false; else void closeReading(true, false);
        } else if (reader.session) told.failed('This page', new Error(error));
      });
    });
    // On one page at a time the page is as wide as the screen, so on another screen it is another page.
    let wide = innerWidth.current, one = screen.phone;
    $effect(() => {
      const now = innerWidth.current;
      if (now === wide || !this.there) { wide = now; one = screen.phone; return; }
      const timer = setTimeout(() => { const other = one || screen.phone; wide = now; one = screen.phone; this.#pressed = undefined; if (other) this.#held.renew(); }, waits.pauses);
      return () => clearTimeout(timer);
    });
  }

  get id() { return reader.session?.id; }
  /** It is drawn over the page, also while it still goes back. */
  get there() { return !!reader.session && reader.visible; }
  /** It is there to be read. */
  get open() { return this.there && !this.#leaving; }
  get title() { return reader.session?.title ?? ''; }
  get text() { return this.#held.engine?.pages?.text; }
  /** Words on night paper. Everything else is as light as paper. */
  get dark() { return reader.session?.format === 'epub' && this.look.paper === 'night'; }
  get controlled() { return this.#held.controlled; }
  get party() { return this.#held.following; }
  readonly host = $derived.by(() => { const room = syncedPlayer.room; return this.controlled ? undefined : room?.participants.find(({ userId }) => userId === room.hostId)?.username ?? 'The host'; });
  readonly total = $derived.by(() => { void this.#laid; void this.now; return Math.max(1, this.#held.engine?.pages?.total ?? this.#pages, this.#held.engine ? 1 : this.now.page); });
  /** The parts of it, and which one is on. Without any, some of its pages. */
  readonly chapters = $derived.by((): Chapter[] => { void this.#laid; void this.#held.engine; return (this.#held.engine?.pages?.chapters ?? []).map(({ at, title }) => ({ at, title })); });
  readonly parts = $derived.by((): Chapter[] => {
    if (this.chapters.length) return this.chapters;
    const step = Math.ceil(this.total / PAGES);
    return Array.from({ length: Math.ceil(this.total / step) }, (_, i) => ({ at: 1 + i * step, title: `Page ${1 + i * step}` }));
  });
  /** Before the first one it is -1, like at the title. */
  readonly part = $derived(this.parts.findLastIndex(({ at }) => at <= this.now.page));
  /** For the pill, and for the small player while it is put away. */
  readonly playing = $derived.by((): Playing | undefined => {
    const { session } = reader;
    if (!session) return;
    const chapter = this.chapters.length ? this.chapters[this.part]?.title : undefined, loading = !this.#held.engine && this.there;
    // The line is cut where a part begins, and two on one page begin at the same place.
    const cuts = this.chapters.filter(({ at }, i, all) => all.findIndex((one) => one.at === at) === i);
    return { id: session.id, kind: 'book', title: chapter ?? session.title, line: chapter ? session.title : undefined, art: this.art, loading, at: this.now.page, length: this.total, chapters: cuts.length ? cuts : undefined, still: this.still };
  });

  /** Draws it into an element, for as long as that is there. */
  draw: Attachment<HTMLElement> = (node) => { this.#host = node; return () => { if (this.#host === node) this.#host = undefined; }; };
  /** Where the picture is that it was opened from, while that is in sight. */
  #spot = () => {
    const box = this.#pressed?.isConnected ? this.#pressed.getBoundingClientRect() : undefined;
    return box?.width && box.bottom > 0 && box.right > 0 && box.top < window.innerHeight && box.left < window.innerWidth ? box : undefined;
  };
  #beside = (): Room => ({ ...this.#room, right: this.#room.right + this.#aside });
  /** The side takes a share of the screen, and the book the middle of what is left. */
  aside = (share: number) => {
    const side = SIDE * share;
    if (Math.abs(side - this.#aside) < 0.5) return;
    this.#aside = side;
    if (share === 0 || share === 1) this.rests++;
    this.#held.engine?.setRoom?.(this.#beside());
  };

  /** One page on or back, as a finger does. */
  step = (by: 1 | -1) => { void this.#held.turn(by < 0 ? 'previous' : 'next'); };
  toPage = (page: number) => { this.#held.engine?.pages?.go(Math.min(this.total, Math.max(1, Math.round(page)))); };
  /** To the start of the part before or after. Right at the start of one, back is the one before. */
  skip = (by: 1 | -1) => { const here = this.parts[this.part], to = by < 0 && here && this.now.page > here.at ? this.part : this.part + by, part = this.parts[to]; if (part) this.toPage(part.at); };
  readonly results = $derived.by(() => { void this.#laid; return this.query.trim().length > 1 ? this.text?.find(this.query) ?? [] : []; });
  search = (query: string) => { this.query = query; if (!query && this.found) { this.found = undefined; this.text?.show(); } };
  show = (found: Found) => { this.found = found; this.text?.show(found); };
  /** Something about how it is set changes. The page stays at the same words. */
  set = (look: Partial<ReadingLook>) => {
    this.look = { ...this.look, ...look };
    keepLook(this.look);
    void this.text?.set(this.look).then(() => { this.#laid++; this.rests++; }).catch((cause) => { if (this.there) told.failed('The text', cause); });
  };

  #key = (page: number) => `${page} ${reader.session?.format === 'epub' ? Object.values(this.look).join(' ') : ''}`;
  /** What a page looks like, once that is drawn. */
  still = (page: number) => {
    void this.#drawn;
    const at = Math.min(this.total, Math.max(1, Math.round(page))), key = this.#key(at), art = this.#small.get(key);
    if (!art && this.#wanted?.key !== key) {
      // Whoever goes along the line only waits for the page they are at.
      this.#wanted?.stop.abort();
      const stop = new AbortController();
      this.#wanted = { key, stop };
      void this.small(at, stop.signal).catch(() => {}).finally(() => { if (this.#wanted?.stop === stop) this.#wanted = undefined; });
    }
    return art;
  };
  small = async (page: number, signal: AbortSignal) => {
    const key = this.#key(page), had = this.#small.get(key), { engine } = this.#held;
    if (had || !engine?.pages) return had;
    const canvas = await engine.pages.still(page, screen.phone ? 240 : 300, signal);
    signal.throwIfAborted();
    // by hand: enough for the chapters of a long book
    if (this.#small.size > 400) this.#small.clear();
    const art = canvas.toDataURL('image/jpeg', 0.8);
    this.#small.set(key, art);
    this.#drawn++;
    return art;
  };

  /** Back to the page. In a party it stays open, small. */
  leave = () => { if (this.party) void this.#away(hideReading); else void this.stop(); };
  again = () => { if (reader.session) reader.visible = true; };
  /** Closes it, for the whole party if it is yours. */
  stop = () => this.#away(async () => {
    if (this.party) await (isSyncHost() ? syncedCommand('stop') : leaveSynced(true));
    await closeReading();
  });
  async #away(how: () => Promise<unknown>) {
    if (this.#leaving) return;
    this.#leaving = true;
    // What was not saved says so itself.
    try { await how(); } catch (cause) { if (!reader.unsaved) told.failed('Closing', cause); } finally { this.#leaving = false; }
  }
}
