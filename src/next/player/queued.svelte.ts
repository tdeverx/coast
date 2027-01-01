// What comes one after the other, and what plays among it: the songs of the queue, or the episodes of a show, a list or a collection. What comes after what plays can be put in another order, taken out and
// added to. In a party it is one queue for everyone, and whoever may change it changes it for all. Made with `Playback`, while a component is being made.
import { untrack } from 'svelte';
import { page } from '$app/state';
import { playSavedMusicQueue } from '#lib/playback/client.svelte.js';
import { canEditPartyQueue, isSyncHost, syncedCommand } from '#lib/playback/synced/client.svelte.js';
import type { SequenceContext } from '#lib/media/sequence.js';
import { api } from '#lib/ui/client.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { MediaView } from '#lib/ui/types.js';
import { told } from '../notes/told';
import { placeOf } from '../title/pages';
import { shownOf } from '../titles';
import type { Playback } from './playback.svelte';
import { keysOf, MOST, movedIn, roundIn, withoutIn } from './queue';

/** A movie or an episode in it, with its place in the list or collection it is from. */
type Entry = { id: string; sequence?: SequenceContext };
type Song = Playback['engine']['player']['audioQueue'][number];
/** One of it, as a `Lane` shows it. */
export type Queued = { id: string; name: string; line?: string; art?: string[]; off?: boolean };

/** by hand: so many before what plays and after it are shown */
const BEFORE = 20, AFTER = 120;
/** by hand: as many as Coast looks up in one go */
const ONCE = 60;
const KEPT = 'coast:queue';

export class Queue {
  readonly #playback: Playback;
  /** The movies and episodes, in order. */
  #order = $state.raw<Entry[]>([]);
  /** All of it has been read. */
  #whole = $state(false);
  /** Someone put it in an order of their own, or it is a party's, so what is next comes from it. */
  own = $state(false);
  /** What is known of each in it, by its id. */
  #known = $state.raw<ReadonlyMap<string, ShelfItem>>(new Map());
  readonly #asked = new Set<string>();
  /** The songs of a party as they were just put, until the party has them. */
  #hopes = $state.raw<{ songs: Song[]; now: number }>();
  /** Something changed that the party has not heard, and it is being told. */
  #news = false;
  #telling = false;
  /** Where a host's own order was handed to a party. */
  #gave = '';

