// A film that plays, made up: one episode with an intro, and its credits with the next one after it. The clock is real, so everything that runs out does.
import type { Item } from '../player/playback.svelte';
import { season } from '../player/season';
import { from as titles } from '../for-you/media';
import { ideas, type Kind } from './ideas';

const picture = (id: string) => titles(0).find((one) => one.id === id)!.wide;
/** The intro, in seconds, and how long the credits still are. */
const INTRO = { start: 42, end: 72 }, CREDITS = 20;
const [first, second] = season.list as [Item, Item];

/** Make it while a component is being made. */
export class Demo {
  kind = $state<Kind>('skip');
  idea = $state(1);
  /** On offer, taken, or turned down. */
  state = $state<'offer' | 'taken' | 'left'>('offer');
  paused = $state(false);
  /** Whole seconds, for what says the time. `now()` is the exact one. */
  at = $state(INTRO.start);
  /** Another one with every start, so whatever stands there begins anew. */
  turn = $state(0);
  #from = INTRO.start;
  #since = performance.now();
  /** Time stands still, to take a picture. */
  #held = new URLSearchParams(location.search).has('hold');

  constructor() {
    this.read();
    const timer = setInterval(() => this.#tick(), 200);
    $effect(() => () => clearInterval(timer));
  }
  readonly item = $derived<Item>(this.kind === 'next' && this.state === 'taken' ? second : first);
  readonly rest = season.list.slice(1);
  readonly next = second;
  readonly name = second.short!.name;
  readonly end = $derived(this.kind === 'skip' ? INTRO.end : first.length);
  readonly over = $derived(this.kind === 'skip' ? INTRO.end - INTRO.start : CREDITS);
  /** Whole seconds until it goes by itself. */
  readonly left = $derived(Math.max(0, this.end - this.at));
  readonly offers = $derived(this.state === 'offer');
  /** What an intro leads to. */
  readonly lands = picture('saltglass');
  readonly film = $derived(this.kind === 'skip' && this.state !== 'offer' ? this.lands : first.art);

  now = () => this.#from + (this.paused || this.#held ? 0 : (performance.now() - this.#since) / 1000);
  /** How much of it is left, from 1 to 0, at this very moment. */
  share = () => (this.offers ? Math.min(1, Math.max(0, (this.end - this.now()) / this.over)) : 0);
  #tick() {
    const now = this.now();
    if (this.offers && now >= this.end) return this.take();
    const at = Math.min(this.item.length, Math.floor(now));
    if (at !== this.at) this.at = at;
  }
  seek = (at: number) => { this.#from = at; this.#since = performance.now(); this.at = Math.floor(at); };
  flip = () => { this.#from = this.now(); this.#since = performance.now(); this.paused = !this.paused; };
  start = (kind = this.kind, idea = this.idea) => {
    this.kind = kind; this.idea = idea; this.state = 'offer'; this.paused = false; this.turn += 1;
    this.seek((kind === 'skip' ? INTRO.start : first.length - CREDITS) + (this.#held ? 8 : 0));
    history.replaceState(null, '', `#${kind}-${idea}`);
  };
  /** Pressed, or its time is up. */
  take = () => { if (!this.offers) return; this.state = 'taken'; this.seek(this.kind === 'skip' ? INTRO.end : 0); };
  /** Stays with the credits. */
  leave = () => { if (this.offers) this.state = 'left'; };
  read = () => {
    const [, kind, idea] = /^#(skip|next)-(\d)$/.exec(location.hash) ?? [];
    this.start(kind as Kind | undefined, idea && ideas[kind as Kind][Number(idea)] ? Number(idea) : undefined);
  };
}
