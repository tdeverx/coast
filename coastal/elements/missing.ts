/**
 * Pictures that did not load are not asked for again for a while, so a page with many gaps asks once for each. The first
 * time may only be a server that is starting, so that is asked again soon. The second time it counts as missing.
 */
const failed = new Map<string, { at: number; often: number }>();
/** by hand: long enough for a server to be back, short enough to still be looking */
const soon = 10_000;
/** by hand: long enough for a visit, short enough that a picture that turns up is seen the same evening */
const lasts = 10 * 60_000;
const until = ({ at, often }: { at: number; often: number }) => at + (often === 1 ? soon : lasts);

export const missed = (src: string, now = Date.now()) => {
  const last = failed.get(src);
  // The same picture in more than one place fails in all of them at once, which is one time.
  if (last && now < until(last)) return;
  failed.set(src, { at: now, often: last && now - last.at < lasts ? last.often + 1 : 1 });
};
export const misses = (src: string, now = Date.now()) => {
  const last = failed.get(src);
  return !!last && now < until(last);
};
/** The first of them that is not known to be missing, from `from` on. */
export const firstOf = (all: readonly string[], from = 0, now = Date.now()) => {
  for (let at = from; at < all.length; at++) if (!misses(all[at], now)) return at;
  return all.length;
};
/** How long until one of them is worth asking for once more. Nothing, where each of them counts as missing. */
export const again = (all: readonly string[], now = Date.now()) => {
  const waits = all.flatMap((src) => { const last = failed.get(src); return last?.often === 1 ? [Math.max(0, until(last) - now)] : []; });
  return waits.length ? Math.min(...waits) : undefined;
};
