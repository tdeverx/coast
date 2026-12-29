// What someone keeps sending away, counted in this browser for one day, to know when to ask whether they want less of it.
import type { Told } from './kinds';

export type From = NonNullable<Told['from']>;
/** by hand: the third time in a day is a habit, and whoever said no is left alone for two weeks. */
const OFTEN = 3, REST = 14 * 86_400_000;
type Kept = { day: string; away: Record<string, number>; asked: Record<string, number> };
const keyOf = ({ kind, id }: From) => (id ? `${kind} ${id}` : kind);

export class Sent {
  /** `me` is whose browser it is right now. */
  constructor(private me: () => string, private store: () => Pick<Storage, 'getItem' | 'setItem'> | undefined = () => (typeof localStorage === 'undefined' ? undefined : localStorage)) {}
  /** One more was sent away. Gives how many that makes today when it is time to ask, and else 0. */
  away(from: From, now = Date.now()) {
    const name = `coast:sent-away:${this.me()}`, key = keyOf(from), day = new Date(now).toDateString();
    let kept: Kept = { day, away: {}, asked: {} };
    try {
      const read = JSON.parse(this.store()?.getItem(name) ?? 'null') as Kept | null;
      if (read) kept = { day, away: read.day === day ? read.away : {}, asked: Object.fromEntries(Object.entries(read.asked).filter(([, at]) => now - at < REST)) };
    } catch { /* Kept in another way before, or not at all. Then it starts over. */ }
    const many = (kept.away[key] = (kept.away[key] ?? 0) + 1), ask = many >= OFTEN && !(key in kept.asked);
    if (ask) kept.asked[key] = now;
    try { this.store()?.setItem(name, JSON.stringify(kept)); } catch { /* A browser that keeps nothing never asks. */ }
    return ask ? many : 0;
  }
}

/** How it is asked, and what is only kept after a yes. */
export function wordsFor({ kind, id, name }: From): { ask: string; about: string } {
  const who = id && name;
  switch (kind) {
    case 'reactions': return who ? { ask: `Fewer from ${who}?`, about: `What ${who} reacts to` } : { ask: 'Fewer reactions?', about: 'Reactions' };
    case 'tips': return who ? { ask: `Fewer from ${who}?`, about: `What ${who} recommends` } : { ask: 'Fewer recommendations?', about: 'Recommendations' };
    case 'plans': return who ? { ask: `Fewer from ${who}?`, about: `What ${who} plans` } : { ask: 'Fewer about plans?', about: 'Plans' };
    case 'near': return who ? { ask: `Fewer from ${who}?`, about: `When ${who} is on your episode` } : { ask: 'Fewer of these?', about: 'Friends on your episode' };
    case 'friends': return { ask: 'Fewer about friends?', about: 'New friends' };
    case 'requests': return { ask: 'Fewer about requests?', about: 'What you asked for' };
    case 'reports': return { ask: 'Fewer about reports?', about: 'What you reported' };
    case 'new': return { ask: 'Fewer about your list?', about: 'New on your list' };
    case 'episodes': return { ask: 'Fewer about new episodes?', about: 'New episodes' };
    case 'sync': return { ask: 'Fewer about Trakt?', about: 'Trakt' };
    case 'notices': return { ask: 'Fewer of these?', about: 'From whoever runs Coast' };
  }
}
