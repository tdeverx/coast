// What someone follows that is on from one hour to another, on the line of its network. No looks in here.
import { api } from '#lib/ui/client.js';
import type { Airing, TonightAnswer } from '#lib/recommendations/your-rows.js';
import type { Channel, Slot } from '../for-you/cards';
import { picturedAs, picturesOf } from '../pictures';
import { nameOf } from '../titles';

export const DAY = 1440;
/** The picture that stands for the whole show, not a still of one part. */
export const backOf = (item: Airing['item']) => picturedAs(item.artworkSources?.show?.backdrop ?? item.artworkSources?.season?.backdrop, item)[0] ?? picturesOf(item, true)[0];

/** by hand: how long it waits before it asks again after no answer came */
const AGAIN = 30_000;
/** What someone follows that is on between two moments, asked for until there is an answer. Asked anew it keeps what it had until then. Minutes count on from `first`. */
export class Between {
  airing = $state.raw<Airing[]>([]);
  known = $state(false);
  #again: ReturnType<typeof setTimeout> | undefined;
  #gone = new AbortController();
  constructor(readonly first: Date, readonly from: number, readonly to: number) {}
  #at = (minutes: number) => new Date(this.first.getFullYear(), this.first.getMonth(), this.first.getDate(), 0, minutes).toISOString();
  load = async () => {
    this.stop();
    const { signal } = (this.#gone = new AbortController());
    try {
      const { airing } = await api<TonightAnswer>(`for-you/tonight?${new URLSearchParams({ from: this.#at(this.from), to: this.#at(this.to), mine: '' })}`, undefined, 'GET', { signal });
      if (signal.aborted) return;
      this.airing = airing; this.known = true;
    } catch { if (!signal.aborted) this.#again = setTimeout(this.load, AGAIN); }
  };
  stop() { this.#gone.abort(); clearTimeout(this.#again); }
}

/** Each network a line, with a second one where two of its shows are on at once. Several parts of a show on one day are one. */
export function linesOf(airing: Airing[], first: Date): Channel[] {
  const lines: Channel[] = [], shows = new Map<string, Slot & { many: number }>();
  for (const { network, at, item } of airing) {
    const art = backOf(item), begins = Math.round((new Date(at).getTime() - first.getTime()) / 60000), minutes = Math.max(15, item.runtimeMinutes ?? 60), key = `${Math.floor(begins / DAY)} ${network} ${item.showId}`, had = shows.get(key); // by hand: an hour where nobody says, and never too short to press
    if (!art) continue;
    if (had) { had.many += 1; had.minutes += minutes; had.line = `${had.many} episodes`; continue; }
    const slot = { id: item.id, name: item.showTitle ?? nameOf(item), line: item.episodeNumber === 1 ? `Season ${item.seasonNumber} starts` : `Season ${item.seasonNumber}, episode ${item.episodeNumber}`, art, at: begins, minutes, many: 1 };
    shows.set(key, slot);
    const free = lines.find(({ name, all }) => name === network && all.every((one) => one.at + one.minutes <= begins || begins + minutes <= one.at));
    if (free) free.all.push(slot); else lines.push({ name: network, href: networkAt(network), all: [slot] });
  }
  return lines.sort((a, b) => a.name.localeCompare(b.name));
}
export const networkAt = (network: string) => `/networks/${encodeURIComponent(network)}`;
