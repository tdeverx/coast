// What is heard: an album, one of its songs, or a book that is read out, with its words where there are any. No looks in here.
import { getContext, setContext } from 'svelte';
import { Hands } from '../../coastal';
import { episode, Playback, run, type Item } from '../player/playback.svelte';
import * as pool from '../row-styles/pool';
import { heard, itemsOf, itemsOfBook, song, type Album, type Book } from './media';

export class Plays {
  playback = new Playback();
  hands = new Hands();
  volume = $state(70);
  /** The words of a song can be left out, and then the record has the room. */
  sings = $state(true);
  controls = $state(false); stands = $state(0);
  #on = $state.raw<{ album?: Album; book?: Book }>({});
  get album() { return this.#on.album; }
  get book() { return this.#on.book; }
  hear = (album: Album, at = 0, full = false) => { const all = itemsOf(album); this.#on = { album }; this.playback.start(all.list[at % all.list.length]!, all); if (full) this.playback.full(); };
  listen = (book: Book, at = 0, full = false) => { const all = itemsOfBook(book); this.#on = { book }; this.playback.start(all.list[at]!, all); if (full) this.playback.full(); };
  /** A movie, or the episode of a show someone is in, over the whole screen. by hand: how long they are and what is left, in minutes */
  watch = (title: (typeof pool.screen)[number]) => {
    const art = title.large ?? pool.wideOf(title), { name, id } = title;
    this.#on = {};
    this.playback.start(title.kind === 'show' ? episode({ id, name: pool.seasons[1]!.episodes[1]!.name, series: name, season: 'Season 2', at: 1, art, minutes: 42, left: 25 }) : { id, kind: 'film', title: name, art, still: () => art, ...run(114, 66) } satisfies Item);
    this.playback.full();
  };
  readonly at = $derived(this.playback.among?.list.findIndex(({ id }) => id === this.playback.last.id) ?? -1);
  /** Whether one of them is on: the song of an album, the chapter of a book. */
  of = (id: string, at?: number): 'now' | 'held' | undefined => { const { playing } = this.playback; return playing && (this.album?.id ?? this.book?.id) === id && (at === undefined || at === this.at) ? (playing.paused ? 'held' : 'now') : undefined; };
  /** A press on one that is on holds it or lets it go on. */
  press = (id: string, begin: () => void, at?: number) => (this.of(id, at) ? this.playback.flip() : begin());
  readonly said = $derived(this.playback.last.id === heard.id ? heard.lines : this.playback.last.id === song.id ? song.lines : undefined);
  readonly lines = $derived(this.sings || this.book ? this.said : undefined);
  readonly record = $derived.by(() => { const all = this.playback.among?.list; if (!all) return; const { art } = this.playback.last; return { name: this.album?.name ?? this.book?.name ?? '', art, tracks: all.map(({ title, short, length }) => ({ name: this.book ? short!.name.replace(/^\d+\. /, '') : title, length })), on: Math.max(0, this.at), onpick: (track: number) => this.playback.pick(all[track]!.id) }; });
}
const key = Symbol('plays');
export const providePlays = () => setContext(key, new Plays());
export const usePlays = () => getContext<Plays>(key);
