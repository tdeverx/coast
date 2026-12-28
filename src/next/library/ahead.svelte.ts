// What comes, a month at a time and as far as anyone knows. Upcoming and the calendar share one, so going from one to the other asks nothing twice.
import { api } from '#lib/ui/client.js';
import type { Coming, ComingAnswer } from '#lib/recommendations/your-rows.js';
import { byDay, dayOf, firstOf, morningOf } from './dates';

/** by hand: how many weeks are asked for at once */
const WEEKS = 4;
export class Ahead {
  readonly first = firstOf();
  /** How high each part was, for whoever comes back. */
  readonly heights = { weeks: new Map<string, number>(), days: new Map<string, number>() };
  #coming = $state.raw<Coming[]>([]);
  get coming() { return this.#coming; }
  days = $derived(byDay(this.#coming, this.first));
  /** Up to which week it is known. What nobody has a date for ends it. */
  known = $state(0);
  busy = $state(false);
  failed = $state(false);
  /** The weeks that have something. */
  weeks = $derived([...new Set([...this.days.keys()].map((day) => Math.floor(day / 7)))].filter((week) => week < this.known).sort((a, b) => a - b));
  get over() { return this.known === Infinity; }
  #gone = new AbortController();
  /** The next weeks that have something. */
  more = async () => {
    if (this.busy || this.over) return;
    this.busy = true; this.failed = false;
    try {
      const had = this.weeks.length;
      do {
        const from = this.known, answer = await api<ComingAnswer>(`for-you/coming?${new URLSearchParams({ from: morningOf(this.first, from * 7).toISOString(), to: morningOf(this.first, (from + WEEKS) * 7).toISOString() })}`, undefined, 'GET', { signal: this.#gone.signal });
        const ids = new Set(this.#coming.map(({ item }) => item.id)), next = answer.next === null ? undefined : dayOf({ at: answer.next }, this.first)?.day;
        this.#coming = [...this.#coming, ...answer.coming.filter(({ item }) => !ids.has(item.id))];
        // Weeks without anything are passed over. One too early does no harm, since a day without an hour begins at another time elsewhere.
        this.known = next === undefined ? Infinity : Math.max(from + WEEKS, Math.floor((next - 1) / 7));
      } while (!this.over && this.weeks.length === had);
    } catch { if (!this.#gone.signal.aborted) this.failed = true; } finally { this.busy = false; }
  };
  stop() { this.#gone.abort(); }
}

let last: { ahead: Ahead; of: string } | undefined;
/** `of`: who looks and what they did so far. After a change, or on another day, it is asked anew. */
export function aheadOf(of: string): Ahead {
  if (last && last.of === of && !last.ahead.failed && last.ahead.first.getTime() === firstOf().getTime()) return last.ahead;
  last?.ahead.stop();
  last = { ahead: new Ahead(), of };
  return last.ahead;
}
