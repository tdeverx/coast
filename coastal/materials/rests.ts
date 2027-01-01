/** Where a row that settles may come to rest: with one of its cards at its start, or at its end. For what the browser does not settle, which is everything `linkScroll` moves. */

/** All of them, in px from its start and in order. As the browser works them out from the row's CSS. */
export function restsOf(row: Element): number[] {
  const box = row.getBoundingClientRect(), pad = parseFloat(getComputedStyle(row).scrollPaddingLeft) || 0, end = row.scrollWidth - row.clientWidth;
  const all = [...row.children].filter((one) => getComputedStyle(one).scrollSnapAlign !== 'none').map((one) => one.getBoundingClientRect()).filter(({ width }) => width);
  return [...new Set(all.map(({ left }) => Math.max(0, Math.min(end, left - box.left - pad + row.scrollLeft))))].sort((a, b) => a - b);
}

/** The one nearest to a place. */
export const nearest = (rests: number[], place: number) => rests.reduce((best, rest) => (Math.abs(rest - place) < Math.abs(best - place) ? rest : best), rests[0] ?? place);

/** The one nearest to where a step wants to go, and at least one on from where it began. So the smallest step still gets to the next card. */
export function onward(rests: number[], from: number, wanted: number) {
  if (Math.abs(wanted - from) < 1) return nearest(rests, from);
  const on = rests.filter((rest) => (wanted > from ? rest > from + 1 : rest < from - 1));
  return on.length ? nearest(on, wanted) : nearest(rests, from);
}

/** Whether its CSS lets nobody past a card in one go. */
export const stopsAtEach = (row: Element) => !!row.firstElementChild && getComputedStyle(row.firstElementChild).scrollSnapStop === 'always';

/** The one before and the one after where it rests, or its end. */
export function beside(rests: number[], place: number): [number, number] {
  const at = rests.indexOf(nearest(rests, place));
  return [rests[at - 1] ?? rests[0] ?? place, rests[at + 1] ?? rests.at(-1) ?? place];
}
