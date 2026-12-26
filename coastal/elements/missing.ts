/** Pictures that did not load are not asked for again for a while, so a page with many gaps asks once for each. */
const failed = new Map<string, number>();
/** by hand: long enough for a visit, short enough that a picture that turns up is seen the same evening */
const lasts = 10 * 60_000;

export const missed = (src: string, now = Date.now()) => { failed.set(src, now); };
export const misses = (src: string, now = Date.now()) => {
  const at = failed.get(src);
  if (at === undefined) return false;
  if (now - at < lasts) return true;
  failed.delete(src);
  return false;
};
/** The first of them that is not known to be missing, from `from` on. */
export const firstOf = (all: readonly string[], from = 0, now = Date.now()) => {
  for (let at = from; at < all.length; at++) if (!misses(all[at], now)) return at;
  return all.length;
};
