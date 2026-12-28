// What is on, a day at a time: every network Coast knows a time for, asked for only for the days someone looks at. No looks in here.
import { api } from '#lib/ui/client.js';
import type { Airing, TonightAnswer } from '#lib/recommendations/your-rows.js';
import type { Channel, Slot } from '../for-you/cards';
import { picturedAs, picturesOf } from '../pictures';
import { nameOf } from '../titles';

export const DAY = 1440;
/** by hand: how many days it goes back from today, and as many on */
export const WEEK = 7;
/** The picture that stands for the whole show, not a still of one part. */
export const backOf = (item: Airing['item']) => picturedAs(item.artworkSources?.show?.backdrop ?? item.artworkSources?.season?.backdrop, item)[0] ?? picturesOf(item, true)[0];

export class Days {
  /** What is on, by its day counted from the first. Those before it are below nothing. */
  #days = $state.raw<Record<number, Airing[]>>({});
  #asked = new Set<number>();
  #gone = new AbortController();
  failed = $state(false);
  constructor(readonly first: Date) {}
  #at = (day: number) => new Date(this.first.getFullYear(), this.first.getMonth(), this.first.getDate() + day);
  /** The first day from today on that nobody has told about yet. Past the week when all of them are known. */
  readonly missing = $derived.by(() => { let day = 0; while (day <= WEEK && this.#days[day]) day++; return day; });
  /** Whether each day between two moments is known, in minutes. */
  knows = (from: number, to: number) => { for (let day = Math.floor(from / DAY); day <= Math.floor(to / DAY); day++) if (!this.#days[day]) return false; return true; };
  /** One day, once. */
  async load(day: number) {
    if (this.#asked.has(day) || Math.abs(day) > WEEK) return;
    this.#asked.add(day); this.failed = false;
    try {
      const { airing } = await api<TonightAnswer>(`for-you/tonight?${new URLSearchParams({ from: this.#at(day).toISOString(), to: this.#at(day + 1).toISOString() })}`, undefined, 'GET', { signal: this.#gone.signal });
      this.#days = { ...this.#days, [day]: airing };
    } catch { this.#asked.delete(day); if (!this.#gone.signal.aborted) this.failed = true; }
  }
  /** Each network a line, with a second one where two of its shows are on at once. Minutes count on from the first midnight. */
  readonly channels = $derived.by((): Channel[] => {
    const lines: Channel[] = [], shows = new Map<string, Slot & { many: number }>();
    for (const [day, airing] of Object.entries(this.#days)) for (const { network, at, item } of airing) {
      const art = backOf(item), begins = Math.round((new Date(at).getTime() - this.first.getTime()) / 60000), minutes = Math.max(15, item.runtimeMinutes ?? 60), key = `${day} ${network} ${item.showId}`, had = shows.get(key); // by hand: an hour where nobody says, and never too short to press
      if (!art) continue;
      if (had) { had.many += 1; had.minutes += minutes; had.line = `${had.many} episodes`; continue; }
      const slot = { id: item.id, name: item.showTitle ?? nameOf(item), line: item.episodeNumber === 1 ? `Season ${item.seasonNumber} starts` : `Season ${item.seasonNumber}, episode ${item.episodeNumber}`, art, at: begins, minutes, many: 1 };
      shows.set(key, slot);
      const free = lines.find(({ name, all }) => name === network && all.every((one) => one.at + one.minutes <= begins || begins + minutes <= one.at));
      if (free) free.all.push(slot); else lines.push({ name: network, href: `/networks/${encodeURIComponent(network)}`, all: [slot] });
    }
    return lines.sort((a, b) => a.name.localeCompare(b.name));
  });
  readonly items = $derived(new Map(Object.values(this.#days).flat().map(({ item }) => [item.id, item])));
  stop() { this.#gone.abort(); }
}
