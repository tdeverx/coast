// A mix of someone's own: what is in it, what is on and what comes next. Everything in it was seen before, so nothing here touches anybody's progress. No looks in here.
import real from 'virtual:mix';
import { untrack } from 'svelte';
import * as pool from '../row-styles/pool';
import { run, type Item, type Playback } from '../player/playback.svelte';
import { dice, order, type Often, type Pick } from '../../src/lib/mix/order';

export type Kept = { id: string; name: string; tall: string; wide: string; logo?: string; kind: 'show' | 'movie'; /** The season someone is still in, which joins once it is finished. */ waits?: number; parts: { season: number; n: number; name: string; minutes: number; art: string }[] };
const names = ['The crossing', 'Low water', 'A light on', 'Second bell', 'Fog', 'The long way'];
const said = real?.shows ?? pool.shows.slice(0, 5).map(({ id }, i) => ({ id, at: i, waits: i === 1 ? 2 : undefined, name: undefined, tall: undefined, wide: undefined, seasons: [{ n: 1, parts: names.map((name) => ({ name, minutes: [24, 48, 42, 11, 22][i]!, art: undefined })) }] }));
const films = real?.movies ?? pool.movies.slice(0, 3).map(({ id }) => id), more = real?.more ?? pool.screen.filter(({ id }) => !films.includes(id) && !said.some((one) => one.id === id)).slice(0, 9).map(({ id }) => id);
const find = (id: string) => pool.screen.find((one) => one.id === id);
const plain = (id: string): Kept => { const title = pool.one(id), wide = title.large ?? pool.wideOf(title), show = title.kind === 'show'; return { id, name: title.name, tall: pool.tallOf(title), wide, logo: title.logo ?? undefined, kind: show ? 'show' : 'movie', parts: show ? names.map((_, i) => ({ season: 1, n: i + 1, name: `Episode ${i + 1}`, minutes: title.minutes ?? 42, art: wide })) : [] }; };
const shows = said.map(({ id, name, tall, wide, waits, seasons }): Kept => {
  const title = find(id), back = wide ?? title?.large ?? (title && pool.wideOf(title)) ?? '';
  return { id, name: name ?? title?.name ?? id, tall: tall ?? (title && pool.tallOf(title)) ?? back, wide: back, logo: title?.logo ?? undefined, kind: 'show', waits, parts: seasons.flatMap(({ n: season, parts }) => parts.map((part, i) => ({ season, n: i + 1, name: part.name, minutes: part.minutes, art: part.art ?? back }))) };
});
const all = [...shows, ...[...films, ...more].map(plain)], keptOf = (id: string) => all.find((one) => one.id === id)!;
/** by hand: how many are known ahead, about an evening */
const AHEAD = 12;
export type On = Item & { of: string; /** Which of its episodes, counted from 0. A movie has none. */ part?: number; name: string; minutes: number; /** The episode in words, or that it is a movie. */ which: string };
/** A time of day, so many seconds from now. */
export const clock = (seconds: number, from = Date.now()) => new Date(from + seconds * 1000).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

export class Mix {
  /** How it plays: with the controls of a show, or as if it were on television. */
  way = $state<'show' | 'live'>('live');
  ids = $state.raw<string[]>([...shows.map(({ id }) => id), ...films]);
  often = $state<Often>('sometimes');
  /** Whether what is watched here is also told to where else someone keeps track. */
  tells = $state(false);
  /** Where someone is in the one that is on, in seconds. */
  at = $state(0);
  #at: Record<string, number> = Object.fromEntries(said.map(({ id, at }) => [id, at]));
  /** The last ones that played, so a show does not come back too soon. */
  #seen: string[] = [];
  #made = 0;
  #roll = dice(11);
  list = $state.raw<On[]>([]);
  now = $state(Date.now());
  constructor() {
    // Someone hopped out of it in the middle of the first one.
    const first = this.#item({ id: shows[0]!.id, part: this.#at[shows[0]!.id]! }); this.at = Math.round(first.length * 0.42); this.#fill([first]);
    $effect(() => { const timer = setInterval(() => (this.now = Date.now()), 10_000); return () => clearInterval(timer); });
  }
  readonly kept = $derived(this.ids.map(keptOf));
  /** Seen to the end and not in it yet. */
  readonly others = $derived(all.filter(({ id }) => !this.ids.includes(id)));
  #item({ id, part }: Pick): On {
    const { name, wide, parts } = keptOf(id), one = part === undefined ? undefined : parts[part]!, minutes = one?.minutes ?? pool.one(id).minutes ?? 104, art = one?.art ?? wide;
    const which = one ? `S${one.season} E${one.n}  ${one.name}` : 'Movie';
    return { id: `own ${++this.#made}`, of: id, part, name, minutes, which, kind: 'film', title: name, line: which, art, still: () => art, short: { name, line: which }, ...run(minutes) };
  }
  /** Makes up what comes after the one that is on. Each show goes on from the one that is on, or from where it was. */
  #fill(keep: On[] = this.list) {
    const up = { ...this.#at }, kept = keep.filter(({ of }, i) => !i || this.ids.includes(of));
    for (const { of, part } of kept) if (part !== undefined) up[of] = part + 1;
    const since = [...kept].reverse().findIndex(({ part }) => part === undefined);
    const next = order({ shows: this.kept.filter(({ kind }) => kind === 'show'), movies: this.kept.filter(({ kind }) => kind === 'movie').map(({ id }) => id), often: this.often, at: up, before: [...this.#seen, ...kept.map(({ of }) => of)], since: since < 0 ? kept.length : since, many: AHEAD - kept.length + 1, roll: this.#roll });
    this.list = [...kept, ...next.map((one) => this.#item(one))];
  }
  readonly on = $derived(this.list[0]!);
  readonly next = $derived(this.list[1]);
  /** When each begins if it plays on from here. While it is on hold or off, that moves along with the clock. */
  readonly times = $derived.by(() => { let at = -this.at; return this.list.map((one) => { const from = at; at += one.length; return { one, from, to: at }; }); });
  /** Only what comes after the one that is on. */
  shuffle = () => { this.#roll = dice(Date.now()); this.#fill([this.on]); };
  set = (often: Often) => { this.often = often; this.#fill([this.on]); };
  has = (id: string) => this.ids.includes(id);
  flip = (id: string) => { this.ids = this.has(id) ? this.ids.filter((one) => one !== id) : [...this.ids, id]; this.#fill([this.on]); };
  can = (id: string) => all.some((one) => one.id === id);
  /** Follows what plays: where it is, and which of them. */
  hear(playback: Playback) {
    const { last } = playback; if (!playback.playing) return;
    untrack(() => {
      const at = this.list.findIndex(({ id }) => id === last.id); if (at < 0) return;
      this.at = last.at; if (!at) return;
      const { of, part } = this.on; if (part !== undefined) this.#at[of] = part + 1;
      this.#seen = [...this.#seen, of].slice(-AHEAD);
      // Gone straight to a later one, the others were not seen, so they get their turn again.
      this.#fill(at === 1 ? this.list.slice(1) : [this.list[at]!]);
    });
  }
  play = (playback: Playback) => { playback.start({ ...this.on, at: this.at }, { title: 'Up next', list: this.list }); playback.full(); };
}