  constructor(playback: Playback) {
    this.#playback = playback;
    // Another movie or episode that is not in it: then it is that one's queue. One from it only goes on in it.
    $effect(() => {
      const { engine } = playback, session = engine.player.session;
      if (!session || engine.audioMode || engine.sharedMode || playback.live) return;
      const { id, mediaId, sequence } = session;
      if (untrack(() => (this.#whole && this.#at(mediaId, sequence) >= 0) || this.#party.includes(mediaId))) return;
      const going = new AbortController();
      untrack(() => { this.#order = [{ id: mediaId, sequence }]; this.own = this.#whole = false; });
      void (async () => {
        const kept = this.#kept(mediaId);
        if (kept) { this.#order = kept; this.own = true; }
        else {
          const all = await api<MediaView[]>(`playback/${id}/queue`, undefined, 'GET', { signal: going.signal });
          if (going.signal.aborted) return;
          this.#know(all);
          if (all.length) this.#order = all.map((one) => ({ id: one.id, sequence: one.sequence }));
        }
        this.#whole = true;
      })().catch(() => { /* Then it holds what plays, and that plays on. */ });
      return () => going.abort();
    });
    // The queue of a party is the queue.
    $effect(() => { if (this.#party.length) untrack(this.#heed); });
    // Whoever starts a party from a list, or with an order of their own, brings that along. The others would not know it.
    $effect(() => {
      const room = playback.engine.partyRoom, first = this.#order[0];
      if (!room || room.mediaType !== 'video' || !isSyncHost() || this.#party.length || !this.#whole || this.#order.length < 2 || !(this.own || first?.sequence) || room.mediaId !== playback.playing?.id) return;
      const what = `${room.id} ${room.mediaId}`;
      if (this.#gave !== what) { this.#gave = what; untrack(this.#tell); }
    });
    // Pictures and names of what is in sight of what plays.
    $effect(() => {
      const near = this.song ? this.#songs.slice(...this.#near) : this.#order.slice(...this.#near);
      untrack(() => void this.#bring(near.map(({ id }) => id)));
    });
    // Nothing plays any more, so an order of its own is over too. From one to the next there is nothing for a moment.
    $effect(() => {
      const { active, player } = playback.engine;
      if (active || player.loading || !this.own) return;
      const over = setTimeout(() => { this.#order = []; this.own = this.#whole = false; keep(); }, playback.between);
      return () => clearTimeout(over);
    });
  }

  /** These are songs. */
  get song() { return this.#playback.engine.audioMode; }
  /** What a party has, for movies and episodes. The poll brings the same again and again, so only another order counts. */
  readonly #said = $derived.by(() => { const room = this.#playback.engine.partyRoom; return room?.mediaType === 'video' ? room.queue.join(' ') : ''; });
  readonly #party = $derived(this.#said ? this.#said.split(' ') : []);
  readonly #songs = $derived.by((): Song[] => this.#hopes?.songs ?? this.#playback.engine.player.audioQueue);
  #at = (id: string | undefined, sequence?: SequenceContext) => {
    const same = sequence ? this.#order.findIndex((one) => one.id === id && one.sequence?.entryId === sequence.entryId) : -1;
    return same >= 0 ? same : this.#order.findIndex((one) => one.id === id);
  };
  /** Where what plays is in it. Between one and the next it is still the last one. */
  readonly #now = $derived.by(() => this.song ? this.#hopes?.now ?? this.#playback.engine.player.audioIndex : this.#at(this.#playback.last?.id, this.#playback.engine.player.session?.sequence));
  readonly #near = $derived<[number, number]>([Math.max(0, this.#now - BEFORE), Math.max(0, this.#now) + 1 + AFTER]);
  readonly #keys = $derived(keysOf(this.song ? this.#songs.map(({ id }) => id) : this.#order.map(({ id }) => id)));
  #film = (id: string) => this.#known.get(id) as MediaView | undefined;

  /** All of it round what plays. */
  readonly all = $derived.by((): Queued[] => {
    const [from, to] = this.#near, now = this.#now;
    if (this.song) return this.#songs.slice(from, to).map(({ id, title, availability }, i) => {
      const card = this.#known.get(id), art = card && shownOf(card).talls, off = availability !== 'available';
      return { id: this.#keys[from + i]!, name: title, art, off, line: from + i === now ? 'Playing' : off ? 'Not here to play' : (card?.captionSubtitle || undefined) };
    });
    const near = this.#order.slice(from, to), shows = new Set(near.map(({ id }) => this.#film(id)?.showId));
    return near.flatMap(({ id }, i): Queued[] => {
      const film = this.#film(id), on = from + i === now, playing = this.#playback.last;
      if (!film) return on && playing ? [{ id: this.#keys[from + i]!, name: playing.title, art: playing.art ? [playing.art] : undefined, line: 'Playing' }] : [];
      const { wides, thumbs, talls, line } = shownOf(film), place = placeOf(film, true);
      return [{ id: this.#keys[from + i]!, name: film.title, art: film.kind === 'episode' ? [...thumbs, ...talls] : [...talls, ...wides], off: !film.available,
        line: on ? 'Playing' : !film.available ? 'Not here to play' : film.kind === 'episode' ? [shows.size > 1 ? film.showTitle : undefined, place].filter(Boolean).join('  ') : line }];
    });
  });
  /** The one that plays, as it is called in `all`. */
  readonly now = $derived<string | undefined>(this.#keys[this.#now]);
  /** The movies and episodes after what plays. */
  readonly after = $derived<MediaView[]>(this.song || this.#now < 0 ? [] : this.#order.slice(this.#now + 1).flatMap(({ id, sequence }) => { const film = this.#film(id); return film ? [{ ...film, sequence }] : []; }));
  /** The first of those that is here to play. */
  readonly next = $derived(this.after.find(({ available }) => available));
  /** This person can put it in another order. */
  get may() { const { engine } = this.#playback; return !engine.sharedMode && (!engine.partyRoom || canEditPartyQueue()); }
  /** This person can play another one of it. */
  get picks() { return !this.#playback.host; }
  /** There is something to see or to do in it. */
  get there() { return !this.#playback.engine.sharedMode && !this.#playback.live && (this.may || this.all.length > 1); }
  /** There is no room for more. */
  get full() { return !!this.#playback.engine.partyRoom && this.#keys.length >= MOST; }
  /** What is in it, for what could be added. */
  readonly ids = $derived<readonly string[]>(this.song ? this.#songs.map(({ id }) => id) : this.#order.map(({ id }) => id));

  pick = (key: string) => {
    const at = this.#keys.indexOf(key);
    if (at < 0 || at === this.#now) return;
    if (this.song) return this.#playback.song(at);
    const { id, sequence } = this.#order[at]!;
    void this.#playback.media(id, { continuationId: this.#film(id)?.showId, sequence });
  };
  move = (key: string, by: number) => { const at = this.#keys.indexOf(key); this.#change((list, now) => movedIn(list, now, at, by)); };
  out = (key: string) => { const at = this.#keys.indexOf(key); this.#change((list, now) => withoutIn(list, now, at)); };
  /** At its end. */
  add = (one: ShelfItem | Song) => {
    if (this.full) return;
    if (this.song) return this.#change(undefined, { id: one.id, title: one.title, availability: 'availability' in one ? one.availability : 'available' });
    this.#know([one as ShelfItem]);
    this.#change(undefined, undefined, { id: one.id });
  };
  /** The songs that were kept, in place of these. */
  saved = () => void playSavedMusicQueue().catch((cause) => told.failed('Playing', cause));

  #change(how?: <T>(list: readonly T[], now: number) => T[] | undefined, song?: Song, film?: Entry) {
    if (!this.may) return;
    const now = this.#now, { player, partyRoom } = this.#playback.engine;
    if (this.song) {
      const songs = how ? how(this.#songs, now) : song && [...this.#songs, song];
      if (!songs) return;
      if (partyRoom) this.#hopes = { songs, now }; else player.audioQueue = songs;
    } else {
      const order = how ? how(this.#order, now) : film && [...this.#order, film];
      if (!order) return;
      this.#order = order; this.own = true;
      keep({ viewer: page.data.user?.id, order });
    }
    if (partyRoom) this.#tell();
  }
  /** Tells the party, one change after the other. What it says then counts, also when it said no. */
  #tell = () => {
    this.#news = true;
    if (this.#telling) return;
    this.#telling = true;
    void (async () => {
      while (this.#news) {
        this.#news = false;
        const { list, now } = roundIn(this.song ? this.#songs : this.#order, this.#now), here = list[now];
        // A movie or an episode is in it once.
        const queue = this.song ? list.map(({ id }) => id) : [...new Set(list.map(({ id }) => id))];
        if (here) await syncedCommand('queue', { queue, queueIndex: this.song ? now : queue.indexOf(here.id) });
      }
    })().finally(() => { this.#telling = false; this.#hopes = undefined; if (this.#party.length) this.#heed(); });
  };
  /** As the party has it. */
  #heed = () => {
    if (this.#telling) return;
    const had = new Map(this.#order.map((one) => [one.id, one]));
    this.#order = this.#party.map((id) => had.get(id) ?? { id });
    this.own = this.#whole = true;
  };

  #know(some: readonly ShelfItem[]) { this.#known = new Map([...this.#known, ...some.map((one) => [('workId' in one ? one.workId : undefined) ?? one.id, one] as const)]); }
  async #bring(ids: readonly string[]) {
    const missing = [...new Set(ids)].filter((id) => !this.#known.has(id) && !this.#asked.has(id));
    for (const id of missing) this.#asked.add(id);
    await Promise.all(Array.from({ length: Math.ceil(missing.length / ONCE) }, async (_, i) => {
      const some = missing.slice(i * ONCE, (i + 1) * ONCE);
      try { this.#know(await api<ShelfItem[]>(`playback/queued?ids=${some.join(',')}`, undefined, 'GET')); }
      // They keep their names without a picture, and are asked for again with the next change.
      catch { for (const id of some) this.#asked.delete(id); }
    }));
  }
  /** The order someone made before the page was loaded again. */
  #kept(id: string): Entry[] | undefined {
    try {
      const kept = JSON.parse(sessionStorage.getItem(KEPT) ?? 'null') as { viewer?: string; order: Entry[] } | null;
      return kept?.viewer === page.data.user?.id && Array.isArray(kept?.order) && kept.order.some((one) => one.id === id) ? kept.order : undefined;
    } catch { return undefined; }
  }
}
/** For this tab only, as what plays is. */
function keep(what?: { viewer?: string; order: Entry[] }) {
  try { if (what) sessionStorage.setItem(KEPT, JSON.stringify(what)); else sessionStorage.removeItem(KEPT); } catch { /* It lasts until the page is loaded again. */ }
}
