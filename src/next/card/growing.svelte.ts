// The card that is out of its row because someone stayed on it, and what its trailer is doing. No looks in here.
import { lasts } from 'coastal';
import { player } from '#lib/playback/client.svelte.js';
import type { Shown } from '../titles';
import type { Known } from './known.svelte';
import type { Film } from './film';
import { forget, trailerOf } from './trailers';

/** `key`: the card in the row that it came out of. */
export type Up = { key: object; title: Title; from: HTMLElement; through?: HTMLElement; open: boolean };
type Title = { readonly title: Shown; readonly known?: Known };

class Growing {
  /** Something lies over the page, so nothing grows, and what had grown goes back. Set by the shell. */
  covered = $state(false);
  /** The sound of every trailer on a card. Whoever turned it on wants it for the next one too. */
  wants = $state(false);
  /** An audiobook is read out, which is not in `player`. Set by the shell. */
  read = $state(false);
  /** Something else is heard already, so no trailer is, wherever it stands. */
  readonly silent = $derived(this.read || (!!player.session && !player.paused));
  readonly sound = $derived(this.wants && !this.silent);
  /** The one that is out, and one that is still on its way back. */
  ups = $state.raw<Up[]>([]);
  /** A card that is large to begin with shows its trailer where it stands. */
  inPlace = $state.raw<object>();
  readonly up = $derived(this.ups.find(({ open }) => open));
  /** A card has the trailer, so whatever else would play one waits. */
  readonly busy = $derived(!!this.up || !!this.inPlace);
  grow = (key: object, title: Title, from: HTMLElement, through?: HTMLElement) => {
    if (this.covered || this.is(key) || this.#past === key) return;
    this.shut();
    this.ups = [...this.ups, { key, title, from, through, open: true }];
  };
  /** Someone sent this one back while the pointer still lies on it, so it stays until that has left. */
  #past?: object;
  sendBack = () => { this.#past = this.up?.key; this.shut(); };
  left = (key: object) => { if (this.#past === key) this.#past = undefined; };
  shut = () => { if (this.up) this.ups = this.ups.map((one) => (one.open ? { ...one, open: false } : one)); };
  /** Another page is there. The one that was out goes with its own. */
  leave = () => { this.ups = []; this.inPlace = undefined; };
  gone = (key: object) => { if (this.is(key)) this.ups = this.ups.filter((one) => one.key !== key); };
  is = (key: object) => this.ups.some((one) => one.key === key);
}
export const growing = new Growing();

/** A trailer on a card: where it is, whether it plays, and whether what stands on it has stepped aside. */
export class Showing {
  film = $state.raw<Film>();
  /** It has been shown to its end. */
  over = $state(false);
  /** Nobody has moved for a while, so there is only the film. */
  clear = $state(false);
  #id?: string; #plays = false; #timer = 0; #spot = { x: 0, y: 0 };
  constructor() { $effect(() => () => { this.#id = undefined; clearTimeout(this.#timer); }); }
  /** Finds it, for a title that may have one. */
  look = (id: string | undefined) => {
    if (id === this.#id) return;
    this.#id = id; this.film = undefined;
    if (id) void trailerOf(id).then((film) => { if (this.#id === id) this.film = film; }, () => {});
  };
  starts = () => { this.#plays = true; this.#wait(); };
  ends = () => { this.#plays = false; this.over = true; this.stir(); };
  /** It cannot play, so the picture stays. */
  fails = () => { if (this.#id) forget(this.#id); this.film = undefined; this.#plays = false; this.stir(); };
  /** Stopped, and the next time from its start. */
  stops = () => { this.#plays = this.over = false; this.stir(); };
  /** A hand moved, so what can be pressed comes back. */
  stir = (event?: PointerEvent) => {
    if (event) { if (Math.hypot(event.clientX - this.#spot.x, event.clientY - this.#spot.y) < 1) return; this.#spot = { x: event.clientX, y: event.clientY }; }
    this.clear = false;
    this.#wait();
  };
  #wait() { clearTimeout(this.#timer); if (this.#plays) this.#timer = window.setTimeout(() => { if (this.#plays) this.clear = true; }, lasts.glance * 1000); }
}

/** An episode and a season have none of their own, so they show the one of their series. Not in the library, or for someone who may not play: none at all. */
export const filmed = ({ item, away }: Shown, may: boolean) => (!may || !item || away || item.kind === 'collection' ? undefined : item.kind === 'episode' || item.kind === 'season' ? item.showId : item.id);
