// The order of what comes one after the other, without any looks in here. What is over and what plays keep their places: only what is still to come is moved, taken out or added.

/** by hand: as many as Coast takes in one party */
export const MOST = 200;

/** One after it went so many places on, never before what comes after `now`. `undefined` when nothing changed. */
export function movedIn<T>(list: readonly T[], now: number, from: number, by: number): T[] | undefined {
  const to = Math.min(list.length - 1, Math.max(now + 1, from + by));
  if (from <= now || !(from in list) || to === from) return;
  const next = [...list], [one] = next.splice(from, 1);
  next.splice(to, 0, one!);
  return next;
}
/** The same without that one. What plays stays. */
export const withoutIn = <T>(list: readonly T[], now: number, at: number): T[] | undefined => (at > now && at in list ? list.filter((_, i) => i !== at) : undefined);

/** Each by a name of its own, as the same song can be in it twice. */
export function keysOf(ids: readonly string[]): string[] {
  const seen = new Map<string, number>();
  return ids.map((id) => { const nth = seen.get(id) ?? 0; seen.set(id, nth + 1); return nth ? `${id} ${nth}` : id; });
}
/** As much of it round what plays as a party takes, and where that one then is. */
export function roundIn<T>(list: readonly T[], now: number): { list: T[]; now: number } {
  /** by hand: a few to go back to */
  const from = list.length <= MOST ? 0 : Math.max(0, Math.min(now - 20, list.length - MOST));
  return { list: list.slice(from, from + MOST), now: now - from };
}
