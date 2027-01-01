// Who is most like you, and who to ask about what. Counted from the same list. No looks in here.
import { pairs, themes, titles } from './taste.svelte';

export const all = Object.values(pairs).sort((a, b) => (b.alike ?? 0) - (a.alike ?? 0));
/** For a theme: whoever gives it the stars you do, and has loved something in it you have not seen. */
export const asks = Object.entries(themes).flatMap(([id, name]) => {
  const own = titles.filter((title) => title.themes.includes(id));
  const best = all.flatMap((pair) => { const both = pair.both.filter((title) => title.themes.includes(id)), fresh = pair.onlyThem.filter((title) => title.themes.includes(id) && title.stars[pair.who]! >= 4); return both.length >= 2 && fresh.length ? [{ pair, fresh, both, apart: both.reduce((sum, { apart }) => sum + apart, 0) / both.length }] : []; }).sort((a, b) => a.apart - b.apart)[0];
  return best && own.length ? [{ id, name, ...best }] : [];
}).sort((a, b) => a.apart - b.apart);
export type Asked = (typeof asks)[number];
/** The best one of each friend, so that a page is not all about one of them. */
export const each = asks.filter(({ pair }, i) => asks.findIndex((one) => one.pair === pair) === i);
